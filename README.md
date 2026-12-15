# ✦ The Wish Tree — a holographic, real-time Christmas installation

A full-screen **3D Christmas tree** in warm Christmas-Eve colours (fir green, cranberry red, candle gold) for a TV or projector, plus a **mobile control panel** where party guests send a selfie and a Christmas wish. Every wish flies up out of the hologram emitter, is spotlighted for five seconds, then collapses into its own glowing decoration — and anyone can tap that decoration later to read it again.

| Route | Who | What |
| --- | --- | --- |
| `/tree` | The big screen | Full-screen 3D tree: particle foliage, golden star, infinity light ribbon, animated decorations, live wish ornaments |
| `/control` | Guests' phones | Welcome → selfie → wish → send → "Your Christmas wish is now part of the tree!" |
| `/` | Anyone | Small chooser between the two |

## Run it at the party

Requires **Node.js 22.13+** (uses the built-in `node:sqlite`, no native modules).

```bash
npm install
npm run party        # build + start on http://0.0.0.0:3000
```

1. Connect the laptop to the **same Wi-Fi** the guests use, and plug it into the TV/projector.
2. Open **`http://localhost:3000/tree?qr=1`** on the big screen and press **F** for fullscreen.
3. Guests scan the QR code in the corner (it uses the laptop's LAN address, e.g. `http://192.168.1.20:3000/control`). The terminal also prints these URLs.

### Put the party online (free) — guests can join from anywhere

```bash
npm run party:online
```

This builds the app, opens a free [Cloudflare quick tunnel](https://developers.cloudflare.com/cloudflare-one/connections/connect-networks/do-more-with-tunnels/trycloudflare/) and starts the server, then prints a public link such as `https://some-random-words.trycloudflare.com`. The join QR on the tree screen shows that link, so guests can scan it on the party Wi-Fi **or on mobile data**. Because the link is `https://`, the live selfie camera works on every phone.

- Needs `cloudflared` once: `brew install cloudflared` (Windows: `winget install --id Cloudflare.cloudflared`). No Cloudflare account needed.
- The laptop is the server: wishes and photos stay in `data/` on it. Keep the terminal open; the Mac is kept awake while it runs. **Ctrl+C** ends the party.
- The link is new every time you start it, so start it once before guests arrive and leave it running. If the internet drops, it carries on for anyone on the local Wi-Fi.
- Through the tunnel, the wish rate limit still applies per guest (it reads Cloudflare's `CF-Connecting-IP`).

#### Use your own domain (fixed link, still free)

With your own domain the link never changes, so the QR can be printed on posters or table cards in advance. The domain is set in [`party.config.json`](party.config.json) (`msidigitalchristmas.site`, tunnel name `wish-tree`). Once per laptop:

1. Add the domain to a free [Cloudflare](https://dash.cloudflare.com) account and, at the registrar where you bought it, switch its nameservers to the two Cloudflare gives you. Wait until Cloudflare shows the domain as **Active**.
2. Log this laptop in to Cloudflare. A browser opens; pick the domain:
   ```bash
   cloudflared tunnel login
   ```
3. Run `npm run party:online`. The first time it creates the `wish-tree` tunnel and the DNS record for the domain by itself. From then on guests always use `https://msidigitalchristmas.site/control`.

Until that's done, `npm run party:online` explains what's missing and uses a temporary `trycloudflare.com` link instead, so the party still works. `npm run party:online -- --quick` always uses a temporary link. The tunnel's key file lives in `~/.cloudflared/` on this laptop; to run the party from another computer, repeat step 2 there and copy that file over (or delete the tunnel in the Cloudflare dashboard and let the script create a new one).

Big-screen controls: **F** / double-click → fullscreen · **Q** → show/hide join QR · **S** → wishes slideshow · drag → rotate · click a decoration → open its wish · **Esc** → close. The cursor and hints hide themselves when idle.

**Selfie camera:** on `localhost` or `https://` the control page shows a live camera preview with Capture / Flip. Guests on plain `http://` over the LAN get their phone's own camera app instead (browsers only allow the live preview on secure pages); both end in the same selfie. Selfies are resized to 1080 px and saved as WebP on every phone (iPhones use a small built-in WebAssembly encoder), about half the size of a JPEG at the same quality.

**Slideshow mode** (press **S**, click the corner button, or open `/tree?slideshow=1`): when no new wish is arriving, the tree replays saved wishes one by one. A string of old-fashioned Christmas lights droops across the top-right; a golden comet leaps from the guest's decoration (which gets a gold halo) up to the lights, shedding stardust and leaving a thread of flowing gold dots, and the wish arrives as a greeting card hung on a red velvet ribbon. Its crimson velvet cover swings open to the wish inside — selfie in a holly wreath, name, the wish word by word — with a candy-cane bar counting down 5 seconds; then the card closes and the comet carries it back into the decoration. The tree keeps turning throughout, keeps its full size and moves slightly left to balance the card, the next guests hang on the same string as little polaroids, and the join QR stays small in the bottom-right corner. New wishes from guests always go first, and clicking a decoration pauses the show until its card is closed.

**Guest panel extras** (`/control`):

- **3-second self-timer** — tap the ⏱ chip on the live camera, then *Capture in 3s*; a big 3-2-1 counts down (with a buzz on phones that support it).
- **Pick your decoration** — Bauble, Gift, Star, Snowflake, Bell or Aurora, or *Surprise me* to let the tree choose (the default, which keeps the tree balanced).
- **Quick emoji** — one tap inserts 🎄 ✨ ❤️ 🎁 … at the cursor.
- **Draft safety** — the wish text is kept in the tab's session storage, so an accidental reload doesn't lose it. It's cleared once the wish is sent.
- **Make my decoration sparkle** — after the wish lands, the guest can make their own decoration flash on the big screen with a burst of sparks and a "✨ *Name* says hi!" tag (once every 8 seconds, and only from the phone that sent the wish).
- **Save my wish card** — a 1080×1350 keepsake image (selfie medallion, wish, name, decoration) made on the phone; opens the share sheet where supported, otherwise downloads.

Wishes are stored in `data/wishes.db` and selfies in `data/uploads/` — the tree reloads them on restart. Delete the `data/` folder to start a fresh party.

### Admin page

Open **`http://localhost:3000/admin`** to moderate during the party: search wishes, edit the text, name or decoration, or delete a wish. Every change shows up on the tree immediately.

The page asks for the admin key. Set it with `ADMIN_KEY`, or leave it unset and the server generates one on first start, saves it in `data/admin.key` and prints it in the terminal next to the admin URL. `/admin?key=…` unlocks in one step (the key is then removed from the address bar). Keep the key to yourself — anyone with it can change wishes.

### Configuration (environment variables)

| Variable | Default | Purpose |
| --- | --- | --- |
| `PORT` | `3000` | Production HTTP port |
| `DATA_DIR` | `./data` | Database + uploads location |
| `PARTY_DOMAIN`, `PARTY_TUNNEL` | from `party.config.json` | Override the custom domain / tunnel name used by `npm run party:online` |
| `PUBLIC_URL` | _(none)_ | Public https address shown in the join QR (set automatically by `npm run party:online`) |
| `ADMIN_KEY` | _(generated)_ | Key for the `/admin` page and the `PATCH`/`DELETE /api/wishes/:id` endpoints (`x-admin-key` header). If unset, a random key is saved to `data/admin.key` |
| `RATE_LIMIT_PER_MINUTE` | `8` | Max new wishes per guest IP per minute |

Append `?quality=high|medium|low` to `/tree` to force a rendering tier (it otherwise detects the device and adapts automatically if frames drop).

## Develop

```bash
npm run dev          # Vite on :5173 (with --host for phones) + API on :3001
npm run typecheck
npm run build
```

Phones on the same network can open `http://<your-LAN-IP>:5173/control` during development.

## Architecture

```
shared/            Wish types, socket event contracts, limits — used by both sides
server/            Express 5 + Socket.IO + node:sqlite
  db.ts            schema, atomic slot + balanced decoration assignment, idempotency
  routes.ts        GET/POST /api/wishes, GET /api/config, POST /api/wishes/:id/sparkle
                   (owner's clientId, 8 s cooldown), PATCH/DELETE (admin)
  admin.ts         admin key (env or generated), constant-time check
  uploads.ts       multer (memory) → magic-byte check → content-addressed files
  realtime.ts      wish:created/updated/removed/sparkle, display presence, per-wish "landed" acks
src/
  features/tree/
    scene/         Canvas, camera rig, lighting, bloom, quality tiers
                   HoloTree (particle foliage shader), SpiralTrail (infinity ribbon),
                   TreeStar, HoloBase, Snowfall, TwinkleLights, treeShape (silhouette + slots)
    decorations/   shared geometries/materials + Decoration models with idle animations
    wishes/        WishOrnament (flight, medallion, interaction), SceneDirector (camera
                   choreography + view offset), registry (3D ↔ HTML bridge)
    ui/            WishCard, WishSpotlight (5 s moment), WishDetail (click to view), TreeHud,
                   Slideshow + slideshow/ (FairyLights, SlideGreeting card, string geometry),
                   HollyWreath, SparkleBursts (guest "says hi" bursts)
  features/control/  mobile flow: steps, composer state machine, landed listener
  features/admin/    /admin: key gate, live wish list, edit + delete
  lib/             image processing, API client with retries, socket, uuid, wishCard (keepsake PNG)
  store/           zustand wish store (spotlight queue, selection, connection)
```

**How a wish travels**

1. The phone validates, orients, resizes (1080 px) and compresses the selfie (WebP → JPEG fallback) and makes a 256 px face-biased thumbnail.
2. `POST /api/wishes` with a client-generated idempotency key; retries with backoff reuse the key, so flaky Wi-Fi can't create duplicates.
3. The server verifies image bytes, sanitises text, and in one transaction assigns a **unique slot** and the guest's chosen decoration, or the **least-used decoration kind** for *Surprise me* (balanced tree), with a server timestamp and UUID.
4. `wish:created` is broadcast; every tree display queues it for its spotlight. After a reconnect, displays fetch `?since=<lastSeq>` so nothing is missed.
5. The ornament spirals up from the emitter to its slot, the card collapses into it, and the display emits `wish:landed` → the guest's phone shows "Glowing on the tree right now".

**Placement.** Slots are generated once, deterministically, by farthest-point sampling over the tree's layered surface. Every prefix of the ordered list is evenly spread, so the tree looks balanced with 5 wishes or 300, and slot *N* is the same spot on every screen.

## Git workflow

`main` holds releases, `develop` integrates features, and each phase was built on its own branch and merged with `--no-ff`:

`feature/project-setup` → `feature/hologram-tree` → `feature/tree-animations` → `feature/control-panel` → `feature/realtime-backend` → `feature/interactive-wishes` → `chore/polish-and-docs`
