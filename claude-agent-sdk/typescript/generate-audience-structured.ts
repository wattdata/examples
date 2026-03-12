/**
 * Audience Generation CLI — Structured Output
 *
 * Same as generate-audience.ts but uses outputFormat to return a typed JSON
 * response with audience size, trait IDs, description, and CSV download URL.
 *
 * Usage:
 *   npx tsx generate-audience-structured.ts "Gen Z home cooking enthusiasts with $100k+ household income interested in culinary tourism or cooking events"
 */

import "dotenv/config";
import { query } from "@anthropic-ai/claude-agent-sdk";

const prompt = process.argv[2] || "Gen Z home cooking enthusiasts with $100k+ household income interested in culinary tourism or cooking events";

const audienceSchema = {
  type: "object",
  properties: {
    audienceSize: {
      type: "number",
      description: "Total number of matched people",
    },
    traitIds: {
      type: "array",
      items: { type: "number" },
      description: "Trait IDs used to build the audience expression",
    },
    description: {
      type: "string",
      description: "Summary of the audience criteria used",
    },
    csvDownloadUrl: {
      type: "string",
      description: "URL to download the full audience CSV",
    },
  },
  required: ["audienceSize", "traitIds", "description", "csvDownloadUrl"],
};

console.log(`Generating audience: "${prompt}" ...\n`);

let structuredResult: unknown = null;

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
    outputFormat: {
      type: "json_schema",
      schema: audienceSchema,
    },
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
  } else if (message.type === "result" && message.subtype === "success") {
    structuredResult = (message as any).structured_output;
  }
}

console.log("\n\n--- Result ---\n");
if (structuredResult) {
  console.log(JSON.stringify(structuredResult, null, 2));
} else {
  console.log("(no structured output returned)");
}
