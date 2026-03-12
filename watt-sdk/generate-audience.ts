/**
 * Audience Generation CLI
 *
 * Generates a B2C audience from a natural-language description using the Watt SDK.
 * The agent autonomously searches for matching traits, builds a query expression,
 * and exports the results as CSV.
 *
 * Usage:
 *   npx tsx generate-audience.ts "Gen Z home cooking enthusiasts with $100k+ household income interested in culinary tourism or cooking events"
 */

import "dotenv/config";
import { createWattClient } from "@wattdata/sdk";

// Read the audience description from the command line
const prompt = process.argv[2] || "Gen Z home cooking enthusiasts with $100k+ household income interested in culinary tourism or cooking events";

// Initialize the Watt client — requires WATT_API_KEY and ANTHROPIC_API_KEY in .env
const watt = createWattClient({
  wattApiKey: process.env.WATT_API_KEY!,
  wattMcpUrl: process.env.WATT_MCP_URL!,
  anthropicApiKey: process.env.ANTHROPIC_API_KEY!,
});

console.log(`Generating audience: "${prompt}" ...\n`);

// Stream the response so output appears in real time as the agent works
const result = await watt.stream({
  prompt: `${prompt}\n\nAfter generating the audience, return a CSV download URL.`,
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

console.log();
await watt.close();
