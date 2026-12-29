# Deploy BotForge to Cloudflare Pages

Use one Pages project for the website and API, plus Supabase for authentication and database storage. No separate Node server, API proxy, scheduled polling job or Docker service is required.

## 1. Prepare Supabase

Back up any existing database. In Supabase SQL Editor run the entire included `supabase/schema.sql` once, even when upgrading an older BotForge installation. The final query should show seven tables with row security enabled. The script adds temporary state and service-only functions, and revokes direct browser writes to the application tables. Keep the Data API enabled for the public schema.

Existing records stay in Supabase. If you previously stored data in local files, migrate it separately before retiring the old service. Records without a Supabase user ID require an administrator to verify ownership and assign the correct account before they appear in the dashboard.

In Authentication → URL Configuration, set Site URL to your final HTTPS origin and allow redirect URLs for that origin, including its login destinations (for example `https://your-project.pages.dev/**`). Enable the login methods you use. For Google login, add Supabase's provider callback URL in Google Cloud and configure the Google provider in Supabase.

## 2. Connect GitHub

Extract the archive. Push the contents of BotForge to your repository, including dotfiles, `functions/`, `edge/`, `package-lock.json` and `wrangler.toml`. Keep actual credentials out of Git. Change the name in wrangler.toml to match the Pages project name if different from botforge.

In Cloudflare Workers & Pages, create a **Pages** project using Git integration. Choose your repository and production branch. Use these settings.

| Setting | Value |
| --- | --- |
| Root | Folder containing package.json and functions (leave blank for repository root) |
| Framework preset | None |
| Build command | `npm run build:pages` |
| Output directory | `dist` |
| Node version for building | 24, set by .node-version |

Cloudflare discovers the root functions directory during Git builds. Uploading only dist by dashboard drag and drop would omit the API.

## 3. Configure Production variables and secrets

Enter the public variables before the first build. Set the runtime bindings under Pages project settings → Variables and Secrets. Redeploy after changing settings. Use separate test credentials for Preview or leave production credentials out of Preview entirely.

| Public build variable | Value |
| --- | --- |
| VITE_SUPABASE_URL | Project URL such as https://abc.supabase.co |
| VITE_SUPABASE_ANON_KEY | Supabase publishable key or legacy anon key |
| VITE_GOOGLE_MAPS_API_KEY | Optional browser key restricted to your website origins and Maps JavaScript API and Places API (New). Enable billing and both APIs for autofill. |
| VITE_TELEGRAM_MANAGER_BOT_USERNAME | Optional manager username without @ |

| Pages Functions binding | Value |
| --- | --- |
| SUPABASE_URL | Same Supabase project URL |
| SUPABASE_SERVICE_ROLE_KEY | **Secret**. Supabase server secret key or legacy service_role key |
| APP_URL | Final public HTTPS origin, for example https://your-project.pages.dev with no path |
| TELEGRAM_MANAGER_BOT_TOKEN | **Secret**. Manager token from BotFather with bot management enabled |
| GEMINI_API_KEY | **Secret**. Optional for AI generation. FAQ drafts fall back to templates without it. |
| GEMINI_MODEL | Optional model available to your account. Defaults to gemini-3.1-flash-lite. |

Everything prefixed VITE_ is visible in the browser. Never use that prefix for server secrets. Remove obsolete API_ORIGIN and API_PROXY_SECRET settings. Leave both Telegram webhook routes publicly reachable over HTTPS. BotForge verifies Telegram's secret header.

## 4. Activate the deployment

1. Open `/api/health` on your deployed domain. Expect runtime `cloudflare-pages`. Open `/api/supabase/health` and confirm `ok` is true.
2. Sign in and save a profile. Reload to confirm it persists. Search for a place and confirm address autofill. Generate FAQs and check the response source in the browser network panel. A source of `ai` confirms Gemini generation. A source of `fallback` indicates templates.
3. Stop any previous Telegram server before switching webhooks. Only one endpoint can receive updates for each bot.
4. For existing connected bots, use **Verify Webhook** on each bot in the dashboard. This registers the manager and bot on the new domain. Repeat after changing APP_URL or rotating the manager token.
5. For new bots, onboarding step 3 registers the manager webhook automatically. Create the bot through the Telegram link. Select **Verify Telegram Confirmation**, open the private verification link and tap **Start** with the same Telegram account that created the bot. Keep verification links private. Links expire after ten minutes. Complete verification within 24 hours of Telegram's creation update.
6. Send /start and a question to the bot. Confirm the reply and dashboard statistics. For callbacks, enable Leads, pair alerts and test /callback in a private mobile chat. Check both cancellation and consenting contact sharing. Delete the test lead.

Review provider quotas and set request limits for paid generation before opening registration broadly. Keep the old deployment stopped until you finish testing the new webhooks. If rolling back, restore webhook registration on the old service.
