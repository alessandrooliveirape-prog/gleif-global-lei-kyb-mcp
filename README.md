# GLEIF Global Legal Entity & Corporate Hierarchy (KYB — MCP Ready)

Extract verified **Global Legal Entity Identifier (LEI)** records directly from the official **GLEIF REST API v1** — including 20-character LEI code, official legal name, entity status, LEI registration status, jurisdiction, country, city, headquarters address, validation authority, and renewal dates.

Fast, keyless, zero-proxy, and **MCP-ready** for FinTech KYB/KYC onboarding, B2B vendor verification, compliance workflows, and AI agents.

## Why use this Actor?

- **Official Global LEI System**: Queries `api.gleif.org` directly across 2.5M+ globally verified corporate entities with zero proxy cost.
- **KYB Compliance Filters**: Filter by `searchQuery` (company name or LEI), ISO `country` code (`US`, `GB`, `DE`, `SG`, `BR`), `entityStatus`, and `registrationStatus`.
- **MCP & Automation Ready**: Connect directly to Claude, ChatGPT (`https://mcp.apify.com`), n8n, Make, Zapier, or Clay.

## Input Parameters

| Field | Type | Default | Description |
| --- | --- | --- | --- |
| `searchQuery` | string | `""` | Optional full-text search by entity name or LEI |
| `country` | string | `"US"` | Optional 2-letter ISO country code (`US`, `GB`, `DE`, `SG`, `BR`) |
| `entityStatus` | string | `ACTIVE` | `ACTIVE`, `INACTIVE`, or `ALL` |
| `registrationStatus` | string | `ALL` | `ALL`, `ISSUED`, `LAPSED`, or `RETIRED` |
| `maxItems` | integer | `50` | Maximum LEI records to return (`1` to `5000`) |

## Sample Output

```json
{
  "lei": "984500BF04FACFDEO865",
  "legalName": "Big Big Stamford LLC",
  "entityStatus": "ACTIVE",
  "registrationStatus": "ISSUED",
  "jurisdiction": "US-CT",
  "country": "US",
  "city": "Pound Ridge",
  "lastUpdateDate": "2026-12-17",
  "gleifUrl": "https://search.gleif.org/#/record/984500BF04FACFDEO865",
  "scrapedAt": "2026-12-17T08:30:00.000Z"
}
```

## Pricing & Data Source

Uses **Pay-Per-Event (PPE)** billing so you only pay for the exact LEI records delivered (`apify-default-dataset-item`). Data is retrieved live from the public **GLEIF LEI REST API v1**. This Actor is an independent tool and is not affiliated with GLEIF.
