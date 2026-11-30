# UNO Online (Vercel)

## Deploy
1. Push this folder to a GitHub repo and import it in Vercel (Framework preset: Other).
2. In the Vercel project: Storage / Marketplace -> add **Upstash Redis** (free plan) and connect it to the project.
   This sets `KV_REST_API_URL` / `KV_REST_API_TOKEN` (or `UPSTASH_REDIS_REST_*`) automatically.
3. Redeploy. Open your `.vercel.app` URL, create a table, send the link to friends.

Or with the CLI: `npm i -g vercel && vercel` , add Upstash from the dashboard, then `vercel --prod`.

## Notes
- Vercel can't keep WebSocket connections, so clients poll `/api/game` every 0.8s. Game state lives in Redis (rooms expire after 6h).
- Local test without Redis: `vercel dev` (uses in-memory storage).
- Players (not the host) can **Leave** at any time and the game continues; the host has **End game**, which deletes the table for everyone.
