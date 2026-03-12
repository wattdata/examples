# Vercel AI SDK Example

Generate B2C audiences using Vercel's AI SDK with the Watt MCP server. Two approaches are shown — `generateText` and `ToolLoopAgent` — so you can compare them.

## Setup

```bash
npm install
cp .env.example .env
# Add your WATT_API_KEY and ANTHROPIC_API_KEY to .env
```

## Examples

### 1. MCP Client + `generateText`

Connects to the MCP server, discovers tools, and uses `streamText` for the agentic tool loop followed by `generateObject` to extract a typed response.

```bash
npm run generate-audience -- "Gen Z home cooking enthusiasts with $100k+ household income interested in culinary tourism or cooking events"
```

### 2. `ToolLoopAgent`

Wraps the same MCP tools in a reusable `ToolLoopAgent`. The agent manages its own tool loop and reports how many steps it took.

```bash
npm run generate-audience-agent -- "Gen Z home cooking enthusiasts with $100k+ household income interested in culinary tourism or cooking events"
```


## Documentation

[Vercel AI SDK quickstart](https://wattdata.ai/docs/v2/quickstart/vercel-ai-sdk)
