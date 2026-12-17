# Activity & Process Unread

This guide covers the real-time **Activity** log and the **Process Unread** button in the Header.

---

## Live Activity Log

The **Activity** tab displays real-time conversations handled by `./vioXwa` directly from `chrome.storage.local` (`vioxwa:activity`), synchronized live via `chrome.storage.onChanged`.

### Key Behaviors
- **Incoming & outgoing messages**: Records both incoming messages (`dir: 'in'`) and bot replies (`dir: 'out'`).
- **Multiline rendering**: Line breaks (`\n`, `\n\n`, `\r\n`) are preserved inside chat bubbles (`white-space: pre-wrap`), while chat list previews stay cleanly truncated to one line.
- **Empty-message guard**: Messages with empty or whitespace-only text (such as stickers, voice notes, or system events without a caption) are automatically ignored and not saved to Activity.
- **Unread badge & auto mark-read**: Opening a conversation automatically marks its recorded incoming messages as `read` inside Activity.
- **Storage bounds**: Retains up to **100 chats** and **200 messages per chat** to keep storage fast and compact.
- **Clear Activity**: Click the trash button in the bottom-right corner and confirm to wipe all recorded activity.

---

## Process Unread

When WhatsApp Web is closed, incoming messages do not trigger the live `WPP.on('chat.new_message')` listener. Once you reopen WhatsApp Web, click the **Process Unread** icon button in the Header (between the Rules counter and the master toggle).

### How It Works
1. Queries all unread chats via `WPP.chat.list({ onlyWithUnreadMessage: true, ignoreGroupMetadata: true })`, skipping `@broadcast` and `@newsletter`.
2. For each unread chat, selects **only the latest incoming message (`!fromMe`)** using a 3-tier fallback:
   1. `WPP.chat.getMessages(chatId, { count: -1, onlyUnread: true })`
   2. `WPP.chat.getMessages(chatId, { count: 10 })` *(handles manually marked unread chats)*
   3. `chat.msgs.getModelsArray()` *(in-memory fallback)*
3. Sorts collected messages from **oldest to newest** by `timestamp`.
4. Feeds each message into the exact same `incoming-message` FIFO pipeline (`evalQueue` → `sendQueue`), so all rules, filters, cooldowns, delays, typing indicators, and chat open/close steps run strictly one by one.

### Auto-Reconnect After Extension Reload
If the extension was recently reloaded in `chrome://extensions` without refreshing `web.whatsapp.com`, clicking **Process Unread** automatically re-injects `content.js` via `chrome.scripting.executeScript` and retries—reconnecting to the already-running `content-main.js` without needing a page refresh.
