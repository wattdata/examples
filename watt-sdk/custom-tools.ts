/**
 * Custom Tools — Audience Generation with Slack Draft
 *
 * Generates a B2C audience and uses a custom tool to draft a Slack message
 * summarizing the results. The custom tool is injected into the agent alongside
 * the MCP-discovered Watt tools.
 *
 * Usage:
 *   npx tsx custom-tools.ts "Gen Z home cooking enthusiasts with $100k+ household income interested in culinary tourism or cooking events"
 */

import "dotenv/config";
import { tool } from "ai";
import { createWattClient, z } from "@wattdata/sdk";

const prompt =
  process.argv[2] ||
  "Gen Z home cooking enthusiasts with $100k+ household income interested in culinary tourism or cooking events";

const watt = createWattClient({
  wattApiKey: process.env.WATT_API_KEY!,
  wattMcpUrl: process.env.WATT_MCP_URL!,
  anthropicApiKey: process.env.ANTHROPIC_API_KEY!,
  tools: {
    draft_slack_message: tool({
      description: "Draft a Slack message summarizing audience generation findings",
      inputSchema: z.object({
        channel: z.string().describe("Slack channel to post to"),
        title: z.string().max(150).describe("Message title"),
        body: z.string().describe("Message body with key findings"),
        highlights: z
          .array(z.object({ label: z.string(), value: z.string() }))
          .optional()
          .describe("Key metrics to highlight"),
      }),
      execute: async (input) => {
        console.log("\n--- Slack Draft ---");
        console.log(`#${input.channel}: ${input.title}`);
        console.log(input.body);
        if (input.highlights?.length) {
          console.log("\nHighlights:");
          for (const h of input.highlights) {
            console.log(`  ${h.label}: ${h.value}`);
          }
        }
        console.log("--- End Draft ---\n");
        return { status: "drafted", ...input };
      },
    }),
  },
});

console.log(`Generating audience: "${prompt}" ...\n`);

const result = await watt.stream({
  prompt: `${prompt}\n\nAfter generating the audience, draft a Slack message to #marketing summarizing the results.`,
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
