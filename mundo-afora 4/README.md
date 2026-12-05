# Mundo Afora 🌎

A geography party game for kids and families. It plays like Jackbox: the game runs on a TV and everyone plays on their own phone. Each player picks English, Português or Español, and the TV can use any of the three.

**Prototype status:** fully playable. It has a World pack and a Brasil pack, 6 categories, 2 bonus rounds, the Final Flight, audience mode, synthesized music and sound, and 3 difficulty levels.

---

## Run it

You need Node.js 20 or newer.

```bash
npm install
npm run dev          # builds everything, then starts the server on port 3000
```

- **TV:** open `http://localhost:3000/tv` on the laptop connected to the TV, then click **Criar jogo / Create game**. That first click also turns on the sound.
- **Phones:** open the address shown on the TV and type the 4-letter code, or scan the QR code.

> ⚠️ Running on your laptop is fine for a quick test, but it's exactly the setup that broke before. Phones must be on the same Wi-Fi, guest networks often block them, and your firewall must allow port 3000. For real game nights, deploy it (below).

### Deploy to Render (no terminal needed)

1. Create a free account at [github.com](https://github.com), make a new **empty** repository called `mundo-afora`, and use **"uploading an existing file"** to drag in everything from this folder (not the zip itself, and not `node_modules`).
2. Create a free account at [render.com](https://render.com) and sign in with GitHub.
3. In Render, click **New → Blueprint**, pick the `mundo-afora` repository, and click **Apply**. Render reads `render.yaml` and builds everything (about 3–5 minutes).
4. Your game is at `https://mundo-afora-XXXX.onrender.com`. The TV goes to `/tv`, and phones scan the QR code.

The free plan goes to sleep after 15 minutes with nobody playing, and the next visitor waits about a minute while it wakes up. Before you share the link publicly, switch the service to the **Starter** plan (always on).

### Deploy to Fly.io (needs a terminal)

```bash
# install flyctl: https://fly.io/docs/flyctl/install/
fly auth signup                      # or: fly auth login
# edit fly.toml: set a unique `app` name
fly launch --no-deploy --copy-config
fly deploy --ha=false                # ONE machine: rooms live in memory
```

Your game is then at `https://<app-name>.fly.dev`. The TV goes to `/tv`, and phones open the main address or `https://<app-name>.fly.dev/ABCD` with the room code.
`fly.toml` uses Los Angeles (`lax`) for testing. Switch `primary_region` to `gru` (São Paulo) for the Brazil launch.

### TV shortcuts

Move the mouse to show the controls. Keys: **Space** pause/resume · **→** skip · **M** mute · **F** full screen. In the lobby, hover over a player to remove them.

---

## How the game works

| | |
|---|---|
| **Flow** | Lobby → spin the globe → question → reveal + fun fact → passports → … → podium |
| **Categories** | World: 🚩 Flags · 🏛️ Capitals · 📍 Pin It · 🗺️ Shapes · 📊 Bigger or Smaller · 🌮 Culture. Brasil: Capitals · Pin It · Shapes · 🧭 Regions · Bigger or Smaller · Culture |
| **Stamps** | Everyone who answers correctly gets that category's stamp. Categories rotate, so each one keeps coming up. |
| **Winning** | Collect all 6 stamps to unlock the ✈️ **Final Flight**: one pin question, and hitting the target wins. Otherwise, when the rounds run out, most stamps wins, with points as the tiebreaker. |
| **Levels** (per player) | **Mirim** gets 3 choices, a zoomed-in map and generous scoring. **Explorador** gets 4 choices. **Mestre** types answers with autocomplete and gets the whole world map. |
| **Bonus rounds** (every 4th round) | 🔥 **Hot & Cold**: pin a landmark, for double points. 🦘 **Border Hop**: travel country to country through borders, where fewer hops means more points. |
| **Turbulence** 💨 | Now and then, a playful handicap hits the points leader: wobbly or blurry answer buttons, or a map without borders. |
| **Audience** | Players beyond 8, or anyone who picks "audience", answer along (the crowd's average pin shows on the TV) and vote on the next category. |
| **Length** | Short (15 rounds, about 10 min) · Normal (24, about 15 min) · Long (32, about 20 min) |

### Playing without a TV

On the phone page, tap **Jogar sem TV / Play without a TV**. That phone creates the room and can start right away, alone. Friends can join from their own phones with the room code (there's a Share button), wherever they are.

- **Each phone shows everything the TV normally would:** the question visuals, a map at the reveal with everyone's pins, the scoreboard and the podium.
- **Players tap Continue to move on**, so a solo game goes at your own pace. If someone doesn't tap, the timer moves the game along anyway.
- **Sound effects play on the phone** (there's a mute button). In TV games, phones stay silent.
- **The game pauses by itself when every phone has disconnected** (screen locked, app closed) and picks up again when someone comes back. The VIP can also pause from the ⚙️ menu.
- **The VIP picks the pack and length** in the lobby.

Disputed places (Taiwan, Kosovo, Western Sahara, Palestine, Israel) are left out of the questions, and countries with contested borders never appear as "guess the shape".

---

## Why phones no longer get stuck

The old version froze because a phone silently lost its connection (screen lock, Wi-Fi power saving, a laptop Wi-Fi blip) and kept showing a dead question. This version fixes that in several layers:

1. **Cloud server on HTTPS (port 443)**, so there's no local Wi-Fi, no firewall and no "same network" requirement. Phones can join on cellular data.
2. **Socket.IO starts with plain HTTP and upgrades to WebSocket**, so networks that block WebSockets still work.
3. **The server is the only source of truth.** Every screen is drawn from the latest full state. After any drop, the phone gets the current screen again, even if it missed 3 questions.
4. **Every tap waits for a confirmation.** With no confirmation in 2.5 s, the phone shows "Reconnecting…" and retries with the same ID, so an answer is never counted twice and never lost.
5. **Fast dead-connection detection.** Server pings come every 6 s, a client watchdog runs, and the phone resyncs when the screen wakes, the browser regains focus, or the network comes back.
6. **Rejoin by token.** Reloading the page or closing the tab puts you back in your seat with your score.
7. **Old phones get compatible code.** iOS 10+ / Android 5+ get a separate build with polyfills, and `npm run build` fails if modern syntax sneaks into it. If the code can't start at all, the page shows a reload button and the browser name instead of a blank screen.
8. **Light pin map.** Pre-projected SVG (about 65 KB gzipped) with no map tiles or map library. Touch pinch/pan is written by hand (works on iOS 12, which lacks Pointer Events), plus +/− buttons and a magnifier while you drag the pin.
9. **The same pictures on every phone.** Emoji are images (Twemoji), so a 2017 Android shows the same 🦜 as a new iPhone.
10. **Keeps the screen awake** during a game where the browser supports it. Shows a banner telling people to switch from Instagram, WhatsApp and similar in-app browsers.

Tested in a browser: a phone offline for 28 s mid-question came back on the right screen within 1 s. A frozen tab (like iOS suspending Safari) recovered too, and so did a full page reload.

---

## Project layout

```
server/
  index.js      HTTP + Socket.IO, rooms, reconnect, QR codes
  game.js       game state machine (rounds, stamps, bonus, final, audience, pause)
  packs.js      question generators, scoring, localized views
  i18n.js       server text in en / pt-BR / es, incl. Portuguese articles ("do Brasil", "na Bahia")
  content.js    hand-written culture questions + landmarks (3 languages)
client/
  phone/        phone controller
  tv/           TV screen, globe, synthesized audio
  shared/       connection manager, maps, UI strings
scripts/
  build-data.mjs   builds maps, flags, emoji, fonts from open data
  source-data.mjs  difficulty tiers, populations, Brazil state data  ← edit here
  bots.mjs         simulated phones play full games
  check-compat.mjs fails the build if bundles would break older phones
```

**Editing content:** add culture questions or landmarks in `server/content.js`, adjust tiers, populations and Brazil data in `scripts/source-data.mjs`, then run `npm run build`.

**Testing:**
```bash
GAME_SPEED=10 npm start &                    # 10× faster timers
npm run test:bots -- http://localhost:3000 8 world    # 8 bot phones + 2 audience play a full game
node scripts/bots-notv.mjs http://localhost:3000 2    # a no-TV game with 2 phones, incl. auto-pause
FORCE_CATS=pin,hop,final npm start           # cycle specific categories (dev only)
```

---

## Before a public release

- [ ] **Native review** of the pt-BR and es text (articles, tone for kids).
- [ ] **Verify data:** populations in `source-data.mjs` are approximate (~2023).
- [ ] **Music:** the synthesized placeholder tracks work, but a composer would add a lot of charm.
- [ ] **Name check:** search for existing trademarks on "Mundo Afora" in Brazil (INPI).
- [ ] **Privacy (LGPD / COPPA):** the game stores nothing. Rooms live in memory and are deleted after inactivity, with no accounts or analytics. Write a short privacy notice that says so.
- [ ] **Name filter:** expand the small blocked-words list in `server/game.js`.
- [ ] **Scale:** one machine handles many rooms. Beyond that, you'd need sticky sessions plus the Socket.IO Redis adapter.
- [ ] **Credits screen** (licenses below).

## Credits and licenses

- Country shapes: [Natural Earth](https://www.naturalearthdata.com/) via `world-atlas`, public domain
- Brazil states: IBGE boundaries via [click_that_hood](https://github.com/codeforamerica/click_that_hood) (confirm the license before release)
- Country data: [`world-countries`](https://github.com/mledoze/countries), ODbL
- Flags: [`flag-icons`](https://github.com/lipis/flag-icons), MIT
- Emoji: [Twemoji](https://github.com/jdecked/twemoji), CC-BY 4.0 (needs attribution)
- Font: Baloo 2, SIL Open Font License
- Country names: Unicode CLDR via the built-in `Intl.DisplayNames`
