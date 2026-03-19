/**
 * Structured Output — Audience Generation
 *
 * Generates a B2C audience and returns a typed JSON object instead of raw text.
 * Streams text and tool calls in real time, then prints the validated
 * structured result at the end.
 *
 * Usage:
 *   npx tsx structured-output.ts "Gen Z home cooking enthusiasts with $100k+ household income interested in culinary tourism or cooking events"
 */

import "dotenv/config";
import { createWattClient, Output, z } from "@wattdata/sdk";

const prompt =
  process.argv[2] ||
  "Gen Z home cooking enthusiasts with $100k+ household income interested in culinary tourism or cooking events";

const watt = createWattClient({
  wattApiKey: process.env.WATT_API_KEY!,
  wattMcpUrl: process.env.WATT_MCP_URL!,
  anthropicApiKey: process.env.ANTHROPIC_API_KEY!,
});

// Define the shape of the response
const audienceSchema = z.object({
  audienceSize: z
    .number()
    .describe("Total number of matched people in the audience"),
  traitIds: z
    .array(z.number())
    .describe("Trait IDs used to build the audience expression"),
  description: z
    .string()
    .describe("Summary of the audience criteria and how it was built"),
  csvDownloadUrl: z
    .string()
    .describe("URL to download the full audience as CSV"),
});

console.log(`Generating audience: "${prompt}" ...\n`);

// stream() with Output.object() — constrains the final response to the schema.
// Note: structured output disables extended thinking (Anthropic API constraint),
// so reasoning-delta events won't fire. Tool calls are the main streaming signal.
const result = await watt.stream({
  prompt: `${prompt}\n\nAfter generating the audience, return a CSV download URL.`,
  output: Output.object({ schema: audienceSchema }),
});

for await (const part of result.fullStream) {
  if (part.type === "reasoning-delta") {
    process.stdout.write(`\x1b[2m${part.text}\x1b[0m`);
  } else if (part.type === "text-delta") {
    process.stdout.write(part.text);
  } else if (part.type === "tool-call") {
    console.log(`  [tool] ${part.toolName}`);
  }
}

// After the stream completes, get the typed structured result
const output = await result.output;
console.log("\n\n--- Structured Result ---\n");
console.dir(output, { colors: true, depth: null });

await watt.close();
