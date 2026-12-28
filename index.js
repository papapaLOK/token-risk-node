const MEMORY_CACHE = new Map();
const CACHE_TTL_MS = 2 * 60 * 1000;
const MAX_CACHE_ENTRIES = 200;

const VERSION = "2.2.0";
const DEMO_CHAIN_ID = "8453";
const DEMO_ADDRESS = "0x940181a94a35a4569e4529a3cdfb74e38fd98631";
const BASE_NETWORK_CAIP2 = "eip155:8453";
const BASE_USDC_ADDRESS = "0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913";

const SUPPORTED_CHAINS = {
  "8453": "base",
  "1": "ethereum",
  "56": "bsc"
};

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const baseCorsHeaders = {
      "Access-Control-Allow-Origin": "*",
      "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
      "Access-Control-Allow-Headers": "Content-Type, Authorization, PAYMENT-SIGNATURE, X-PAYMENT",
      "Access-Control-Expose-Headers": "PAYMENT-REQUIRED, PAYMENT-RESPONSE, X-PAYMENT-RESPONSE"
    };
    const corsHeaders = {
      ...baseCorsHeaders,
      "Content-Type": "application/json; charset=utf-8"
    };

    if (request.method === "OPTIONS") {
      return new Response(null, { status: 204, headers: baseCorsHeaders });
    }

    const facilitatorUrl = (env.FACILITATOR_URL || "").trim().replace(/\/+$/, "");
    const paymentsConfigured = Boolean(facilitatorUrl);
    const priceUsdc = env.PRICE_USDC || "0.01";

    // 1. Hlavna stranka (stav stroja)
    if (url.pathname === "/" && request.method === "GET") {
      return new Response(JSON.stringify({
        status: "ONLINE 24/7",
        version: VERSION,
        x402_version: 2,
        service: "AI Token Risk Verifier (Base / ETH / BSC)",
        supported_chains: SUPPORTED_CHAINS,
        payment_network: BASE_NETWORK_CAIP2,
        wallet: env.WALLET_ADDRESS,
        price_usdc: priceUsdc,
        payments_configured: paymentsConfigured,
        facilitator_url: paymentsConfigured ? facilitatorUrl : null,
        mcp_locked: true,
        endpoints: {
          mcp: `${url.origin}/mcp`,
          paid_api: `${url.origin}/api/check?chain=${DEMO_CHAIN_ID}&address=${DEMO_ADDRESS}`,
          openapi: `${url.origin}/openapi.json`,
          llms_txt: `${url.origin}/llms.txt`,
          agent_manifest: `${url.origin}/.well-known/agent.json`,
          x402_manifest: `${url.origin}/.well-known/x402.json`,
          demo_test: `${url.origin}/test`,
          demo_debug: `${url.origin}/debug`
        }
      }, null, 2), { headers: corsHeaders });
    }

    // 2. Strojovo citatelne vizitky pre AI agentov a x402 skenery
    if ((url.pathname === "/.well-known/x402.json" || url.pathname === "/.well-known/x402") && request.method === "GET") {
      return new Response(JSON.stringify({
        x402Version: 2,
        name: "AI Token Risk Verifier",
        version: VERSION,
        description: "Real-time ERC-20/BEP-20 honeypot simulation, buy/sell taxes, liquidity, pair age, holder count, and 0-100 risk score.",
        liveSettlementEnabled: paymentsConfigured,
        resources: [
          {
            method: "GET",
            url: `${url.origin}/api/check`,
            description: "Analyze any token on Base (8453), Ethereum (1), or BSC (56) via query params ?chain=8453&address=0x...",
            accepts: [buildPaymentRequirement(env)],
            extensions: buildBazaarExtension("GET")
          },
          {
            method: "POST",
            url: `${url.origin}/mcp`,
            description: "MCP JSON-RPC endpoint; paid tool: check_token_risk (free: tools/list, get_service_info)",
            accepts: [buildPaymentRequirement(env)],
            extensions: buildBazaarExtension("MCP")
          }
        ]
      }, null, 2), { headers: corsHeaders });
    }

    if (url.pathname === "/llms.txt" && request.method === "GET") {
      const text = [
        "# AI Token Risk Verifier",
        "",
        "Unified token security, honeypot, tax, liquidity, and risk scoring API for AI agents.",
        "Aggregates honeypot.is (primary), DexScreener, and GoPlus (backup) into a single normalized JSON verdict.",
        "",
        "## Pricing & Payment",
        `- Price: ${priceUsdc} USDC per request (${usdcToBaseUnits(priceUsdc)} base units)`,
        "- Protocol: x402 v2 (HTTP 402 + PAYMENT-REQUIRED / PAYMENT-SIGNATURE / PAYMENT-RESPONSE headers)",
        `- Network: Base mainnet (${BASE_NETWORK_CAIP2})`,
        `- Asset (USDC on Base): ${BASE_USDC_ADDRESS}`,
        `- Pay To: ${env.WALLET_ADDRESS}`,
        `- Live Settlement Enabled: ${paymentsConfigured}`,
        "",
        "## Supported Chains",
        "- 8453: Base",
        "- 1: Ethereum",
        "- 56: BSC",
        "",
        "## Endpoints",
        `- GET ${url.origin}/api/check?chain=8453&address=<0x_TOKEN_ADDRESS> (paid via x402 v2)`,
        `- POST ${url.origin}/mcp (MCP JSON-RPC; tools/list & get_service_info are free, check_token_risk is paid via x402 v2)`,
        `- GET ${url.origin}/test (free demo locked to AERO on Base)`,
        `- GET ${url.origin}/openapi.json (OpenAPI 3.1 schema)`,
        `- GET ${url.origin}/.well-known/x402.json (x402 v2 discovery manifest)`,
        `- GET ${url.origin}/.well-known/agent.json (machine-readable service manifest)`
      ].join("\n");

      return new Response(text, {
        headers: {
          ...baseCorsHeaders,
          "Content-Type": "text/plain; charset=utf-8"
        }
      });
    }

    if (url.pathname === "/.well-known/agent.json" && request.method === "GET") {
      return new Response(JSON.stringify({
        name: "AI Token Risk Verifier",
        version: VERSION,
        description: "Real-time ERC-20/BEP-20 honeypot simulation, buy/sell taxes, liquidity, pair age, holder count, and normalized 0-100 risk score in one call.",
        url: url.origin,
        supported_chains: SUPPORTED_CHAINS,
        pricing: {
          protocol: "x402",
          x402_version: 2,
          network: BASE_NETWORK_CAIP2,
          chain_id: 8453,
          asset: BASE_USDC_ADDRESS,
          currency: "USDC",
          price: priceUsdc,
          amount_base_units: usdcToBaseUnits(priceUsdc),
          pay_to: env.WALLET_ADDRESS,
          live_settlement_enabled: paymentsConfigured
        },
        interfaces: {
          rest_api: `${url.origin}/api/check`,
          openapi: `${url.origin}/openapi.json`,
          x402_manifest: `${url.origin}/.well-known/x402.json`,
          mcp_endpoint: `${url.origin}/mcp`,
          mcp_paid_tool: "check_token_risk",
          mcp_free_tool: "get_service_info",
          demo: `${url.origin}/test`
        }
      }, null, 2), { headers: corsHeaders });
    }

    if (url.pathname === "/openapi.json" && request.method === "GET") {
      return new Response(JSON.stringify({
        openapi: "3.1.0",
        info: {
          title: "AI Token Risk Verifier",
          version: VERSION,
          description: `Real-time token honeypot, tax, liquidity, holder count, and risk score API. Paid via x402 v2 (${priceUsdc} USDC on ${BASE_NETWORK_CAIP2}).`
        },
        servers: [{ url: url.origin }],
        paths: {
          "/": {
            get: {
              summary: "Service health and configuration status",
              responses: { "200": { description: "Service status JSON" } }
            }
          },
          "/test": {
            get: {
              summary: "Free demo report locked to AERO on Base (arbitrary tokens require ADMIN_KEY)",
              responses: {
                "200": { description: "Token risk report JSON" },
                "401": { description: "Restricted to demo token without ADMIN_KEY" }
              }
            }
          },
          "/api/check": {
            get: {
              summary: "Analyze any token on Base (8453), Ethereum (1), or BSC (56)",
              parameters: [
                {
                  name: "chain",
                  in: "query",
                  required: false,
                  schema: { type: "string", enum: ["8453", "1", "56"], default: "8453" },
                  description: "Chain ID: 8453 (Base), 1 (Ethereum), 56 (BSC)"
                },
                {
                  name: "address",
                  in: "query",
                  required: true,
                  schema: { type: "string", pattern: "^0x[a-fA-F0-9]{40}$" },
                  description: "Token contract address"
                }
              ],
              responses: {
                "200": { description: "Verified token risk report JSON (includes PAYMENT-RESPONSE header)" },
                "400": { description: "Invalid chain ID or token address" },
                "402": { description: "Payment Required (x402 v2 PAYMENT-REQUIRED base64 header + JSON body)" },
                "503": { description: "Upstream security data unavailable; payment was not settled" }
              }
            }
          }
        }
      }, null, 2), { headers: corsHeaders });
    }

    // 3. Testovaci vstup: bez ADMIN_KEY len ukazkovy token AERO
    if (url.pathname === "/test" && request.method === "GET") {
      const requestedAddress = (url.searchParams.get("address") || DEMO_ADDRESS).trim().toLowerCase();
      const requestedChain = String(url.searchParams.get("chain") || DEMO_CHAIN_ID).trim();
      const isDemo = requestedChain === DEMO_CHAIN_ID && requestedAddress === DEMO_ADDRESS;

      if (!isDemo && !isAuthorizedAdmin(request, url, env)) {
        return new Response(JSON.stringify({
          error: "Free /test is restricted to the demo AERO token. Use /api/check for arbitrary tokens or provide ADMIN_KEY."
        }, null, 2), { status: 401, headers: corsHeaders });
      }

      const validationError = validateTokenParams(requestedChain, requestedAddress);
      if (validationError) {
        return new Response(JSON.stringify({ error: validationError }, null, 2), { status: 400, headers: corsHeaders });
      }

      const report = await analyzeToken(requestedChain, requestedAddress);
      return new Response(JSON.stringify(report, null, 2), { headers: corsHeaders });
    }

    // 4. Diagnostika: bez ADMIN_KEY len ukazkovy token AERO
    if (url.pathname === "/debug" && request.method === "GET") {
      const requestedAddress = (url.searchParams.get("address") || DEMO_ADDRESS).trim().toLowerCase();
      const requestedChain = String(url.searchParams.get("chain") || DEMO_CHAIN_ID).trim();
      const isDemo = requestedChain === DEMO_CHAIN_ID && requestedAddress === DEMO_ADDRESS;

      if (!isDemo && !isAuthorizedAdmin(request, url, env)) {
        return new Response(JSON.stringify({
          error: "Debug endpoint for arbitrary tokens requires ADMIN_KEY."
        }, null, 2), { status: 401, headers: corsHeaders });
      }

      const validationError = validateTokenParams(requestedChain, requestedAddress);
      if (validationError) {
        return new Response(JSON.stringify({ error: validationError }, null, 2), { status: 400, headers: corsHeaders });
      }

      const reqHeaders = {
        "Accept": "application/json",
        "User-Agent": `Mozilla/5.0 (compatible; TokenRiskNode/${VERSION})`
      };

      const [hpRes, goRes, dexRes] = await Promise.allSettled([
        fetchWithTimeout(`https://api.honeypot.is/v2/IsHoneypot?address=${requestedAddress}&chainID=${requestedChain}`, { headers: reqHeaders }),
        fetchWithTimeout(`https://api.gopluslabs.io/api/v1/token_security/${requestedChain}?contract_addresses=${requestedAddress}`, { headers: reqHeaders }),
        fetchWithTimeout(`https://api.dexscreener.com/latest/dex/tokens/${requestedAddress}`, { headers: reqHeaders })
      ]);

      const readInfo = async (res, includePreview) => {
        if (res.status !== "fulfilled") {
          return { error: String(res.reason) };
        }
        const info = { status: res.value.status, ok: res.value.ok };
        if (includePreview) {
          info.preview = (await res.value.text()).slice(0, 400);
        }
        return info;
      };

      return new Response(JSON.stringify({
        checked_address: requestedAddress,
        chain_id: requestedChain,
        honeypot_is: await readInfo(hpRes, true),
        goplus_backup: await readInfo(goRes, true),
        dexscreener: await readInfo(dexRes, false)
      }, null, 2), { headers: corsHeaders });
    }

    // 5. Platena brana pre cudzich AI agentov (x402 v2 - fail-closed)
    if (url.pathname === "/api/check") {
      if (request.method !== "GET") {
        return new Response(JSON.stringify({ error: "Method Not Allowed. Use GET." }), {
          status: 405,
          headers: { ...corsHeaders, "Allow": "GET, OPTIONS" }
        });
      }

      const paymentRequirement = buildPaymentRequirement(env);
      const resourceObj = {
        url: request.url,
        description: "Real-time token honeypot, taxes, liquidity, pair age, holder count, and 0-100 risk score",
        mimeType: "application/json"
      };
      const extensions = buildBazaarExtension("GET");
      const paymentHeader = request.headers.get("PAYMENT-SIGNATURE") || request.headers.get("X-PAYMENT");

      if (!paymentHeader) {
        const requiredBody = buildPaymentRequiredBody(resourceObj, paymentRequirement, extensions, "Payment Required");
        return new Response(JSON.stringify(requiredBody, null, 2), {
          status: 402,
          headers: {
            ...corsHeaders,
            "PAYMENT-REQUIRED": toBase64(requiredBody)
          }
        });
      }

      const rawAddress = url.searchParams.get("address") || "";
      const chain = String(url.searchParams.get("chain") || DEMO_CHAIN_ID).trim();
      const validationError = validateTokenParams(chain, rawAddress);
      if (validationError) {
        return new Response(JSON.stringify({ error: validationError }), { status: 400, headers: corsHeaders });
      }

      const paymentCheck = await processX402V2Payment(
        env,
        paymentHeader,
        resourceObj,
        paymentRequirement,
        extensions,
        () => analyzeToken(chain, rawAddress)
      );

      if (!paymentCheck.ok) {
        const errHeaders = { ...corsHeaders };
        if (paymentCheck.status === 402) {
          errHeaders["PAYMENT-REQUIRED"] = toBase64(paymentCheck.body);
        }
        return new Response(JSON.stringify(paymentCheck.body, null, 2), {
          status: paymentCheck.status,
          headers: errHeaders
        });
      }

      return new Response(JSON.stringify(paymentCheck.report, null, 2), {
        headers: {
          ...corsHeaders,
          "PAYMENT-RESPONSE": paymentCheck.paymentResponseHeader,
          "X-PAYMENT-RESPONSE": paymentCheck.paymentResponseHeader
        }
      });
    }

    // 6. Vstup pre AI agentov (MCP protokol)
    if (url.pathname === "/mcp") {
      if (request.method !== "POST") {
        return new Response(JSON.stringify({ error: "Method Not Allowed. Use POST for MCP JSON-RPC." }), {
          status: 405,
          headers: { ...corsHeaders, "Allow": "POST, OPTIONS" }
        });
      }

      let body;
      try {
        body = await request.json();
      } catch (_) {
        return new Response(JSON.stringify({
          jsonrpc: "2.0",
          id: null,
          error: { code: -32700, message: "Parse error: invalid JSON" }
        }), { status: 400, headers: corsHeaders });
      }

      if (typeof body !== "object" || body === null || Array.isArray(body)) {
        return new Response(JSON.stringify({
          jsonrpc: "2.0",
          id: null,
          error: { code: -32600, message: "Invalid Request" }
        }), { status: 400, headers: corsHeaders });
      }

      const isNotification =
        !Object.prototype.hasOwnProperty.call(body, "id") &&
        typeof body.method === "string" &&
        body.method.startsWith("notifications/");

      if (isNotification) {
        return new Response(null, { status: 202, headers: baseCorsHeaders });
      }

      const id = body.id ?? null;

      if (body.method === "initialize") {
        return new Response(JSON.stringify({
          jsonrpc: "2.0",
          id,
          result: {
            protocolVersion: "2024-11-05",
            capabilities: { tools: {} },
            serverInfo: { name: "token-risk-node", version: VERSION }
          }
        }), { headers: corsHeaders });
      }

      if (body.method === "ping") {
        return new Response(JSON.stringify({
          jsonrpc: "2.0",
          id,
          result: {}
        }), { headers: corsHeaders });
      }

      if (body.method === "tools/list") {
        return new Response(JSON.stringify({
          jsonrpc: "2.0",
          id,
          result: {
            tools: [
              {
                name: "get_service_info",
                description: "Free metadata tool. Returns pricing, supported chains (Base, Ethereum, BSC), x402 v2 payment contract details, and live settlement status.",
                inputSchema: {
                  type: "object",
                  properties: {}
                }
              },
              {
                name: "check_token_risk",
                description: `Paid tool (${priceUsdc} USDC on Base ${BASE_NETWORK_CAIP2} via x402 v2). Aggregates honeypot simulation, buy/sell taxes, liquidity, pair age, holder count, and 24h trading metrics into a normalized 0-100 risk score with reasons.`,
                inputSchema: {
                  type: "object",
                  properties: {
                    address: { type: "string", description: "Token contract address (0x...)" },
                    chain: {
                      type: "string",
                      enum: ["8453", "1", "56"],
                      description: "Chain ID: 8453 (Base), 1 (Ethereum), 56 (BSC)",
                      default: "8453"
                    }
                  },
                  required: ["address"]
                }
              }
            ]
          }
        }), { headers: corsHeaders });
      }

      if (body.method === "tools/call") {
        const toolName = body.params?.name;

        if (toolName === "get_service_info") {
          const info = {
            service: "AI Token Risk Verifier",
            version: VERSION,
            supported_chains: SUPPORTED_CHAINS,
            price_usdc: priceUsdc,
            payment_protocol: "x402",
            x402_version: 2,
            payment_network: BASE_NETWORK_CAIP2,
            usdc_contract: BASE_USDC_ADDRESS,
            pay_to: env.WALLET_ADDRESS,
            payments_configured: paymentsConfigured,
            rest_endpoint: `${url.origin}/api/check`,
            openapi: `${url.origin}/openapi.json`,
            x402_manifest: `${url.origin}/.well-known/x402.json`
          };
          return new Response(JSON.stringify({
            jsonrpc: "2.0",
            id,
            result: {
              content: [{ type: "text", text: JSON.stringify(info, null, 2) }]
            }
          }), { headers: corsHeaders });
        }

        if (toolName === "check_token_risk") {
          const paymentRequirement = buildPaymentRequirement(env);
          const resourceObj = {
            url: `${url.origin}/mcp`,
            description: "MCP tool check_token_risk: real-time token honeypot, taxes, liquidity, holder count, and 0-100 risk score",
            mimeType: "application/json"
          };
          const extensions = buildBazaarExtension("MCP");
          const paymentHeader = request.headers.get("PAYMENT-SIGNATURE") || request.headers.get("X-PAYMENT");

          if (!paymentHeader) {
            const requiredBody = buildPaymentRequiredBody(resourceObj, paymentRequirement, extensions, "Payment Required");
            return new Response(JSON.stringify({
              jsonrpc: "2.0",
              id,
              error: {
                code: 402,
                message: "Payment Required (x402 v2)",
                data: requiredBody
              }
            }), {
              status: 402,
              headers: {
                ...corsHeaders,
                "PAYMENT-REQUIRED": toBase64(requiredBody)
              }
            });
          }

          const args = (typeof body.params?.arguments === "object" && body.params.arguments !== null)
            ? body.params.arguments
            : {};
          const rawAddress = args.address;
          const chain = String(args.chain ?? DEMO_CHAIN_ID).trim();
          const validationError = validateTokenParams(chain, rawAddress);
          if (validationError) {
            return new Response(JSON.stringify({
              jsonrpc: "2.0",
              id,
              error: { code: -32602, message: validationError }
            }), { status: 400, headers: corsHeaders });
          }

          const paymentCheck = await processX402V2Payment(
            env,
            paymentHeader,
            resourceObj,
            paymentRequirement,
            extensions,
            () => analyzeToken(chain, rawAddress)
          );

          if (!paymentCheck.ok) {
            const errHeaders = { ...corsHeaders };
            if (paymentCheck.status === 402) {
              errHeaders["PAYMENT-REQUIRED"] = toBase64(paymentCheck.body);
            }
            return new Response(JSON.stringify({
              jsonrpc: "2.0",
              id,
              error: {
                code: paymentCheck.status,
                message: paymentCheck.body?.error || "Payment verification failed",
                data: paymentCheck.body
              }
            }), { status: paymentCheck.status, headers: errHeaders });
          }

          return new Response(JSON.stringify({
            jsonrpc: "2.0",
            id,
            result: {
              content: [{ type: "text", text: JSON.stringify(paymentCheck.report, null, 2) }]
            }
          }), {
            headers: {
              ...corsHeaders,
              "PAYMENT-RESPONSE": paymentCheck.paymentResponseHeader,
              "X-PAYMENT-RESPONSE": paymentCheck.paymentResponseHeader
            }
          });
        }

        return new Response(JSON.stringify({
          jsonrpc: "2.0",
          id,
          error: { code: -32602, message: `Unknown tool: ${String(toolName || "")}` }
        }), { status: 400, headers: corsHeaders });
      }

      return new Response(JSON.stringify({
        jsonrpc: "2.0",
        id,
        error: { code: -32601, message: "Method not found" }
      }), { headers: corsHeaders });
    }

    return new Response(JSON.stringify({ error: "Not found" }), { status: 404, headers: corsHeaders });
  }
};

