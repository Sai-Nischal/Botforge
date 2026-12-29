# BotCraft

Deploy the React dashboard and API as one Cloudflare Pages project. Pages Functions handle Telegram webhooks, FAQ generation and lead management. Supabase provides authentication, Postgres and temporary state for each conversation.

**[Follow the deployment guide](DEPLOY.md)** for GitHub, Cloudflare settings, database upgrades and Telegram activation.

## Local development

Use Node.js 24 and npm for development and builds. Use a separate Supabase development project and Telegram test manager. Registering a webhook replaces that bot's existing endpoint.

1. Run `supabase/schema.sql` in the development project's SQL editor.
2. Copy `.env.example` to `.env.local` and `.dev.vars.example` to `.dev.vars`. Fill in the values described in the guide.
3. Run `npm ci` and `npm run dev`. Open the local URL printed by Wrangler. Rebuild after editing the frontend.
4. Use a publicly reachable HTTPS test deployment to receive Telegram updates.

## Checks

- `npm run lint` checks TypeScript.
- `npm test` runs the Pages handler against an isolated PostgreSQL engine (PGlite) with simulated network services. It needs no production keys.
- `npm run check:pages` bundles Pages Functions with Wrangler.
- `npm run build:pages` builds the browser assets using the public Supabase settings.
- `npm run check:services` checks configured provider access without changing Telegram webhooks. Missing keys and pending browser checks produce a nonzero exit code. Verify Google Maps on an allowed website domain.

## Code layout

- `src/` contains the browser app and shared FAQ matcher.
- `functions/api/[[path]].js` routes API requests to `edge/`.
- `server/` contains FAQ templates and the optional local credential checker.
- `supabase/schema.sql` contains the full database setup and upgrades.
- `public/_routes.json` limits function invocations to API requests.
