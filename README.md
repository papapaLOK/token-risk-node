# AI Token Risk Verifier

Remote MCP server and REST API for real-time ERC-20 / BEP-20 token risk checks on Base (`8453`), Ethereum (`1`), and BSC (`56`).

Aggregates `honeypot.is` (primary), `DexScreener`, and `GoPlus` (backup) into a single normalized `0-100` risk score with honeypot detection, buy/sell taxes, liquidity, pair age, holder count, and risk reasons.

## Endpoints

- **Remote MCP (`POST` JSON-RPC):** `https://token-risk-node.papanicko247.workers.dev/mcp`
- **Paid REST API (`GET`):** `https://token-risk-node.papanicko247.workers.dev/api/check?chain=8453&address=<0x_TOKEN_ADDRESS>`
- **Free Demo (locked to AERO on Base):** `https://token-risk-node.papanicko247.workers.dev/test`
- **Status:** `https://token-risk-node.papanicko247.workers.dev`
- **OpenAPI 3.1:** `https://token-risk-node.papanicko247.workers.dev/openapi.json`
- **x402 v2 Manifest:** `https://token-risk-node.papanicko247.workers.dev/.well-known/x402.json`
- **Agent Manifest:** `https://token-risk-node.papanicko247.workers.dev/.well-known/agent.json`
- **llms.txt:** `https://token-risk-node.papanicko247.workers.dev/llms.txt`

## MCP Tools

- `get_service_info` — Free metadata tool returning supported chains, pricing, and x402 v2 contract details.
- `check_token_risk` — Paid tool (`0.01 USDC` on Base via x402 v2). Parameters: `address` (required, `0x...`), `chain` (optional: `"8453"`, `"1"`, `"56"`, default `"8453"`).

## Pricing & Payment (x402 v2)

- **Price:** `0.01 USDC` (`10000` base units) per call
- **Network:** Base mainnet (`eip155:8453`)
- **Asset (USDC):** `0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913`
- **Headers:** `PAYMENT-REQUIRED` (HTTP 402), `PAYMENT-SIGNATURE` (request), `PAYMENT-RESPONSE` (settlement)
- **Version:** `2.2.0`
