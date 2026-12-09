# ROVER MARKET

ROVER MARKET is a Ukrainian-language product discovery storefront. The repository is intentionally separate from the ROVER AI System Integrator.

## Stack

- Static storefront: HTML, CSS, browser JavaScript
- Hosting and server functions: Netlify
- Product catalog: Supabase Postgres Data API
- Optional assistant endpoint: OpenAI Responses API, called only from a Netlify Function

## Current state

- Responsive storefront based on the original `rover_market.html` prototype.
- Search, category filtering, and a browser-local saved-products list.
- `/.netlify/functions/health` reports integration configuration status.
- `/.netlify/functions/products` reads active products from Supabase.
- `/.netlify/functions/rover-ai` is a server-side assistant endpoint; it returns a setup error until server environment variables are configured.
- Demo products remain available when the catalog API is not configured.

No checkout, payment processing, order placement, supplier sync, or live affiliate program is implemented. Demo product prices are illustrative and must not be presented as verified offers.

## Local development

The storefront can be opened as static files, but Netlify Functions require the Netlify CLI:

```bash
npx netlify dev
```

No package dependencies are required by the current frontend or functions.

## Netlify setup

Connect this repository to a new Netlify site and use the repository root as the base directory. The included `netlify.toml` sets the publish directory to `.` and functions directory to `netlify/functions`.

Set these environment variables in the Netlify site settings (never commit real values):

| Variable | Purpose |
| --- | --- |
| `SUPABASE_URL` | URL of the dedicated ROVER MARKET Supabase project |
| `SUPABASE_ANON_KEY` | Publishable/anon key used server-side for read-only catalog access |
| `OPENAI_API_KEY` | Optional secret for the ROVER AI endpoint |
| `OPENAI_MODEL` | Explicit model ID enabled for the API account |

After changing environment variables, redeploy the site.

## Supabase setup

1. Create or select a **dedicated Supabase project for ROVER MARKET**. Do not reuse an unrelated project.
2. Open the SQL Editor for that project and review/run [`supabase/schema.sql`](supabase/schema.sql).
3. Add catalog rows through a trusted administrative workflow. Set `is_active = true` only when a product is ready for public display.
4. Confirm the Data API is enabled for the `public` schema and that the `products` table is exposed. The SQL grants only public read access; RLS limits reads to active products.
5. Add the project's URL and anon/publishable key to Netlify environment variables.

Never put a Supabase service-role or secret key in frontend code, `.env.example`, or Git. The repository does not contain real credentials.

## ROVER AI setup

The assistant function calls the official OpenAI `POST /v1/responses` endpoint. Set `OPENAI_API_KEY` and an explicit `OPENAI_MODEL` supported by the account. No model ID is assumed by this project. The endpoint validates request size and does not expose the key to the browser.

## API checks

- `GET /.netlify/functions/health`
- `GET /.netlify/functions/products`
- `POST /.netlify/functions/rover-ai` with JSON body: `{"message":"Допоможи обрати навушники" }`

A `503` from products or ROVER AI before configuration is expected.

## Deployment status

Creating this repository does not deploy it. Connect it to a new Netlify site before expecting a public URL.