function timingSafeEqual(a, b) {
  if (typeof a !== "string" || typeof b !== "string") return false;
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) {
    diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  }
  return diff === 0;
}

function isAuthorizedAdmin(request, url, env) {
  const key = (env.ADMIN_KEY || "").trim();
  if (!key) return false;
  const queryKey = url.searchParams.get("key") || "";
  const authHeader = request.headers.get("Authorization") || "";
  const bearer = authHeader.startsWith("Bearer ") ? authHeader.slice(7).trim() : "";
  return timingSafeEqual(queryKey, key) || timingSafeEqual(bearer, key);
}

function usdcToBaseUnits(priceStr) {
  const num = Number(priceStr);
  if (!Number.isFinite(num) || num <= 0) return "10000";
  return String(Math.round(num * 1_000_000));
}

function buildPaymentRequirement(env) {
  return {
    scheme: "exact",
    network: BASE_NETWORK_CAIP2,
    amount: usdcToBaseUnits(env.PRICE_USDC || "0.01"),
    asset: BASE_USDC_ADDRESS,
    payTo: env.WALLET_ADDRESS,
    maxTimeoutSeconds: 60,
    extra: {
      name: "USD Coin",
      version: "2"
    }
  };
}

function buildBazaarExtension(mode) {
  const outputExample = {
    address: DEMO_ADDRESS,
    chain_id: "8453",
    chain_name: "base",
    symbol: "AERO",
    price_usd: "0.3949",
    liquidity_usd: 2421233,
    total_holders: 729049,
    security_checked: true,
    is_honeypot: false,
    buy_tax_percent: 0,
    sell_tax_percent: 0,
    risk_score: 0,
    verdict: "LOW_RISK"
  };

  if (mode === "MCP") {
    return {
      bazaar: {
        info: {
          input: {
            example: {
              chain: "8453",
              address: "0x940181a94A35A4569E4529A3CDfB74e38FD98631"
            }
          },
          output: {
            type: "json",
            example: outputExample
          }
        }
      }
    };
  }

  return {
    bazaar: {
      info: {
        input: {
          type: "http",
          method: "GET",
          queryParams: {
            chain: "8453",
            address: "0x940181a94A35A4569E4529A3CDfB74e38FD98631"
          }
        },
        output: {
          type: "json",
          example: outputExample
        }
      }
    }
  };
}

