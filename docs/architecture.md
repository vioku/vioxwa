# Architecture & Development

This document is for developers contributing to, debugging, or extending **./vioXwa**.

---

## Manifest V3 Execution Contexts

```text
Tab: https://web.whatsapp.com/*
  ├── MAIN world (document_idle)
  │     ├── public/vendor/wppconnect-wa.js   (exposes window.WPP)
  │     └── src/content-main.ts              (WPP listeners, normalization, chat actions)
  └── ISOLATED world (document_idle)
        └── src/content.ts                   (thin postMessage <-> chrome.runtime relay)

Extension Background (Service Worker, ES Module)
  └── src/background.ts                      (FIFO queues, rule engine, API fetch, storage)

Extension Popup (340 x 500 px, React 19 + MemoryRouter)
  └── index.html → src/main.tsx → src/App.tsx
```

### Why `content.js` and `content-main.js` Have Zero Runtime Imports
Chrome MV3 executes `content_scripts` as classic scripts. Keeping `src/content.ts` and `src/content-main.ts` free of runtime imports guarantees Vite never emits top-level ES `import` statements into `dist/content.js` or `dist/content-main.js`. All shared logic (`src/engine/*`, `src/storage/*`) is imported by `src/background.ts` (which runs as `"type": "module"`) and the popup UI.

---

## 8-Step Reply Pipeline & FIFO Queues

Inside `src/background.ts`, three independent promise chains coordinate concurrency:

1. **`evalQueue`**: Runs `evaluateMessage()` and `recordCooldown()` strictly one message at a time so simultaneous messages cannot race on cooldown checks.
2. **`activityQueue`**: Serializes `appendActivityMessage()` calls so concurrent incoming and outgoing writes never clobber `vioxwa:activity`.
3. **`sendQueue`**: Executes the WhatsApp UI sequence one chat/message at a time:
   1. Message detected (`evalQueue`)
   2. Wait `delay between chats` (`config.delaySec`, only when switching chats)
   3. `WPP.chat.openChatBottom(chatId)`
   4. `WPP.chat.markIsRead(chatId)`
   5. `WPP.chat.markIsComposing(chatId)` + wait `delayMs`
   6. `WPP.chat.markIsPaused(chatId)`
   7. `WPP.chat.sendTextMessage(chatId, replyText)` + append to Activity
   8. `WPP.chat.closeChat()`

---

## Storage Keys (`chrome.storage.local`)

Defined in `src/storage/keys.ts`:

| Key | Module | Type |
|---|---|---|
| `vioxwa:config` | `src/storage/config.ts` | `AppConfig` |
| `vioxwa:rules` | `src/storage/rules.ts` | `StoredRule[]` |
| `vioxwa:blacklist` | `src/storage/blacklist.ts` | `BlacklistEntry[]` |
| `vioxwa:variables` | `src/storage/variables.ts` | `CustomVariable[]` |
| `vioxwa:activity` | `src/storage/activity.ts` | `ActivityChat[]` |
| `vioxwa:cooldowns` | `src/storage/cooldown.ts` | `CooldownMap` |

---

## Popup Routes (`src/App.tsx`)

| Route | Component | Purpose |
|---|---|---|
| `/`, `/rules` | `src/pages/Rules.tsx` | Rule list, toggle, drag-and-drop priority |
| `/rules/new` | `src/pages/RuleForm.tsx` | Create rule |
| `/rules/:id` | `src/pages/RuleForm.tsx` | Edit / delete rule |
| `/activity` | `src/pages/Activity.tsx` | Live conversation list & Clear |
| `/activity/:phone` | `src/pages/ActivityDetail.tsx` | Multiline chat view |
| `/settings` | `src/pages/Settings.tsx` | Global settings, cooldown reset, export/import |
| `/blacklist` | `src/pages/Blacklist.tsx` | Global blacklist (single & bulk) |
| `/settings/variables/:kind` | `src/pages/Variables.tsx` | `system` variable browser & `custom` variable CRUD |

---

## Development & Verification

```bash
# Watch mode for extension development
bun run dev:extension

# Full production build (type-check + bundle)
bun run build

# Unit tests (matcher, processor, backup)
bun test

# Type check & lint
bun x tsc -b --noEmit
bun x oxlint src test
```

### Reload Cheatsheet
- **Popup files (`src/pages/*`, `src/components/*`, `src/index.css`)**: Close and reopen the popup.
- **Background (`src/background.ts`) / Manifest (`public/manifest.json`)**: Click **Reload** in `chrome://extensions`.
- **Content scripts (`src/content.ts`, `src/content-main.ts`)**: Click **Reload** in `chrome://extensions` and refresh `https://web.whatsapp.com/`.

---

## Troubleshooting

| Symptom | Cause | Resolution |
|---|---|---|
| `[./vioXwa] Initialized` missing in WA Web Console | Extension was not reloaded or page loaded before update | Reload extension in `chrome://extensions` and refresh `web.whatsapp.com` |
| `Extension context invalidated` | Extension reloaded while WA Web tab kept old `content.js` | Refresh `web.whatsapp.com` (or click **Process Unread** to auto-reconnect `content.js`) |
| `Similar` rule skips long sentences | `similar` compares full text lengths | Switch to **Pattern** mode (e.g., `*keyword*`) or lower **Similarity Threshold** in Settings |
| API webhook returns `422` / `400` | Backend validation rejected payload or phone format | Open the Service Worker console (`chrome://extensions` → *Service worker*) to inspect the logged status and response |
| Sticker or voice note missing in Activity | Message has no text (`body`/`caption` is empty) | Expected—empty-text messages are intentionally filtered out |
