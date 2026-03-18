# Native MCP Client + Watt Data (TypeScript)

Connect directly to the Watt MCP server using the official MCP TypeScript SDK (`@modelcontextprotocol/sdk`) and the Anthropic API. No framework wrapper — the script manages the tool loop explicitly.

## Setup

```bash
# 1. Install dependencies
npm install

# 2. Set environment variables
cp .env.example .env
# Edit .env and add your WATT_API_KEY and ANTHROPIC_API_KEY
```

## Examples

### Generate Audience

Build a B2C audience from a natural-language description. The script connects to the Watt MCP server over Streamable HTTP, discovers available tools, and runs a tool loop with Claude to search for traits, build a query expression, and export a downloadable CSV.

```bash
npx tsx generate-audience.ts "Gen Z home cooking enthusiasts with $100k+ household income interested in culinary tourism or cooking events"
```

### Resolve Identities

Given a CSV of email addresses, resolves each identity and enriches with basic demographic information.

```bash
npx tsx resolve-enrich.ts path/to/emails.csv
```

## Docs

[MCP TypeScript SDK](https://github.com/modelcontextprotocol/typescript-sdk)
