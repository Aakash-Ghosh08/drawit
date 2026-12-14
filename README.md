# drawit

Daily doodle-copying game. Doodles: Google Quick, Draw! dataset (CC BY 4.0).

## Deploy
1. Push to GitHub → import in Vercel (Vite preset is auto-detected).
2. Vercel project → Storage → Create → Upstash for Redis → connect to project (env vars are injected automatically).
3. Redeploy.

Without Redis, the game still works; only percentiles are disabled.

## Local dev
npm i
npx vercel link && npx vercel env pull
npx vercel dev

## Tuning
- `src/score.js` `K`: scoring leniency.
- `api/_categories.js`: doodle categories (names must match Quick, Draw! categories).