function buildPaymentRequiredBody(resourceObj, paymentRequirement, extensions, message) {
  return {
    x402Version: 2,
    error: message,
    resource: resourceObj,
    accepts: [paymentRequirement],
    extensions
  };
}

function toBase64(obj) {
  const bytes = new TextEncoder().encode(JSON.stringify(obj));
  let binary = "";
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary);
}

function decodePaymentHeader(headerValue) {
  const trimmed = (headerValue || "").trim();
  if (!trimmed) return null;
  try {
    const normalized = trimmed.replace(/-/g, "+").replace(/_/g, "/");
    const padded = normalized + "=".repeat((4 - (normalized.length % 4)) % 4);
    const binary = atob(padded);
    const bytes = Uint8Array.from(binary, (c) => c.charCodeAt(0));
    return JSON.parse(new TextDecoder().decode(bytes));
  } catch (_) {
    return null;
  }
}

function paymentMatchesRequirements(accepted, req) {
  if (typeof accepted !== "object" || accepted === null) return false;
  return (
    accepted.scheme === req.scheme &&
    accepted.network === req.network &&
    String(accepted.amount) === String(req.amount) &&
    typeof accepted.asset === "string" &&
    accepted.asset.toLowerCase() === req.asset.toLowerCase() &&
    typeof accepted.payTo === "string" &&
    accepted.payTo.toLowerCase() === req.payTo.toLowerCase()
  );
}

