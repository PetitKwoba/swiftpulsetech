# OdungaMarket

OdungaMarket is a B2B marketplace web app. It is a single-page app built with Vite, React, and TypeScript, backed by Supabase (Postgres, auth, storage, and edge functions). Payments and payouts run through Paystack, and demand forecasts use Google Gemini.

## Prerequisites

- Node.js 20 or newer, with npm
- A Supabase project (cloud or local via the Supabase CLI)

## Run locally

```sh
# 1. Clone the repository
git clone <YOUR_GIT_URL>
cd odunga-Market

# 2. Install dependencies
npm install

# 3. Configure environment variables
cp .env.example .env
# then edit .env and fill in your Supabase URL and publishable (anon) key

# 4. Start the dev server
npm run dev
```

The app runs at `http://localhost:8080` (set in `vite.config.ts`).

## Environment variables

### Frontend (`.env`)

| Variable | Purpose |
| --- | --- |
| `VITE_SUPABASE_URL` | Your Supabase project URL |
| `VITE_SUPABASE_PUBLISHABLE_KEY` | Supabase anon/publishable key (safe for the browser) |
| `VITE_SUPABASE_PROJECT_ID` | Supabase project reference ID |

See [.env.example](./.env.example) for placeholder values. Never put service-role keys or other server secrets in `.env`.

### Edge function secrets (Supabase)

These are read by the functions in `supabase/functions/` and must be set in Supabase, not in the frontend:

| Secret | Used by |
| --- | --- |
| `PAYSTACK_SECRET_KEY` | Paystack payment, transfer, payout, and webhook functions |
| `GEMINI_API_KEY` | `ai-demand-forecast` (Google Gemini API key) |

`SUPABASE_URL`, `SUPABASE_ANON_KEY`, and `SUPABASE_SERVICE_ROLE_KEY` are provided automatically to deployed functions.

Set secrets with the Supabase CLI:

```sh
supabase secrets set PAYSTACK_SECRET_KEY=your-paystack-secret-key
supabase secrets set GEMINI_API_KEY=your-gemini-api-key
```

## Supabase setup

1. Link your project (or start a local stack):

   ```sh
   supabase link --project-ref <your-project-ref>
   # or, for a local stack:
   supabase start
   ```

2. Apply the database migrations in `supabase/migrations/`:

   ```sh
   supabase db push
   ```

3. Deploy the edge functions in `supabase/functions/`:

   ```sh
   supabase functions deploy
   ```

   Function JWT settings are in `supabase/config.toml`. Some functions (for example the Paystack webhooks) are set to `verify_jwt = false` because external services call them.

## Scripts

| Command | Description |
| --- | --- |
| `npm run dev` | Start the Vite dev server with hot reload |
| `npm run build` | Type-check and build the production bundle into `dist/` |
| `npm run build:dev` | Build in development mode |
| `npm run preview` | Serve the production build locally |
| `npm test` | Run the Vitest test suite once |
| `npm run test:watch` | Run tests in watch mode |
| `npm run lint` | Run ESLint |

## Deployment

The frontend deploys to Netlify. `netlify.toml` sets:

- build command `npm run build`
- publish directory `dist`
- Node 20
- a SPA redirect so all routes serve `index.html`

Connect the repository in Netlify and add the three `VITE_SUPABASE_*` variables in the Netlify site settings.

## Project structure

```
src/                         React app (pages, components, hooks, lib, integrations)
src/integrations/supabase/   Supabase client and generated types
supabase/migrations/         SQL migrations
supabase/functions/          Deno edge functions (payments, payouts, AI forecasts, notifications)
public/                      Static assets
```

## Technologies

- Vite and React 18 with TypeScript
- React Router and TanStack React Query
- Tailwind CSS and shadcn/ui (Radix UI primitives)
- Supabase (Postgres, auth, storage, edge functions)
- Paystack for payments and payouts
- Google Gemini for demand forecasting
- vite-plugin-pwa for an installable app shell
- Vitest and ESLint for testing and linting

