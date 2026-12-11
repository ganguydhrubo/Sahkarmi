# Sahkarmi relay Worker (relay.sahkarmi.site)

Sahkarmi 0.41 and later send all their notes to `https://relay.sahkarmi.site/`. This Worker queues
the usage batches and hands them to the Apps Script relay as one bundle every 10 minutes. Everything
else passes straight through. See the comment at the top of `worker.js`.

## Tests

    node --test deploy/cloudflare-relay/worker.test.mjs
    node --test deploy/apps-script/download-notify/usage-relay.test.mjs

## Set-up (Cloudflare dashboard, the account that holds sahkarmi.site)

1. Storage & Databases → D1 → Create → name `sahkarmi-relay-queue`. The tables are made on first use.
2. Workers & Pages → Create → Worker → name `sahkarmi-relay` → Deploy.
3. Edit code → paste `worker.js` over the sample → Deploy.
4. Worker → Settings → Bindings → Add → D1 database → variable name `DB` → `sahkarmi-relay-queue`.
5. Worker → Settings → Trigger events → Add → Cron → `*/10 * * * *`.
6. Worker → Settings → Domains & Routes → Add → Custom domain → `relay.sahkarmi.site`.
7. Open `https://relay.sahkarmi.site/ping`. It must answer `sahkarmi-relay-1`.

## Order of going live

- The Worker can be live before `Code.gs` knows `usage_bundle`. Until then, each bundle is refused
  and stays in the queue, so nothing is lost. Only 0.41 sends here.
- Redeploy `Code.gs` (Deploy → Manage deployments → edit the active one → New version, never "New
  deployment") with the 0.41 release. The queue then empties on the next 10-minute run.

## Room

On the free plan the limits are 100,000 requests and 100,000 rows written a day. Each app batch costs one request and
two rows, and 0.41 sends about 10–15 batches a day per copy. That is about 4,000 copies a day. Past
that, Workers Paid ($5 a month) is needed.
