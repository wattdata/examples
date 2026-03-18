"""
Audience Generation CLI (Native MCP Client)

Generates a B2C audience from a natural-language description using the
MCP Python SDK to connect directly to the Watt MCP server and the
Anthropic API for Claude. No framework wrapper — the script manages
the tool loop explicitly.

Usage:
    python generate_audience.py "Gen Z home cooking enthusiasts with $100k+ household income interested in culinary tourism or cooking events"
"""

import asyncio
import os
import sys
from datetime import timedelta

import anthropic
from dotenv import load_dotenv
from mcp import ClientSession
import httpx
from mcp.client.streamable_http import streamable_http_client

load_dotenv()


async def main():
    prompt = (
        sys.argv[1]
        if len(sys.argv) > 1
        else "Gen Z home cooking enthusiasts with $100k+ household income interested in culinary tourism or cooking events"
    )
    print(f'Generating audience: "{prompt}" ...\n')

    system_prompt = (
        "You are an audience generation assistant. Use the available tools to "
        "search for traits, find matching people, and return a CSV download URL. "
        "Always call tools to build the audience before returning results."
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

            # --- Anthropic client ---
            client = anthropic.Anthropic()
            messages = [
                {
                    "role": "user",
                    "content": f"{prompt}\n\nAfter generating the audience, return a CSV download URL.",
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

                # Execute each tool call via MCP
                tool_results = []
                for block in assistant_content:
                    if block.type == "tool_use":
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
