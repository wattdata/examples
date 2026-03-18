# Native MCP Client + Watt Data (Python)

Connect directly to the Watt MCP server using the official MCP Python SDK (`mcp`) and the Anthropic API. No framework wrapper — the script manages the tool loop explicitly.

## Setup

```bash
uv sync
cp .env.example .env
# Edit .env and add your WATT_API_KEY and ANTHROPIC_API_KEY
```

## Examples

### Generate Audience

Build a B2C audience from a natural-language description. The script connects to the Watt MCP server over Streamable HTTP, discovers available tools, and runs a tool loop with Claude to search for traits, build a query expression, and export a downloadable CSV.

```bash
uv run generate_audience.py "Gen Z home cooking enthusiasts with $100k+ household income interested in culinary tourism or cooking events"
```

### Resolve Identities

Given a CSV of email addresses, resolves each identity and enriches with basic demographic information.

```bash
uv run resolve_enrich.py path/to/emails.csv
```

## Docs

[MCP Python SDK](https://github.com/modelcontextprotocol/python-sdk)
