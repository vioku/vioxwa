# Troubleshooting

Common issues and how to resolve them when using or developing **./vioXwa**.

---

## Initialization & Connection

### `[./vioXwa] Initialized` does not appear in WhatsApp Web Console
- **Cause:** The extension was reloaded without refreshing WhatsApp Web, or the tab has not finished loading.
- **Fix:**
  1. Open `chrome://extensions` and click **Reload** on `./vioXwa`.
  2. Refresh `https://web.whatsapp.com/` (`F5` / `Ctrl+R`).
  3. Open DevTools Console (`F12`) and verify you see `[./vioXwa] Initialized` and `[./vioXwa] Authenticated: true`.

### `Error: Extension context invalidated` in Console / Red `WA Web disconnected` banner
- **Cause:** The extension was reloaded while an existing `web.whatsapp.com` tab was still running an older `content.js` script.
- **Fix:** Click the **Refresh** button directly on the red status banner at the top of the popup (or press `F5` / `Ctrl+R` on `web.whatsapp.com`). While WhatsApp Web is initializing or signing in, the popup banner automatically re-checks every 1.5 seconds and disappears once connected. *(Clicking **Process Unread** in the Header also auto-reconnects `content.js` without needing a full refresh.)*

---

## Rules & Matching

### Bot is not replying at all
Check these in order:
1. **Master toggle** in the popup Header is **ON** (green).
2. The target **rule** is toggled **ON** on the Rules tab.
3. The sender is not listed in **Settings → Blacklist** (global) or the rule's **Blacklist**.
4. If the rule has a **Whitelist**, confirm the sender's phone number is included.
5. Check **Settings → Tracker Data → Reset All Cooldowns** in case the sender is still within the rule's cooldown window.

### A `Similar` rule does not match a longer message
- **Cause:** `Similar` mode compares full message lengths using bounded Levenshtein distance. When the incoming message is much longer than the rule pattern, the similarity percentage drops below the threshold.
- **Fix:**
  - Switch the rule to **Pattern** mode (e.g., `hello*` for prefix or `*keyword*` for substring), or
  - Adjust **Settings → Similarity Threshold** if you only want looser typo tolerance on similar-length messages.

### A lower rule fired instead of a higher rule
- **Cause:** Rules run top-to-bottom (`#1`, `#2`, ...). If a higher rule did not fire, it either did not match the pattern, was disabled, was blocked by its whitelist/blacklist, or was still on cooldown for that sender.
- **Fix:** Check the higher rule's mode/pattern and cooldown, and verify rule ordering on the **Rules** tab.

---

## API Webhooks

### API reply returns HTTP `422`, `400`, or `500`
- **Cause:** Your backend rejected the payload, header, or phone number format.
- **Fix:**
  1. Open `chrome://extensions` → click **Service worker** under `./vioXwa` to view the background console.
  2. Check `[./vioXwa] API HTTP <status>` warnings.
  3. Confirm your backend accepts the webhook payload format documented in [Replies & API Webhooks](replies-and-api.md):
     ```json
     {
       "who": "./vioXwa",
       "query": {
         "sender": "6281234567890",
         "message": "incoming text"
       }
     }
     ```

### API request fails with a network or CORS error
- **Cause:** Endpoint URL is unreachable, uses an invalid SSL certificate, or `manifest.json` permissions were not reloaded.
- **Fix:** Verify the URL is reachable from your machine and click **Reload** in `chrome://extensions` so `host_permissions` are active.

---

## Process Unread & Activity

### Process Unread does nothing
- **Cause:** No unread chats exist on WhatsApp Web, the active tab is not `https://web.whatsapp.com/`, or the sender is on cooldown.
- **Fix:**
  1. Make sure you open the popup **while the `web.whatsapp.com` tab is active**.
  2. Reset cooldowns if you are re-testing with the same contact (**Settings → Reset All Cooldowns**).
  3. Check DevTools Console on WhatsApp Web for `[./vioXwa] process-unread: ditemukan X chat unread`.

### A sticker, image without caption, or voice note does not appear in Activity
- **Cause:** Intentional empty-message guard in `appendActivityMessage`.
- **Explanation:** Messages with empty or whitespace-only text (`body`/`caption`) are ignored so the Activity log stays clean and focused on text conversations.

---

## Export & Import

### Import shows `Unsupported backup file` or `Invalid JSON file`
- **Cause:** The selected file is not a valid `./vioXwa` v1 JSON backup (`app: "vioxwa"`, `version: 1`) or was edited with invalid JSON syntax.
- **Fix:** Re-export a fresh backup from **Settings → Export** and verify the JSON structure against [Backup & Restore](backup-and-restore.md).
