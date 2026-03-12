# Claude Agent SDK + Watt Data (Python)

Run Claude as an agent with Watt Data tools via MCP. The SDK handles the tool loop — you provide a prompt, and the agent autonomously calls tools until it has a final answer.

## Setup

```bash
uv sync
cp .env.example .env
```

Add your `WATT_API_KEY` and `ANTHROPIC_API_KEY` to `.env`.

## Examples

| Example | Description | File |
|---------|-------------|------|
| Generate Audience | Build a B2C audience from a natural-language description | [`generate_audience.py`](./generate_audience.py) |
| Generate Audience (Structured) | Same, but returns typed JSON via `output_format` | [`generate_audience_structured.py`](./generate_audience_structured.py) |
| Resolve Identities | Resolve emails and enrich with demographic data | [`resolve_enrich.py`](./resolve_enrich.py) |

### Generate Audience

```bash
uv run generate_audience.py "Gen Z home cooking enthusiasts with $100k+ household income interested in culinary tourism or cooking events"
```

### Generate Audience (Structured Output)

Returns a structured JSON response with audience size, trait IDs, description, and CSV download URL. Tool calls are printed as they happen, and the final result is rendered with [Rich](https://github.com/Textualize/rich).

```bash
uv run generate_audience_structured.py "Gen Z home cooking enthusiasts with $100k+ household income interested in culinary tourism or cooking events"
```

### Resolve Identities

Given a CSV of email addresses, resolves each identity and enriches with basic demographic information.

```bash
uv run resolve_enrich.py path/to/emails.csv
```

## Docs

[Claude Agent SDK Quickstart](https://wattdata.ai/docs/v2/quickstart/claude-agent-sdk)
