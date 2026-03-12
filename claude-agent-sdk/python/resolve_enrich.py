"""
Identity Resolution CLI

Given a CSV of email addresses, resolves each identity against the
Watt identity graph and enriches with basic demographic information.

Usage:
    python resolve_enrich.py path/to/emails.csv
"""

import asyncio
import os
import sys
from pathlib import Path

from dotenv import load_dotenv
from claude_agent_sdk import query, ClaudeAgentOptions, AssistantMessage, TextBlock
from claude_agent_sdk.types import ThinkingBlock, ToolUseBlock

load_dotenv()

async def main():
    if len(sys.argv) < 2:
        print("Usage: python resolve_enrich.py <path-to-csv>", file=sys.stderr)
        sys.exit(1)

    file_path = Path(sys.argv[1]).resolve()
    if not file_path.exists():
        print(f"File not found: {file_path}", file=sys.stderr)
        sys.exit(1)

    print(f"Resolving identities from {file_path}\n")

    options = ClaudeAgentOptions(
        system_prompt="You are an identity resolution assistant. Always return a CSV download URL. Never save files locally.",
        mcp_servers={
            "watt": {
                "type": "http",
                "url": os.environ["WATT_MCP_URL"],
                "headers": {"Authorization": f"Bearer {os.environ['WATT_API_KEY']}"},
            },
        },
        model="claude-sonnet-4-6",
        thinking={"type": "enabled", "budget_tokens": 10000},
        permission_mode="bypassPermissions",
        allowed_tools=["*"],
    )

    async for message in query(
        prompt=f"Upload the CSV file at {file_path}. For each email, resolve the identity and enrich with basic demographic information. Do not save the file locally — return a CSV download URL.",
        options=options,
    ):
        if isinstance(message, AssistantMessage):
            for block in message.content:
                if isinstance(block, ThinkingBlock):
                    print(f"\033[2m{block.thinking}\033[0m", end="", flush=True)
                elif isinstance(block, TextBlock):
                    print(block.text, end="", flush=True)
                elif isinstance(block, ToolUseBlock):
                    print(f"  [tool] {block.name}")
        elif getattr(message, "type", None) == "tool_progress":
            print(f"\r\033[2m  [{message.tool_name}] {message.elapsed_time_seconds}s elapsed\033[0m", end="", flush=True)

    print()


asyncio.run(main())