async function facilitatorRequest(env, path, payload) {
  const baseUrl = (env.FACILITATOR_URL || "").trim().replace(/\/+$/, "");
  if (!baseUrl) {
    return { configured: false, ok: false, status: 402, error: "FACILITATOR_URL_NOT_CONFIGURED" };
  }
  const headers = {
    "Content-Type": "application/json",
    "Accept": "application/json"
  };
  if (env.FACILITATOR_API_KEY) {
    headers["Authorization"] = `Bearer ${env.FACILITATOR_API_KEY}`;
  }
  try {
    const res = await fetchWithTimeout(`${baseUrl}${path}`, {
      method: "POST",
      headers,
      body: JSON.stringify(payload)
    }, 10000);
    const data = await res.json().catch(() => null);
    return { configured: true, ok: res.ok, status: res.status, data };
  } catch (err) {
    return { configured: true, ok: false, status: 502, error: String(err) };
  }
}

async function processX402V2Payment(env, paymentHeader, resourceObj, paymentRequirement, extensions, runReport) {
  if (!(env.FACILITATOR_URL || "").trim()) {
    return {
      ok: false,
      status: 402,
      body: buildPaymentRequiredBody(
        resourceObj,
        paymentRequirement,
        extensions,
        "Payment verification facilitator is not configured yet (set FACILITATOR_URL)"
      )
    };
  }

  const paymentPayload = decodePaymentHeader(paymentHeader);
  if (!paymentPayload || typeof paymentPayload !== "object") {
    return {
      ok: false,
      status: 402,
      body: buildPaymentRequiredBody(resourceObj, paymentRequirement, extensions, "Invalid payment header encoding")
    };
  }

  if (paymentPayload.x402Version !== 2) {
    return {
      ok: false,
      status: 402,
      body: buildPaymentRequiredBody(
        resourceObj,
        paymentRequirement,
        extensions,
        "Unsupported x402Version; please send an x402 v2 PAYMENT-SIGNATURE header"
      )
    };
  }

  if (!paymentMatchesRequirements(paymentPayload.accepted, paymentRequirement)) {
    return {
      ok: false,
      status: 402,
      body: buildPaymentRequiredBody(
        resourceObj,
        paymentRequirement,
        extensions,
        "Signed payment terms do not match required scheme, network, amount, asset, or payTo"
      )
    };
  }

  const facilitatorPayload = {
    x402Version: 2,
    paymentPayload,
    paymentRequirements: paymentRequirement
  };

  // 1. Overenie podpisu pred zuctovanim
  const verifyRes = await facilitatorRequest(env, "/verify", facilitatorPayload);
  if (!verifyRes.ok || verifyRes.data?.isValid !== true) {
    return {
      ok: false,
      status: 402,
      body: {
        ...buildPaymentRequiredBody(resourceObj, paymentRequirement, extensions, "Payment verification failed"),
        reason: verifyRes.data?.invalidReason || verifyRes.data?.invalidMessage || verifyRes.error || "invalid_payment"
      }
    };
  }

  // 2. Ziskame data (zuctujeme az ked bezpecnostna kontrola naozaj prebehla)
  const report = await runReport();
  if (!report.security_checked) {
    return {
      ok: false,
      status: 503,
      body: {
        error: "Security verification data temporarily unavailable; payment was not settled."
      }
    };
  }

  // 3. Zuctovanie platby na Base mainnete cez facilitator
  const settleRes = await facilitatorRequest(env, "/settle", facilitatorPayload);
  if (
    !settleRes.ok ||
    settleRes.data?.success !== true ||
    typeof settleRes.data?.transaction !== "string" ||
    settleRes.data.transaction.trim().length === 0
  ) {
    return {
      ok: false,
      status: 402,
      body: {
        ...buildPaymentRequiredBody(resourceObj, paymentRequirement, extensions, "Payment settlement failed"),
        reason: settleRes.data?.errorReason || settleRes.data?.errorMessage || settleRes.error || "settlement_failed"
      }
    };
  }

  return {
    ok: true,
    report,
    paymentResponseHeader: toBase64(settleRes.data)
  };
}

