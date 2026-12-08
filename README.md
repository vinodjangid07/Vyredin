<p align="center">
  <img src="Vyredin-logo.png" alt="Vyredin Logo" width="140" />
</p>

# Vyredin (WIRED-in)

> *Your squad, wired in.*

A lightweight private Discord bot for **DISCORD SERVER** that watches member presence and announces when someone starts playing a game in `#🎮︱activity-feed`.

## Features

- Detects `Playing` activities via Discord Gateway (`Guilds` + `GuildPresences` intents only).
- Waits 45 seconds (`START_DELAY_SECONDS`) before announcing to ignore quick app switches.
- Prevents duplicate announcements while playing and applies a 5-minute cooldown between sessions.
- Editable non-game blocklist in [src/blocklist.js](src/blocklist.js) (VS Code, Antigravity, browsers, Spotify, etc.).
- Optional stop announcements (`ANNOUNCE_STOP=true`), off by default.
- Clean messages with `allowedMentions: { parse: [] }` so nobody gets pinged.
- Scoped strictly to the Discord server that owns `ACTIVITY_CHANNEL_ID`.

## Setup

1. Install dependencies:
   ```bash
   pnpm install
   ```
2. Copy `.env.example` to `.env` and fill in your bot token and channel ID:
   ```env
   DISCORD_TOKEN=your_discord_bot_token_here
   ACTIVITY_CHANNEL_ID=1579873964862214165
   ```
3. In the Discord Developer Portal for your bot:
   - Enable **Presence Intent** under **Bot → Privileged Gateway Intents**.
   - Invite the bot to your server with **View Channels** and **Send Messages** permissions on the target channel.

## Run

```bash
pnpm start
```

## Customizing the Blocklist

Edit `BLOCKED_APPS` in [src/blocklist.js](src/blocklist.js) (case-insensitive) to add or remove apps you don't want announced.

## Hosting (Railway / Render)

Deploy as a **Worker** (background service, no HTTP port needed) with:
- Build command: `pnpm install --frozen-lockfile`
- Start command: `pnpm start`
- Environment variables: `DISCORD_TOKEN` and `ACTIVITY_CHANNEL_ID` (never commit `.env`).
