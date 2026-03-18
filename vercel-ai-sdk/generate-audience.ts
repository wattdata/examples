/**
 * Audience Generation — MCP Client + streamText
 *
 * Connects directly to the Watt MCP server, discovers tools, and uses
 * streamText with structured output. Progress streams to the console
 * in real time while the agent works, then prints the structured result.
 *
 * Usage:
 *   npx tsx generate-audience.ts "Gen Z home cooking enthusiasts with $100k+ household income interested in culinary tourism or cooking events"
 */

import "dotenv/config";
import { createMCPClient } from "@ai-sdk/mcp";
import { streamText, generateObject, stepCountIs } from "ai";
import { anthropic } from "@ai-sdk/anthropic";
import { z } from "zod";

const prompt = process.argv[2] || "Gen Z home cooking enthusiasts with $100k+ household income interested in culinary tourism or cooking events";

// Connect to the Watt MCP server and discover available tools
const client = await createMCPClient({
  transport: {
    type: "http",
    url: process.env.WATT_MCP_URL!,
    headers: { Authorization: `Bearer ${process.env.WATT_API_KEY!}` },
  },
});

const tools = await client.tools();

// Schema for the structured response
const audienceSchema = z.object({
  audienceSize: z.number().describe("Total number of matched people"),
  traitIds: z.array(z.number()).describe("Trait IDs used to build the audience expression"),
  description: z.string().describe("Summary of the audience criteria used"),
  csvDownloadUrl: z.string().describe("URL to download the full audience CSV"),
});

console.log(`Generating audience: "${prompt}" ...\n`);

// Stream the response so progress appears in real time
const result = streamText({
  model: anthropic("claude-sonnet-4-6"),
  system:
    "You are an audience generation assistant. Use the available tools to search for traits, find matching people, and return a CSV download URL. Always call tools to build the audience before returning results.",
  tools,
  stopWhen: stepCountIs(30),
  prompt: `${prompt}\n\nAfter generating the audience, return a CSV download URL.`,
  providerOptions: {
    anthropic: {
      thinking: { type: "enabled", budgetTokens: 10000 },
    },
  },
  onFinish: () => client.close(),
});

// Show thinking, tool calls, and text as the agent works
for await (const part of result.fullStream) {
  if (part.type === "reasoning" && part.textDelta) {
    process.stdout.write(`\x1b[2m${part.textDelta}\x1b[0m`);
  } else if (part.type === "text-delta" && part.textDelta) {
    process.stdout.write(part.textDelta);
  } else if (part.type === "tool-call") {
    console.log(`  [tool] ${part.toolName}`);
  }
}

// Extract structured data from the final text
console.log("\n\n--- Result ---\n");
try {
  const { object } = await generateObject({
    model: anthropic("claude-sonnet-4-6"),
    schema: audienceSchema,
    prompt: `Extract the audience details from the following text:\n\n${await result.text}`,
  });
  console.log(JSON.stringify(object, null, 2));
} catch {
  console.log(await result.text);
}
