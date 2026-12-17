# Show of Hands

Dead-simple, ephemeral polling. Create a poll in seconds, throw the QR
code on the table, everyone votes from their phone browser, results update
live. **No accounts, for anyone, ever.** Polls self-destruct.

Live at <https://showhands.rexlorenzo.com>. Bugs and ideas go to
[GitHub issues](https://github.com/rlorenzo/showhands/issues).

"Jackbox for decisions."

<p align="center">
  <img src="docs/media/demo.webp" width="340"
       alt="Create a poll, share the QR or 4-letter code, watch votes land live, a winner emerges" />
</p>

<p align="center">
  <em>Create, share, vote, and a winner emerges, then it self-destructs.</em><br />
  <a href="docs/media/demo-social.mp4">Watch the captioned 20-second cut</a>
</p>

## What makes it different

- **Proximity gate (optional).** The creator can require voters to be within
  100 m to 5 km of where the poll was created. Voter coordinates are checked
  in memory on the server and **never stored or logged**, only pass/fail.
- **Radical ephemerality.** Polls expire (1h / 4h / 24h / 7d), stay readable
  for a 24h grace window, then are hard-deleted along with every vote.
- **Honest anonymity.** In anonymous mode the server refuses to persist a
  display name at all.
- **Write-ins.** The creator can let voters add their own options, and can
  remove one (for example an offensive write-in) without deleting the poll.

## Stack

- [SvelteKit](https://svelte.dev/docs/kit) (Svelte 5, TypeScript) as a single
  Node server (`@sveltejs/adapter-node`)
- SQLite via `better-sqlite3` — zero external services, and data is disposable by
  design
- Server-Sent Events for live results (automatic fallback to 3s polling)
- Client-side QR generation (`qrcode`)

## Develop

```bash
npm install
npm run dev
```

## Test

```bash
npm run test        # unit tests (haversine, IDs, sanitization, sweep, rate limits)
npm run test:e2e    # Playwright end-to-end (create / vote / geofence / close flows)
```

If your environment pre-installs a Chromium that doesn't match the Playwright
version, point the tests at it:

```bash
PLAYWRIGHT_CHROMIUM_PATH=/path/to/chromium npm run test:e2e
```

## Build & run

```bash
npm run build
node build/index.js
```

The public origin is fixed at build time (`paths.origin` in `vite.config.ts`).
It defaults to `https://showhands.rexlorenzo.com`, so set `ORIGIN` when you run
`npm run build` for your own domain.

Configuration (all optional):

| Env var            | Default                              | Purpose                            |
| ------------------ | ------------------------------------ | ---------------------------------- |
| `PORT`             | `3000`                               | HTTP port                          |
| `DATABASE_PATH`    | `./data/showhands.db`                | SQLite file location               |
| `SHOWHANDS_SECRET` | generated & persisted next to the DB | HMAC key for device/creator tokens (32+ chars when set) |
| `ADDRESS_HEADER`   | none                                 | `X-Forwarded-For` behind a reverse proxy (with `XFF_DEPTH=1`); required in production unless `SHOWHANDS_NO_PROXY=1` |

Deploys as one container (Fly.io, Railway, anything that runs Node). Mount a
volume at `./data` if you want polls to survive restarts. Losing them is
acceptable by design.

The production instance runs bare-metal on a shared DigitalOcean droplet
(systemd and Caddy, no Docker): see `deploy/`
for the service unit, Caddy site block, env template, and the `deploy.sh`
that CI runs over SSH on every push to `main`. `GET /healthz` exercises the
database and returns `{"status":"ok","commit":"<sha>"}`, so the deploy gate can
check which commit is live; point uptime monitors at it.

## Anti-abuse posture

- One vote per device via a signed random cookie. Incognito defeats it.
  That is accepted; we will not fingerprint browsers.
- Geolocation can be spoofed by a motivated user. This is a social tool, not
  a secure election system.
- Rate limits: 10 poll creations/IP/hour, 100 votes/IP/hour,
  20 votes/IP/poll/hour, and unknown-code lookups are throttled to prevent
  enumeration of the 4-character ID space. Missing and expired polls 404
  identically.

## API

| Route                    | Method | Purpose                                                                  |
| ------------------------ | ------ | ------------------------------------------------------------------------ |
| `/api/polls`             | POST   | Create poll (sets creator cookie)                                        |
| `/p/:id`                 | GET    | SSR poll page (vote or results)                                          |
| `/api/polls/:id/vote`    | POST   | Cast/replace vote (`{ optionIds, displayName?, lat?, lng?, accuracy? }`) |
| `/api/polls/:id/results` | GET    | JSON results snapshot                                                    |
| `/api/polls/:id/stream`  | GET    | SSE live results                                                         |
| `/api/polls/:id/close`   | POST   | Close early (creator only)                                               |
| `/api/polls/:id`         | PATCH  | Change geofence radius (creator only)                                    |
| `/api/polls/:id`         | DELETE | Delete immediately (creator only)                                        |
| `/api/polls/:id/options/:optionId` | DELETE | Remove one option, for example a write-in (creator only)       |

## Hand off a poll from another app

Link to the home page with a drafted poll in the URL fragment:

```text
https://showhands.rexlorenzo.com/#q=Best+speech%3F&o=Ana&o=Ben&results=after_close&expiry=1h&create=1
```

| Key       | Meaning                                                              |
| --------- | -------------------------------------------------------------------- |
| `q`       | Question (required)                                                  |
| `o`       | One option; repeat it 2 to 12 times                                  |
| `results` | `live` (default) or `after_close`                                    |
| `expiry`  | `1h`, `4h`, `24h` (default) or `7d`                                  |
| `create`  | `1` creates the poll at once; otherwise the form is only filled in   |

The person who opens the link is the poll's creator. The fragment never reaches
the server, so option text stays out of access logs. With more than 12 options
the form is filled with the first 12 and nothing is created; the same goes for
text longer than the form allows, duplicate options, or an unknown `results` or
`expiry` value (the form shows the default instead).

## License

MIT, see [LICENSE](LICENSE).
