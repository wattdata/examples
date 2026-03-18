/**
 * Identity Resolution CLI (Native MCP Client)
 *
 * Given a CSV of email addresses, resolves each identity against the
 * Watt identity graph and enriches with basic demographic information.
 * Uses the MCP TypeScript SDK to connect directly to the Watt MCP server
 * and the Anthropic API for Claude.
 *
 * Usage:
 *   npx tsx resolve-enrich.ts path/to/emails.csv
 */

import "dotenv/config";
import { resolve } from "node:path";
import { existsSync, readFileSync } from "node:fs";
import Anthropic from "@anthropic-ai/sdk";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StreamableHTTPClientTransport } from "@modelcontextprotocol/sdk/client/streamableHttp.js";

const filePath = process.argv[2];
if (!filePath) {
  console.error("Usage: npx tsx resolve-enrich.ts <path-to-csv>");
  process.exit(1);
}

const absolutePath = resolve(filePath);
if (!existsSync(absolutePath)) {
  console.error(`File not found: ${absolutePath}`);
  process.exit(1);
}

console.log(`Resolving identities from ${absolutePath}\n`);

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

// Client-side tool: uploads a local file to a pre-signed URL.
// The Watt MCP server provides `generate_upload_url` which returns a
// pre-signed S3 URL, but has no way to push bytes from the client machine.
// This local tool bridges the gap so the agent can complete the workflow
// without asking the user to run curl manually.
const UPLOAD_TOOL_NAME = "upload_file_to_url";
const uploadTool: Anthropic.Tool = {
  name: UPLOAD_TOOL_NAME,
  description:
    "Upload a local file to a pre-signed URL via HTTP PUT. " +
    "Use this after obtaining an upload URL from generate_upload_url.",
  input_schema: {
    type: "object" as const,
    properties: {
      file_path: {
        type: "string",
        description: "Absolute path to the local file to upload.",
      },
      upload_url: {
        type: "string",
        description: "The pre-signed URL to PUT the file to.",
      },
      content_type: {
        type: "string",
        description: "MIME type of the file (default: text/csv).",
      },
    },
    required: ["file_path", "upload_url"],
  },
};

async function handleUpload(input: {
  file_path: string;
  upload_url: string;
  content_type?: string;
}): Promise<string> {
  const body = readFileSync(input.file_path);
  const res = await fetch(input.upload_url, {
    method: "PUT",
    headers: { "Content-Type": input.content_type ?? "text/csv" },
    body,
  });
  if (!res.ok) {
    return JSON.stringify({ error: `Upload failed: ${res.status} ${res.statusText}` });
  }
  return JSON.stringify({ status: "uploaded", bytes: body.length });
}

const tools: Anthropic.Tool[] = [
  ...mcpTools.map((t) => ({
    name: t.name,
    description: t.description ?? "",
    input_schema: t.inputSchema as Anthropic.Tool["input_schema"],
  })),
  uploadTool,
];

// --- Anthropic client ---
const anthropic = new Anthropic();
const messages: Anthropic.MessageParam[] = [
  {
    role: "user",
    content: `Upload the CSV file at ${absolutePath}. For each email, resolve the identity and enrich with basic demographic information. Do not save the file locally — return a CSV download URL.`,
  },
];

// --- Tool loop ---
let response = await anthropic.messages.create({
  model: "claude-sonnet-4-6",
  max_tokens: 16384,
  system:
    "You are an identity resolution assistant. Always return a CSV download URL. Never save files locally.",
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

  // Execute each tool call — local tools handled inline, MCP tools via server
  const toolResults: Anthropic.ToolResultBlockParam[] = [];
  for (const block of assistantContent) {
    if (block.type === "tool_use") {
      let text: string;
      if (block.name === UPLOAD_TOOL_NAME) {
        text = await handleUpload(block.input as Parameters<typeof handleUpload>[0]);
      } else {
        const result = await mcpClient.callTool(
          { name: block.name, arguments: block.input as Record<string, unknown> },
          undefined,
          TOOL_TIMEOUT,
        );
        const content = result.content as Array<{ type: string; text?: string }>;
        text = content
          .filter((c) => c.type === "text")
          .map((c) => c.text ?? "")
          .join("\n");
      }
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
      "You are an identity resolution assistant. Always return a CSV download URL. Never save files locally.",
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
