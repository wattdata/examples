"""
Identity Resolution CLI (Native MCP Client)

Given a CSV of email addresses, resolves each identity against the
Watt identity graph and enriches with basic demographic information.
Uses the MCP Python SDK to connect directly to the Watt MCP server
and the Anthropic API for Claude.

Usage:
    python resolve_enrich.py path/to/emails.csv
"""

import asyncio
import json
import os
import sys
from datetime import timedelta
from pathlib import Path

import anthropic
from dotenv import load_dotenv
from mcp import ClientSession
import httpx
from mcp.client.streamable_http import streamable_http_client

load_dotenv()

# ---------------------------------------------------------------------------
# Client-side tool: uploads a local file to a pre-signed URL.
# The Watt MCP server provides `generate_upload_url` which returns a
# pre-signed S3 URL, but has no way to push bytes from the client machine.
# This local tool bridges the gap so the agent can complete the workflow
# without asking the user to run curl manually.
# ---------------------------------------------------------------------------
UPLOAD_TOOL_NAME = "upload_file_to_url"
UPLOAD_TOOL_DEF = {
    "name": UPLOAD_TOOL_NAME,
    "description": (
        "Upload a local file to a pre-signed URL via HTTP PUT. "
        "Use this after obtaining an upload URL from generate_upload_url."
    ),
    "input_schema": {
        "type": "object",
        "properties": {
            "file_path": {
                "type": "string",
                "description": "Absolute path to the local file to upload.",
            },
            "upload_url": {
                "type": "string",
                "description": "The pre-signed URL to PUT the file to.",
            },
            "content_type": {
                "type": "string",
                "description": "MIME type of the file (default: text/csv).",
            },
        },
        "required": ["file_path", "upload_url"],
    },
}


async def handle_upload(input: dict) -> str:
    """Read a local file and PUT it to the pre-signed URL.

    Uses a fresh httpx client so no extra headers (e.g. Watt auth) leak
    into the S3 pre-signed request — S3 rejects unexpected headers.
    """
    data = Path(input["file_path"]).read_bytes()
    content_type = input.get("content_type", "text/csv")
    async with httpx.AsyncClient() as client:
        resp = await client.put(
            input["upload_url"],
            content=data,
            headers={"Content-Type": content_type},
        )
    if resp.status_code >= 400:
        return json.dumps({"error": f"Upload failed: {resp.status_code} {resp.reason_phrase}"})
    return json.dumps({"status": "uploaded", "bytes": len(data)})


async def main():
    if len(sys.argv) < 2:
        print("Usage: python resolve_enrich.py <path-to-csv>", file=sys.stderr)
        sys.exit(1)

    file_path = Path(sys.argv[1]).resolve()
    if not file_path.exists():
        print(f"File not found: {file_path}", file=sys.stderr)
        sys.exit(1)

    print(f"Resolving identities from {file_path}\n")

    system_prompt = (
        "You are an identity resolution assistant. "
        "Always return a CSV download URL. Never save files locally."
    )

    # --- MCP connection ---
    http_client = httpx.AsyncClient(
        headers={"Authorization": f"Bearer {os.environ['WATT_API_KEY']}"},
        timeout=httpx.Timeout(30, read=300),
    )

    async with http_client, streamable_http_client(
        url=os.environ["WATT_MCP_URL"],
        http_client=http_client,
    ) as (read_stream, write_stream, _):
        async with ClientSession(read_stream, write_stream, read_timeout_seconds=timedelta(seconds=300)) as session:
            await session.initialize()

            # --- Discover tools and map to Anthropic format ---
            tools_result = await session.list_tools()
            tools = [
                {
                    "name": t.name,
                    "description": t.description or "",
                    "input_schema": t.inputSchema,
                }
                for t in tools_result.tools
            ]
            # Add the client-side upload tool
            tools.append(UPLOAD_TOOL_DEF)

            # --- Anthropic client ---
            client = anthropic.Anthropic()
            messages = [
                {
                    "role": "user",
                    "content": (
                        f"Upload the CSV file at {file_path}. For each email, resolve the "
                        "identity and enrich with basic demographic information. Do not save "
                        "the file locally — return a CSV download URL."
                    ),
                }
            ]

            # --- Tool loop ---
            response = client.messages.create(
                model="claude-sonnet-4-6",
                max_tokens=16384,
                system=system_prompt,
                tools=tools,
                messages=messages,
            )

            while response.stop_reason == "tool_use":
                assistant_content = response.content

                for block in assistant_content:
                    if block.type == "thinking":
                        print(f"\033[2m{block.thinking}\033[0m", end="", flush=True)
                    elif block.type == "text":
                        print(block.text, end="", flush=True)
                    elif block.type == "tool_use":
                        print(f"  [tool] {block.name}", flush=True)

                # Execute each tool call — local tools handled inline, MCP tools via server
                tool_results = []
                for block in assistant_content:
                    if block.type == "tool_use":
                        if block.name == UPLOAD_TOOL_NAME:
                            text = await handle_upload(block.input)
                        else:
                            result = await session.call_tool(
                                block.name, arguments=block.input
                            )
                            text = "\n".join(
                                c.text for c in result.content if c.type == "text"
                            )
                        tool_results.append(
                            {
                                "type": "tool_result",
                                "tool_use_id": block.id,
                                "content": text,
                            }
                        )

                messages.append(
                    {
                        "role": "assistant",
                        "content": [block.model_dump() for block in assistant_content],
                    }
                )
                messages.append({"role": "user", "content": tool_results})

                response = client.messages.create(
                    model="claude-sonnet-4-6",
                    max_tokens=16384,
                    system=system_prompt,
                    tools=tools,
                    messages=messages,
                )

            # --- Print final response ---
            for block in response.content:
                if block.type == "thinking":
                    print(f"\033[2m{block.thinking}\033[0m", end="", flush=True)
                elif block.type == "text":
                    print(block.text, end="", flush=True)

            print()


asyncio.run(main())
