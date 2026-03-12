# Claude Agent SDK + Watt Data (TypeScript)

Run Claude as an agent with Watt Data tools via MCP.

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

Build a B2C audience from a natural-language description. The agent searches for matching traits, builds a query expression, and exports a downloadable CSV.

```bash
npx tsx generate-audience.ts "Gen Z home cooking enthusiasts with $100k+ household income interested in culinary tourism or cooking events"
```

### Generate Audience (Structured Output)

Same as above but uses `outputFormat` to return a typed JSON response with audience size, trait IDs, description, and CSV download URL.

```bash
npx tsx generate-audience-structured.ts "Gen Z home cooking enthusiasts with $100k+ household income interested in culinary tourism or cooking events"
```

### Resolve Identities

Given a CSV of email addresses, resolves each identity and enriches with basic demographic information.

```bash
npx tsx resolve-enrich.ts path/to/emails.csv
```

## Docs

[Claude Agent SDK Quickstart](https://wattdata.ai/docs/v2/quickstart/claude-agent-sdk)