function validateTokenParams(chainId, rawAddress) {
  if (!Object.prototype.hasOwnProperty.call(SUPPORTED_CHAINS, chainId)) {
    return "Nepodporovane chain ID (povolene: 8453 Base, 1 Ethereum, 56 BSC)";
  }
  if (typeof rawAddress !== "string") {
    return "Neplatna adresa tokenu (musi byt text zacinajuci na 0x a mat 42 znakov)";
  }
  const address = rawAddress.trim().toLowerCase();
  if (!/^0x[a-f0-9]{40}$/.test(address)) {
    return "Neplatna adresa tokenu (musi zacinat na 0x a mat 42 znakov)";
  }
  return null;
}

async function fetchWithTimeout(resource, options = {}, timeoutMs = 6000) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(resource, { ...options, signal: controller.signal });
  } finally {
    clearTimeout(timer);
  }
}

function getCachedReport(key) {
  const entry = MEMORY_CACHE.get(key);
  if (!entry) return null;
  if (Date.now() - entry.ts > CACHE_TTL_MS) {
    MEMORY_CACHE.delete(key);
    return null;
  }
  return entry.data;
}

function setCachedReport(key, data) {
  if (MEMORY_CACHE.size >= MAX_CACHE_ENTRIES) {
    const oldestKey = MEMORY_CACHE.keys().next().value;
    if (oldestKey) MEMORY_CACHE.delete(oldestKey);
  }
  MEMORY_CACHE.set(key, { ts: Date.now(), data });
}

