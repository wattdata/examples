/**
 * Audience Generation — ToolLoopAgent
 *
 * Uses the AI SDK's ToolLoopAgent to wrap the MCP tools into a reusable
 * agent. Progress streams to the console in real time while the agent
 * works, then prints the structured result.
 *
 * Usage:
 *   npx tsx generate-audience-agent.ts "Gen Z home cooking enthusiasts with $100k+ household income interested in culinary tourism or cooking events"
 */

import "dotenv/config";
import { createMCPClient } from "@ai-sdk/mcp";
import { ToolLoopAgent, generateObject, stepCountIs } from "ai";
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

// Define a reusable agent with structured output
const audienceAgent = new ToolLoopAgent({
  model: anthropic("claude-sonnet-4-6"),
  instructions:
    "You are an audience generation assistant. Use the available tools to search for traits, find matching people, and return a CSV download URL. Always call tools to build the audience before returning results.",
  tools,
  stopWhen: stepCountIs(30),
});

console.log(`Generating audience: "${prompt}" ...\n`);

// Stream the agent's response, showing progress as it works
const result = await audienceAgent.stream({
  prompt: `${prompt}\n\nAfter generating the audience, return a CSV download URL.`,
  providerOptions: {
    anthropic: {
      thinking: { type: "enabled", budgetTokens: 10000 },
    },
  },
});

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
const audienceSchema = z.object({
  audienceSize: z.number().describe("Total number of matched people"),
  traitIds: z.array(z.number()).describe("Trait IDs used to build the audience expression"),
  description: z.string().describe("Summary of the audience criteria"),
  csvDownloadUrl: z.string().describe("URL to download the full audience CSV"),
});
const text = await result.text;
try {
  const { object } = await generateObject({
    model: anthropic("claude-sonnet-4-6"),
    schema: audienceSchema,
    prompt: `Extract the audience details from the following text:\n\n${text}`,
  });
  console.log(JSON.stringify(object, null, 2));
} catch {
  console.log(text);
}
await client.close();
