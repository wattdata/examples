/**
 * Audience Generation CLI (Native MCP Client)
 *
 * Generates a B2C audience from a natural-language description using the
 * MCP TypeScript SDK to connect directly to the Watt MCP server and the
 * Anthropic API for Claude. No framework wrapper — the script manages
 * the tool loop explicitly.
 *
 * Usage:
 *   npx tsx generate-audience.ts "Gen Z home cooking enthusiasts with $100k+ household income interested in culinary tourism or cooking events"
 */

import "dotenv/config";
import Anthropic from "@anthropic-ai/sdk";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StreamableHTTPClientTransport } from "@modelcontextprotocol/sdk/client/streamableHttp.js";

const prompt =
  process.argv[2] ||
  "Gen Z home cooking enthusiasts with $100k+ household income interested in culinary tourism or cooking events";

console.log(`Generating audience: "${prompt}" ...\n`);

// --- MCP connection ---
const TOOL_TIMEOUT = { timeout: 300_000 };
const mcpClient = new Client({ name: "mcp-client-example", version: "1.0.0" });
const transport = new StreamableHTTPClientTransport(
  new URL(process.env.WATT_MCP_URL!),
  {
    requestInit: {
      headers: new Headers({
        Authorization: `Bearer ${process.env.WATT_API_KEY}`,
      }),
    },
  },
);
await mcpClient.connect(transport);

// --- Discover tools and map to Anthropic format ---
const { tools: mcpTools } = await mcpClient.listTools();
const tools: Anthropic.Tool[] = mcpTools.map((t) => ({
  name: t.name,
  description: t.description ?? "",
  input_schema: t.inputSchema as Anthropic.Tool["input_schema"],
}));

// --- Anthropic client ---
const anthropic = new Anthropic();
const messages: Anthropic.MessageParam[] = [
  {
    role: "user",
    content: `${prompt}\n\nAfter generating the audience, return a CSV download URL.`,
  },
];

// --- Tool loop ---
let response = await anthropic.messages.create({
  model: "claude-sonnet-4-6",
  max_tokens: 16384,
  system:
    "You are an audience generation assistant. Use the available tools to search for traits, find matching people, and return a CSV download URL. Always call tools to build the audience before returning results.",
  tools,
  messages,
});

while (response.stop_reason === "tool_use") {
  const assistantContent = response.content;

  for (const block of assistantContent) {
    if (block.type === "thinking") {
      process.stdout.write(`\x1b[2m${block.thinking}\x1b[0m`);
    } else if (block.type === "text") {
      process.stdout.write(block.text);
    } else if (block.type === "tool_use") {
      console.log(`  [tool] ${block.name}`);
    }
  }

  // Execute each tool call via MCP
  const toolResults: Anthropic.ToolResultBlockParam[] = [];
  for (const block of assistantContent) {
    if (block.type === "tool_use") {
      const result = await mcpClient.callTool(
        { name: block.name, arguments: block.input as Record<string, unknown> },
        undefined,
        TOOL_TIMEOUT,
      );
      const content = result.content as Array<{ type: string; text?: string }>;
      const text = content
        .filter((c) => c.type === "text")
        .map((c) => c.text ?? "")
        .join("\n");
      toolResults.push({
        type: "tool_result",
        tool_use_id: block.id,
        content: text,
      });
    }
  }

  messages.push({ role: "assistant", content: assistantContent });
  messages.push({ role: "user", content: toolResults });

  response = await anthropic.messages.create({
    model: "claude-sonnet-4-6",
    max_tokens: 16384,
    system:
      "You are an audience generation assistant. Use the available tools to search for traits, find matching people, and return a CSV download URL. Always call tools to build the audience before returning results.",
    tools,
    messages,
  });
}

// --- Print final response ---
for (const block of response.content) {
  if (block.type === "thinking") {
    process.stdout.write(`\x1b[2m${block.thinking}\x1b[0m`);
  } else if (block.type === "text") {
    process.stdout.write(block.text);
  }
}

console.log();
await mcpClient.close();
