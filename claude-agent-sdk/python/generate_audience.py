"""
Audience Generation CLI

Generates a B2C audience from a natural-language description using the
Claude Agent SDK with Watt Data tools via MCP. The agent autonomously
searches for matching traits, builds a query expression, and exports
the results as CSV.

Usage:
    python generate_audience.py "Gen Z home cooking enthusiasts with $100k+ household income interested in culinary tourism or cooking events"
"""

import asyncio
import os
import sys

from dotenv import load_dotenv
from claude_agent_sdk import query, ClaudeAgentOptions, AssistantMessage, TextBlock
from claude_agent_sdk.types import ThinkingBlock, ToolUseBlock

load_dotenv()

async def main():
    prompt = sys.argv[1] if len(sys.argv) > 1 else "Gen Z home cooking enthusiasts with $100k+ household income interested in culinary tourism or cooking events"
    print(f'Generating audience: "{prompt}" ...\n')

    options = ClaudeAgentOptions(
        system_prompt="You are an audience generation assistant. Use the available tools to search for traits, find matching people, and return a CSV download URL. Always call tools to build the audience before returning results.",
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
        prompt=f"{prompt}\n\nAfter generating the audience, return a CSV download URL.",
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
