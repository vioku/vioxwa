# Filters, Schedule, Delays, & Cooldown

`./vioXwa` provides both **global** (Settings) and **per-rule** controls to decide who receives replies, when a rule is active, how natural the timing feels, and how often the bot can respond.

---

## Phone Number Normalization

When comparing numbers against Whitelist or Blacklist entries, `./vioXwa` normalizes both sides canonically:
- Strips spaces, dashes (`-`), dots (`.`), parentheses `( )`, and leading `+`.
- Example: `+62 812-3456-7890`, `62812.3456.7890`, and `6281234567890` all match identically.
- WhatsApp `@lid` senders are automatically resolved to their phone number via `WPP.contact.getPnLidEntry` when available.

---

## Filters

### 1. Global Blacklist (*Settings → Blacklist*)
- Blocks listed phone numbers from **all rules** globally.
- Checked before any rule is evaluated.
- Supports adding numbers one by one or in **bulk** (one number per line; duplicates and blank lines are ignored automatically).

### 2. Per-Rule Whitelist (*Rule Form → Whitelist*)
- **Empty (default):** Replies to all senders (except blacklisted ones).
- **Non-empty:** Only senders whose phone number is in this rule's whitelist can trigger this rule.
- Other senders are skipped for this rule and continue to lower-priority rules.

### 3. Per-Rule Blacklist (*Rule Form → Blacklist*)
- Blocks specific senders from triggering **this rule only**.
- Useful when you want a general rule to ignore certain contacts (such as staff or VIPs) while letting another rule handle them.

### Filter Precedence
```text
Incoming message
  ├─ Master toggle OFF?        → Stop
  ├─ Empty message text?       → Stop
  ├─ In Global Blacklist?      → Stop
  └─ For each enabled rule (#1, #2, ...):
       ├─ Outside active Schedule?                     → Next rule
       ├─ Rule Whitelist non-empty & sender not in it? → Next rule
       ├─ Sender in Rule Blacklist?                    → Next rule
       ├─ Pattern does not match?                      → Next rule
       ├─ Rule on Cooldown for this sender?            → Next rule
       └─ MATCH! Execute reply & stop.
```

---

## Schedule (Active Hours)

Configured per rule under **Rule Form → Schedule** (right below *Delay Before Reply*):

- **Toggle OFF (default):** Always active (`24/7`)—day and time checks are skipped.
- **Toggle ON:** The rule only triggers on the selected days (`Mon`–`Sun`) and within the 24-hour `Start`–`End` time window (using your browser's local clock).

### Supported Time Ranges
- **Normal range (`Start < End`, e.g., `09:00` – `17:00`):** Active on selected days when `Start <= now < End`.
- **Overnight range (`Start > End`, e.g., `22:00` – `06:00`):** Active from `22:00` on selected days until `06:00` the next morning (early morning hours check whether *yesterday* was an active day).
- **Full-day range (`Start === End`):** Active for all 24 hours on the selected days.

### Rule Fallback Pattern
Because out-of-schedule rules are skipped rather than stopping evaluation, you can stack time-based rules:
- **Rule #1** (`09:00–17:00`, Mon–Fri): *"Hi! Our team is online and will assist you shortly."*
- **Rule #2** (`Schedule OFF` or `17:00–09:00`): *"Thanks for reaching out! We are currently closed and will reply during business hours."*

Active schedules also appear as a time badge (e.g., `09:00-17:00`) on the **Rules** list card.

---

## Delays & Timing

### 1. Delay Between Chats (*Settings → Delay Between Chats*)
- Range: **1s to 10s** (default `5s`).
- Applies when the bot switches from replying to **Chat A** to replying to a **different Chat B**.
- Prevents rapid chat-hopping when multiple contacts message you simultaneously.
- Does **not** add extra delay between consecutive messages in the same chat.

### 2. Delay Before Reply (*Rule Form → Delay Before Reply*)
- Range: **Min / Max from `500 ms` to `10 s`** (step `500 ms`).
- If `Min === Max`, waits that exact duration.
- If `Min < Max`, picks a random duration between `Min` and `Max` for each reply.
- While waiting, `./vioXwa` displays the WhatsApp **`typing...`** presence indicator (`WPP.chat.markIsComposing`), then stops typing (`WPP.chat.markIsPaused`) right before sending.

---

## Cooldown

Prevents the bot from repeatedly replying to the same sender in a short window.

### How It Works
- Configured per rule with a numeric value and unit: **`Seconds`**, **`Minutes`**, **`Hours`**, or **`Days`**.
- Tracked per **`(ruleId, sender)`** pair in `chrome.storage.local` (`vioxwa:cooldowns`).
- Set to `0` to disable cooldown for that rule.
- Cooldown is recorded as soon as a rule matches (inside `evalQueue`), preventing double-replies even if the same user sends multiple messages in the same second.

### Resetting Cooldowns
- Go to **Settings → Tracker Data → Reset All Cooldowns**.
- The card displays how many cooldown entries are currently active.
- Confirming clears all stored cooldown timestamps immediately so rules can reply again right away.
