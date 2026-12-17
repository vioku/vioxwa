# Getting Started

This guide walks you through installing dependencies, building the extension, loading it into Chrome, and testing your first auto-reply rule.

---

## Prerequisites

- **Chrome** or Chromium-based browser (Chrome 111+ for Manifest V3 `"world": "MAIN"` content scripts)
- **Bun** (recommended) or Node.js 18+
- An active **WhatsApp Web** session at `https://web.whatsapp.com/`

---

## 1. Clone & Install Dependencies

```bash
git clone https://github.com/vioku/vioxwa.git
cd vioxwa
bun install
```

The `postinstall` script automatically runs `bun run vendor:wa-js` to copy `node_modules/@wppconnect/wa-js/dist/wppconnect-wa.js` into `public/vendor/wppconnect-wa.js`.

---

## 2. Build the Extension

For a production build:

```bash
bun run build
```

For active development (automatically rebuilds `dist/` when files in `src/` change):

```bash
bun run dev:extension
```

> **Note:** Changes inside `public/` (such as `public/manifest.json`) are not always copied automatically during watch mode. Run `bun run build` after editing `public/` files.

---

## 3. Load Unpacked in Chrome

1. Navigate to `chrome://extensions`.
2. Toggle **Developer mode** ON (top-right corner).
3. Click **Load unpacked** and select the `dist/` folder in this repository.
4. Pin **./vioXwa** to your Chrome toolbar for quick access.

---

## 4. Connect to WhatsApp Web

1. Open or refresh `https://web.whatsapp.com/` and make sure you are signed in.
2. Open DevTools Console (`F12`) if you want to verify initialization. You should see:
   ```text
   [./vioXwa] main loaded on https://web.whatsapp.com/
   [./vioXwa] Initialized
   [./vioXwa] Authenticated: true
   ```

---

## 5. Create Your First Rule

1. Click the **./vio** toolbar icon to open the popup.
2. Make sure the master toggle in the top-right header is **ON** (green).
3. Click **Create New Rule** (or the `+` button).
4. Under **What to match**, choose **Specific Text**, select **Pattern** mode, and enter:
   ```text
   *price*//*harga*
   ```
5. Under **What to reply**, enter:
   ```text
   Hi {{name}}! Thanks for reaching out. Our price list is updated as of {{date_long}}.
   ```
6. Click the **✓** (Save) button in the top-right corner.
7. Send a message containing `price` or `harga` from another WhatsApp number—the bot will automatically open the chat, mark it read, show `typing...`, send the reply, and close the chat.

---

## Next Steps

- Learn every matching mode in [Rules & Matching Modes](rules-and-matching.md)
- Connect an external backend in [Replies & API Webhooks](replies-and-api.md)
- Control who gets replied to and how often in [Filters, Delays, & Cooldown](filters-and-timing.md)