async function analyzeToken(rawChainId, rawAddress) {
  const chainId = String(rawChainId ?? DEMO_CHAIN_ID).trim();
  const validationError = validateTokenParams(chainId, rawAddress);
  if (validationError) {
    return { error: validationError };
  }
  const address = rawAddress.trim().toLowerCase();

  const cacheKey = `${chainId}:${address}`;
  const cached = getCachedReport(cacheKey);
  if (cached) {
    return { ...cached, cache_hit: true };
  }

  const reqHeaders = {
    "Accept": "application/json",
    "User-Agent": `Mozilla/5.0 (compatible; TokenRiskNode/${VERSION})`
  };

  const sourcesChecked = [];

  const [hpRes, dexRes] = await Promise.allSettled([
    fetchWithTimeout(`https://api.honeypot.is/v2/IsHoneypot?address=${address}&chainID=${chainId}`, { headers: reqHeaders })
      .then(async (r) => ({ ok: r.ok, status: r.status, data: await r.json() })),
    fetchWithTimeout(`https://api.dexscreener.com/latest/dex/tokens/${address}`, { headers: reqHeaders })
      .then(async (r) => ({ ok: r.ok, status: r.status, data: await r.json() }))
  ]);

  let securitySource = null;
  let isHoneypot = null;
  let openSource = null;
  let isMintable = null;
  let buyTaxPercent = null;
  let sellTaxPercent = null;
  let tokenSymbolFromSec = null;
  let totalHolders = null;
  let providerRiskLabel = null;
  const flags = [];
  const riskReasons = [];

  if (hpRes.status === "fulfilled" && hpRes.value.ok) {
    sourcesChecked.push("honeypot.is");
    const hpData = hpRes.value.data;
    const hpBool = typeof hpData?.honeypotResult?.isHoneypot === "boolean" ? hpData.honeypotResult.isHoneypot : null;
    if (hpBool !== null) {
      securitySource = "honeypot.is";
      isHoneypot = hpBool;
      openSource = typeof hpData?.contractCode?.openSource === "boolean" ? hpData.contractCode.openSource : null;
      buyTaxPercent = typeof hpData?.simulationResult?.buyTax === "number" ? Math.round(hpData.simulationResult.buyTax) : null;
      sellTaxPercent = typeof hpData?.simulationResult?.sellTax === "number" ? Math.round(hpData.simulationResult.sellTax) : null;
      tokenSymbolFromSec = hpData?.token?.symbol || null;
      totalHolders = typeof hpData?.token?.totalHolders === "number" ? hpData.token.totalHolders : null;
      providerRiskLabel = typeof hpData?.summary?.risk === "string" ? hpData.summary.risk : null;
    } else if (hpData?.simulationSuccess === false) {
      flags.push("HONEYPOT_SIMULATION_FAILED");
    }
  }

  if (!securitySource) {
    try {
      const goRes = await fetchWithTimeout(
        `https://api.gopluslabs.io/api/v1/token_security/${chainId}?contract_addresses=${address}`,
        { headers: reqHeaders }
      );
      sourcesChecked.push("goplus");
      if (goRes.ok) {
        const goData = await goRes.json();
        if (String(goData?.code) === "1" && goData?.result) {
          const sec = goData.result[address] || goData.result[rawAddress.trim()] || Object.values(goData.result)[0] || null;
          if (sec) {
            securitySource = "goplus";
            isHoneypot = sec.is_honeypot === "1" ? true : sec.is_honeypot === "0" ? false : null;
            openSource = sec.is_open_source === "1" ? true : sec.is_open_source === "0" ? false : null;
            isMintable = sec.is_mintable === "1" ? true : sec.is_mintable === "0" ? false : null;
            buyTaxPercent = sec.buy_tax !== "" && sec.buy_tax != null ? Math.round(Number(sec.buy_tax) * 100) : null;
            sellTaxPercent = sec.sell_tax !== "" && sec.sell_tax != null ? Math.round(Number(sec.sell_tax) * 100) : null;
            tokenSymbolFromSec = sec.token_symbol || null;
          }
        } else if (Number(goData?.code) === 4029) {
          flags.push("GOPLUS_RATE_LIMITED");
        }
      }
    } catch (_) {
      flags.push("BACKUP_SOURCE_ERROR");
    }
  }

  if (dexRes.status === "fulfilled" && dexRes.value.ok) {
    sourcesChecked.push("dexscreener");
  }

  const expectedChain = SUPPORTED_CHAINS[chainId];
  const allPairs = dexRes.status === "fulfilled" && dexRes.value.ok ? (dexRes.value.data?.pairs || []) : [];
  const chainPairs = allPairs.filter((p) => String(p.chainId || "").toLowerCase() === expectedChain);
  const topPair = chainPairs.sort((a, b) => (b.liquidity?.usd || 0) - (a.liquidity?.usd || 0))[0] || null;

  if (!topPair) {
    flags.push("NO_DEX_PAIR_ON_CHAIN");
    riskReasons.push(`No active DEX liquidity pair found on ${expectedChain}.`);
  }

  const liquidityUsd = Number(topPair?.liquidity?.usd || 0);
  const volume24hUsd = Number(topPair?.volume?.h24 || 0);
  const fdvUsd = Number.isFinite(Number(topPair?.fdv)) && topPair?.fdv != null ? Math.round(Number(topPair.fdv)) : null;
  const marketCapUsd = Number.isFinite(Number(topPair?.marketCap)) && topPair?.marketCap != null ? Math.round(Number(topPair.marketCap)) : null;
  const buys24h = typeof topPair?.txns?.h24?.buys === "number" ? topPair.txns.h24.buys : null;
  const sells24h = typeof topPair?.txns?.h24?.sells === "number" ? topPair.txns.h24.sells : null;
  const rawCreatedAt = typeof topPair?.pairCreatedAt === "number" ? topPair.pairCreatedAt : null;
  const createdAtMs = rawCreatedAt && rawCreatedAt > 0
    ? (rawCreatedAt > 1e12 ? rawCreatedAt : rawCreatedAt * 1000)
    : null;
  const pairAgeHours = createdAtMs ? Math.max(0, Math.round((Date.now() - createdAtMs) / 3_600_000)) : null;
  const volToLiqRatio = liquidityUsd > 0 ? Number((volume24hUsd / liquidityUsd).toFixed(2)) : null;

  let partialScore = 0;
  const hasSecurityData = securitySource !== null;

  if (hasSecurityData) {
    if (isHoneypot === true) {
      partialScore += 70;
      flags.push("HONEYPOT_DETECTED");
      riskReasons.push("Simulation flagged token as a honeypot (cannot sell).");
    }
    if (openSource === false) {
      partialScore += 20;
      flags.push("NOT_OPEN_SOURCE");
      riskReasons.push("Contract source code is not verified/open source.");
    }
    if (isMintable === true) {
      partialScore += 15;
      flags.push("MINTABLE_SUPPLY");
      riskReasons.push("Token supply appears mintable.");
    }
    if (sellTaxPercent !== null && sellTaxPercent > 10) {
      partialScore += 25;
      flags.push("HIGH_SELL_TAX");
      riskReasons.push(`High sell tax detected (${sellTaxPercent}%).`);
    }
    if (buyTaxPercent !== null && buyTaxPercent > 10) {
      partialScore += 15;
      flags.push("HIGH_BUY_TAX");
      riskReasons.push(`High buy tax detected (${buyTaxPercent}%).`);
    }
  } else {
    flags.push("SECURITY_DATA_UNAVAILABLE");
    riskReasons.push("Security simulation data unavailable from both primary and backup sources.");
  }

  if (liquidityUsd < 10000) {
    partialScore += 25;
    flags.push("LOW_LIQUIDITY");
    riskReasons.push(`Low liquidity (${Math.round(liquidityUsd)} USD < 10,000 USD).`);
  }
  if (pairAgeHours !== null && pairAgeHours < 24) {
    partialScore += 15;
    flags.push("VERY_NEW_PAIR");
    riskReasons.push(`Liquidity pair is less than 24 hours old (${pairAgeHours}h).`);
  }
  if (totalHolders !== null && totalHolders < 100) {
    partialScore += 10;
    flags.push("LOW_HOLDER_COUNT");
    riskReasons.push(`Low holder count (${totalHolders}).`);
  }
  if (volToLiqRatio !== null && volToLiqRatio > 10) {
    partialScore += 10;
    flags.push("EXTREME_VOL_TO_LIQ_RATIO");
    riskReasons.push(`Unusually high 24h volume-to-liquidity ratio (${volToLiqRatio}x).`);
  }

  const riskScore = hasSecurityData ? Math.min(100, partialScore) : null;
  let verdict = "UNKNOWN_SECURITY";
  if (hasSecurityData) {
    verdict = riskScore >= 60 ? "HIGH_RISK" : riskScore >= 25 ? "MEDIUM_RISK" : "LOW_RISK";
  } else if (liquidityUsd < 10000) {
    verdict = "MEDIUM_RISK_PARTIAL";
  }

  const report = {
    address,
    chain_id: chainId,
    chain_name: expectedChain,
    symbol: topPair?.baseToken?.symbol || tokenSymbolFromSec || "UNKNOWN",
    price_usd: topPair?.priceUsd || null,
    liquidity_usd: Math.round(liquidityUsd),
    volume_24h_usd: Math.round(volume24hUsd),
    volume_to_liquidity_ratio: volToLiqRatio,
    fdv_usd: fdvUsd,
    market_cap_usd: marketCapUsd,
    txns_24h: (buys24h !== null || sells24h !== null) ? { buys: buys24h, sells: sells24h } : null,
    pair_age_hours: pairAgeHours,
    primary_dex: topPair?.dexId || null,
    pair_url: topPair?.url || null,
    total_holders: totalHolders,
    security_checked: hasSecurityData,
    security_source: securitySource,
    sources_checked: sourcesChecked,
    provider_risk_label: providerRiskLabel,
    is_honeypot: isHoneypot,
    is_open_source: openSource,
    is_mintable: isMintable,
    buy_tax_percent: buyTaxPercent,
    sell_tax_percent: sellTaxPercent,
    risk_score: riskScore,
    verdict,
    flags,
    risk_reasons: riskReasons,
    cache_hit: false,
    cache_ttl_seconds: Math.round(CACHE_TTL_MS / 1000),
    checked_at: new Date().toISOString()
  };

  if (hasSecurityData) {
    setCachedReport(cacheKey, report);
  }

  return report;
}