"""
Audience Generation CLI — Structured Output

Same as generate_audience.py but uses output_format to return structured JSON
with audience size, trait IDs, description, and CSV download URL.

Usage:
    python generate_audience_structured.py "Gen Z home cooking enthusiasts with $100k+ household income interested in culinary tourism or cooking events"
"""

import asyncio
import json
import os
import sys

from dotenv import load_dotenv
from claude_agent_sdk import query, ClaudeAgentOptions, AssistantMessage, TextBlock
from claude_agent_sdk.types import ResultMessage, ThinkingBlock, ToolUseBlock
from rich.console import Console
from rich.markdown import Markdown

load_dotenv()

AUDIENCE_SCHEMA = {
    "type": "object",
    "properties": {
        "audienceSize": {
            "type": "number",
            "description": "Total number of matched people",
        },
        "traitIds": {
            "type": "array",
            "items": {"type": "number"},
            "description": "Trait IDs used to build the audience expression",
        },
        "description": {
            "type": "string",
            "description": "Summary of the audience criteria used",
        },
        "csvDownloadUrl": {
            "type": "string",
            "description": "URL to download the full audience CSV",
        },
    },
    "required": ["audienceSize", "traitIds", "description", "csvDownloadUrl"],
}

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
        output_format={"type": "json_schema", "schema": AUDIENCE_SCHEMA},
    )

    result_message = None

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
        elif isinstance(message, ResultMessage):
            result_message = message

    console = Console()
    console.print("\n--- Result ---\n")
    if result_message and result_message.structured_output:
        console.print_json(json.dumps(result_message.structured_output))
    elif result_message and result_message.result:
        console.print(Markdown(result_message.result))
    else:
        console.print("(no structured output returned)")


asyncio.run(main())
