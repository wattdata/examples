# Watt SDK Example

Connect to Watt Data using the `@wattdata/sdk` TypeScript client.

## Setup

```bash
# 1. Install dependencies
npm install

# 2. Set environment variables
cp .env.example .env
# Edit .env and add your WATT_API_KEY (and optionally ANTHROPIC_API_KEY for BYOK)
```

## Run

```bash
npm run generate-audience -- "Gen Z home cooking enthusiasts with $100k+ household income interested in culinary tourism or cooking events"
```

Generates a B2C audience matching the description and prints the results.

## Documentation

[Watt SDK quickstart](https://wattdata.ai/docs/v2/quickstart/watt-sdk) · [Full SDK guide](https://wattdata.ai/docs/v2/guides/sdk-integration)
