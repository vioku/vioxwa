<div align="center">
  <img src="public/icons/icon-128.png" alt="./vioXwa logo" width="96" height="96" />
  <h1>./vioXwa</h1>
  <p>A Chrome Extension (Manifest V3) for <strong>WhatsApp Web</strong> auto-replies built with <code>@wppconnect/wa-js</code>, React 19, TypeScript, and Vite, featuring a neo-brutalist UI.</p>
</div>

---

## Key Features

- **Priority Rule Engine (First-Match Wins)** — Reorder rules via drag-and-drop; supports `All Messages` and `Specific Text` triggers.
- **4 Matching Modes** — `Exact`, `Similar` (bounded Levenshtein + configurable threshold), `Pattern` (`*` wildcard + `//` multi-pattern), and `Expert` (full-match `(?s)(?i)` RegEx).
- **Text & API Webhook Replies** — Multi-text replies (`Reply First`, `Send All`, `Random`) or `POST` JSON webhook integration compatible with AutoResponder (`who`, `query.sender`, `query.message`).
- **Dynamic Variables (`{{...}}`)** — Message variables (`name`, `phone`, `message`), multiline custom user variables, generative system variables (date, time, relative date, secure random), click-to-copy names, and an in-editor **Insert Variable** picker.
- **Human-like Flow & FIFO Queues** — Delay between chats, open chat, mark read, `typing...` indicator during delay before reply, send reply, and auto-close chat—serialized with zero race conditions.
- **Process Unread & Live Status Banner** — One-click header action to process the latest unread message from each unread chat, plus an automatic popup connection banner with one-click tab refresh if WhatsApp Web disconnects.
- **Filters, Schedule, & Cooldown** — Global Blacklist, per-rule Whitelist/Blacklist, per-rule **Schedule (Active Hours)** with day picker & overnight support, and per-`(rule, sender)` Cooldown with one-click reset.
- **Live Activity Log & Selective Backup** — Real-time multiline chat log plus selective Export/Import JSON (`Replace` or `Merge`).

---

## Documentation

Browse the modular guides in [`docs/`](docs/README.md):

- [Getting Started](docs/getting-started.md) — Install, build, load unpacked in Chrome, and create your first rule
- [Rules & Matching Modes](docs/rules-and-matching.md) — `All Messages`, `Specific Text`, `Exact`, `Similar`, `Pattern`, `Expert (RegEx)`, and examples
- [Replies & API Webhooks](docs/replies-and-api.md) — Multi-text send modes, webhook request/response contract, custom headers, and backend example
- [Filters, Delays, & Cooldown](docs/filters-and-timing.md) — Global/rule blacklist & whitelist, phone normalization, timing, and cooldown reset
- [Variables Reference](docs/variables.md) — Full reference for `{{...}}` message, custom, and system variables
- [Activity & Process Unread](docs/activity-and-unread.md) — Live conversation log, empty-text guard, and Process Unread flow
- [Backup & Restore](docs/backup-and-restore.md) — Selective Export/Import JSON schema and `Replace` vs `Merge` rules
- [Architecture & Development](docs/architecture.md) — MV3 contexts, 8-step pipeline, FIFO queues, storage schema, and testing
- [Troubleshooting](docs/troubleshooting.md) — Common issues and fixes for initialization, matching, API webhooks, and Process Unread

---

## Quick Start

```bash
# 1. Clone the repository
git clone https://github.com/vioku/vioxwa.git
cd vioxwa

# 2. Install dependencies (also copies wppconnect-wa.js to public/vendor/)
bun install

# 3. Build production bundle to dist/
bun run build

# Or run watch mode during development
bun run dev:extension
```

Then open `chrome://extensions`, enable **Developer mode**, click **Load unpacked**, and select `dist/`.

---

## Scripts

| Command | Description |
|---|---|
| `bun run build` | Type-check (`tsc -b`) and build to `dist/` |
| `bun run dev:extension` | Watch mode (`vite build --watch`) |
| `bun run dev` | Run popup UI in Vite dev server |
| `bun run lint` | Lint with Oxlint |
| `bun test` | Run unit tests (`matcher`, `processor`, `backup`) |
| `bun run vendor:wa-js` | Copy `wppconnect-wa.js` into `public/vendor/` |

---

## Credits

- Powered by [**@wppconnect/wa-js**](https://github.com/wppconnect-team/wa-js) by the [WPPConnect Team](https://github.com/wppconnect-team), licensed under Apache-2.0.

---

## License

Licensed under the [Apache License, Version 2.0](LICENSE).
