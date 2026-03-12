/**
 * Identity Resolution CLI
 *
 * Given a CSV of email addresses, resolves each identity against the
 * Watt identity graph and enriches with basic demographic information.
 *
 * Usage:
 *   npx tsx resolve-enrich.ts path/to/emails.csv
 */

import "dotenv/config";
import { resolve } from "node:path";
import { query } from "@anthropic-ai/claude-agent-sdk";

const filePath = process.argv[2];
if (!filePath) {
  console.error("Usage: npx tsx resolve-enrich.ts <path-to-csv>");
  process.exit(1);
}

const absolutePath = resolve(filePath);
console.log(`Resolving identities from ${absolutePath}\n`);

for await (const message of query({
  prompt: `Upload the CSV file at ${absolutePath}. For each email, resolve the identity and enrich with basic demographic information. Do not save the file locally — return a CSV download URL.`,
  options: {
    systemPrompt:
      "You are an identity resolution assistant. Always return a CSV download URL. Never save files locally.",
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
