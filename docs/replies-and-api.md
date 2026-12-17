# Replies & API Webhooks

Each rule supports two reply types under **What to reply**: **Text** (static or templated responses) and **API** (dynamic responses from your own HTTP backend).

---

## 1. Text Replies

You can add one or more reply bubbles using the `+` button (and remove extra ones with `-`). Every reply supports [Variables (`{{...}}`)](variables.md) and multiline text (`Enter`).

### Send Modes

| Send Mode | Behavior |
|---|---|
| **Reply First** (`first`) | Sends only the first reply text |
| **Send All** (`all`) | Sends every reply text sequentially (each with its own typing + delay cycle) |
| **Random** (`random`) | Randomly picks one reply text from the list |

**Example (Send All with variables):**
- Reply 1: `Hi {{name}}! Thanks for messaging us.`
- Reply 2: `Your ticket ID is #{{rand_abcnum_upper_6}} ({{date}}).`

---

## 2. API Webhook Replies

Connect a rule to any external HTTP/HTTPS endpoint to generate dynamic replies (e.g., AI chatbots, database lookups, order status checks, or CRM integrations).

### Configuration Fields
- **API URL**: Destination endpoint (e.g., `https://api.example.com/reply`).
- **Headers**: Optional key-value HTTP headers (e.g., `Authorization: Bearer {{api_token}}`). Header values support [Variables (`{{...}}`)](variables.md).

> CORS is handled via `host_permissions` (`https://*/*`, `http://*/*`) in `manifest.json`, because `fetch()` executes inside the background service worker.

### Request Format

`./vioXwa` sends an HTTP **`POST`** request with `Content-Type: application/json` plus your custom headers:

```json
{
  "who": "./vioXwa",
  "query": {
    "sender": "6281234567890",
    "message": "Hi, is item #42 in stock?"
  }
}
```

| Field | Type | Description |
|---|---|---|
| `who` | `string` | Always `"./vioXwa"` |
| `query.sender` | `string` | Sender's phone number (`msg.phone`); falls back to `msg.name` only if `phone` is unavailable |
| `query.message` | `string` | Incoming message text (`msg.text`) |

### Supported Response Formats

Your backend can reply with any of the following formats:

#### A. Multiple replies (recommended for multi-bubble responses)
```json
{
  "replies": [
    { "message": "Hi! Let me check item #42." },
    { "message": "Good news — 5 units are in stock!" }
  ]
}
```
String arrays are also accepted:
```json
{
  "replies": [
    "Hi! Let me check item #42.",
    "Good news — 5 units are in stock!"
  ]
}
```
All non-empty items in `replies` are sent in order.

#### B. Single reply JSON
```json
{
  "reply": "Item #42 is currently in stock."
}
```
or:
```json
{
  "message": "Item #42 is currently in stock."
}
```

#### C. Plain text (`Content-Type: text/plain`)
```text
Item #42 is currently in stock.
```

### Non-200 HTTP Responses
To stay backward-compatible with AutoResponder-style webhooks, non-`200` responses (such as `400` or `422`) are **still parsed** for `replies`, `reply`, `message`, or plain text and sent as the reply if a message body is present. A warning is logged in the Service Worker console (`[./vioXwa] API HTTP <status>, membaca response sebagai reply`). Network failures or empty non-200 bodies are logged and skipped without crashing the queue.

---

## Backend Example (Node.js / Express)

```js
import express from 'express';

const app = express();
app.use(express.json());

app.post('/reply', (req, res) => {
  const { who, query } = req.body;
  const { sender, message } = query || {};

  if (!sender || !message) {
    return res.status(422).json({
      message: 'Missing sender or message.',
    });
  }

  return res.json({
    replies: [
      { message: `Received from ${sender}: "${message}"` },
      { message: `Processed by backend for ${who}.` },
    ],
  });
});

app.listen(3000);
```
