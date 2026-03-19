# Watt SDK Examples

Connect to Watt Data using the `@wattdata/sdk` TypeScript client.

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

Describe an audience in plain English, get back a downloadable CSV.

```bash
npm run generate-audience -- "Gen Z home cooking enthusiasts with $100k+ household income interested in culinary tourism or cooking events"
```

### Structured Output

Same audience generation, but returns typed JSON (audience size, trait IDs, download URL) instead of raw text.

```bash
npm run structured-output -- "Gen Z home cooking enthusiasts with $100k+ household income interested in culinary tourism or cooking events"
```

### Custom Tools

Generates an audience and uses a custom `draft_slack_message` tool to summarize results as a Slack message draft.

```bash
npm run custom-tools -- "Gen Z home cooking enthusiasts with $100k+ household income interested in culinary tourism or cooking events"
```

## Documentation

[Watt SDK quickstart](https://wattdata.ai/docs/v2/quickstart/watt-sdk) · [Full SDK guide](https://wattdata.ai/docs/v2/guides/sdk-integration)
