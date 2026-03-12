/**
 * Audience Generation CLI
 *
 * Generates a B2C audience from a natural-language description using the
 * Claude Agent SDK with Watt Data tools via MCP. The agent autonomously
 * searches for matching traits, builds a query expression, and exports
 * the results as CSV.
 *
 * Usage:
 *   npx tsx generate-audience.ts "Gen Z home cooking enthusiasts with $100k+ household income interested in culinary tourism or cooking events"
 */

import "dotenv/config";
import { query } from "@anthropic-ai/claude-agent-sdk";

const prompt = process.argv[2] || "Gen Z home cooking enthusiasts with $100k+ household income interested in culinary tourism or cooking events";

console.log(`Generating audience: "${prompt}" ...\n`);

for await (const message of query({
  prompt: `${prompt}\n\nAfter generating the audience, return a CSV download URL.`,
  options: {
    systemPrompt:
      "You are an audience generation assistant. Use the available tools to search for traits, find matching people, and return a CSV download URL. Always call tools to build the audience before returning results.",
    mcpServers: {
      watt: {
        type: "http",
        url: process.env.WATT_MCP_URL!,
        headers: {
          Authorization: `Bearer ${process.env.WATT_API_KEY}`,
        },
      },
    },
    model: "claude-sonnet-4-6",
    thinking: { type: "enabled", budgetTokens: 10000 },
    permissionMode: "bypassPermissions",
    allowDangerouslySkipPermissions: true,
    allowedTools: ["*"],
  },
})) {
  if (message.type === "assistant") {
    for (const block of message.message.content) {
      if (block.type === "thinking") {
        process.stdout.write(`\x1b[2m${block.thinking}\x1b[0m`);
      } else if (block.type === "text") {
        process.stdout.write(block.text);
      } else if (block.type === "tool_use") {
        console.log(`  [tool] ${block.name}`);
      }
    }
  } else if (message.type === "tool_progress") {
    process.stdout.write(`\r\x1b[2m  [${message.tool_name}] ${message.elapsed_time_seconds}s elapsed\x1b[0m`);
  }
}

console.log();
