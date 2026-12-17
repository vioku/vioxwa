# Rules & Matching Modes

Rules define **which incoming messages trigger a reply** and **what action to take**. This guide explains rule priority, `All Messages` vs `Specific Text`, text normalization, and all four matching modes with practical examples.

---

## Rule Priority (First-Match Wins)

Rules are evaluated strictly from **top to bottom** (`#1`, `#2`, `#3`, ... — array index `0` onward):

- The **first enabled rule** that passes whitelist/blacklist filters, matches the incoming message, and is not on cooldown wins and sends its reply.
- Once a rule matches, evaluation stops—lower rules will not run for that message.
- You can drag and drop cards on the **Rules** tab to reorder priority at any time.

> **Best practice:** Place narrow, specific rules (`Exact`, `Pattern`, `Expert`) **above** broad catch-all rules (`All Messages` or `*`).

---

## Match Types

### 1. All Messages

Matches **every non-empty incoming message** regardless of its content.

**Common use cases:**
- Catch-all fallback reply at the bottom of your rules list
- Away / out-of-office auto-responder (combine with a high Cooldown, e.g., `6 hours`)
- Forwarding every incoming message to an AI / webhook backend via [API Replies](replies-and-api.md)

---

### 2. Specific Text

Matches incoming messages against a pattern using one of four selectable modes: **Exact**, **Similar**, **Pattern**, or **Expert (RegEx)**.

#### Text Normalization
Before matching in `Exact`, `Similar`, and `Pattern` modes, both the incoming message and your pattern are normalized automatically:
- **Accents / diacritics removed** (`NFKD` decomposition, e.g., `Héllo` → `Hello`)
- **Extra whitespace collapsed** (`hello   world` → `hello world`) and trimmed
- **Emoji modifiers stripped** (skin tones, ZWJ, variation selector `U+FE0F`)
- **Case-insensitive** comparison

*(In `Expert (RegEx)` mode, the pattern is kept raw so regex tokens like `\s` and `\d` remain intact, while matching still runs case-insensitively with `dotAll` enabled.)*

---

## The 4 Matching Modes

### Mode 1: Exact (`exact`)

The normalized message must equal your pattern **character for character** (ignoring case, accents, and extra spaces).

| Pattern | Incoming Message | Match? | Why |
|---|---|---|---|
| `hello` | `Hello` | Yes | Case-insensitive |
| `hello world` | `Héllo   Wörld` | Yes | Accents & extra spaces normalized |
| `hello` | `hello there` | No | Extra words present |
| `menu` | `1. menu` | No | Not an exact full match |

**When to use:** Short commands or menu selections (`1`, `2`, `menu`, `help`, `confirm`).

---

### Mode 2: Similar (`similar`)

Uses a **bounded Levenshtein edit-distance algorithm** to match typos and small variations of **similar length**.

- Supports multiple patterns separated by `//` (safe for `http://` and `https://`).
- Controlled by **Similarity Threshold** in **Settings** (`0%–100%`, default `50%`).
- Maximum allowed edit distance:

$$\text{threshold} = \left\lfloor \text{maxLen} - \frac{\text{confidence}}{100} \times \text{maxLen} \right\rfloor$$

where `maxLen = Math.max(message.length, subPattern.length)`.

| Pattern | Incoming Message | Threshold | Edit Distance | Score | Match? |
|---|---|---|---|---|---|
| `halo` | `hallo` | 50% (max 2 edits) | 1 | 80% | Yes |
| `halo` | `hallo` | 90% (max 0 edits) | 1 | 80% | No |
| `halo//selamat pagi` | `slmt pagi` | 50% (max 6 edits) | 3 | 75% | Yes |
| `hello support` | `hello support, I need help with my order` | 50% (max 20 edits) | 27 | 32% | No |

> **Important:** `Similar` compares **full message lengths**. If a user sends a long sentence containing your phrase, the similarity score drops sharply. Use **Pattern** mode for matching phrases inside longer messages.

---

### Mode 3: Pattern (`pattern`)

Wildcard matching where `*` matches **anything** (including newlines) and `//` means **OR** (multiple conditions). All regex metacharacters (like `.`, `(`, `)`, `?`, `+`, `[`) are treated as **literal characters**.

Matching is always **full-match** (`^(?:...)$` with `i` + `s` flags):

| Pattern | Meaning | Matches | Does NOT Match |
|---|---|---|---|
| `hello*` | Starts with `hello` | `Hello`, `Hello there!` | `Oh hello` |
| `*hello` | Ends with `hello` | `Say hello` | `Hello there` |
| `*hello*` | Contains `hello` anywhere | `Oh hello there!` | `Hi there` |
| `hi*how are you?` | Starts with `hi`, ends with `how are you?` | `Hi John, how are you?` | `Hi John` |
| `*promo*//*discount*//*sale*` | Contains `promo`, `discount`, or `sale` | `any discount today?` | `regular price` |
| `price (promo)` | Literal parentheses | `Price (promo)` | `Price promo` |
| `*` | Any message | Everything | *(none)* |

**When to use:** Keyword detection, prefix/suffix triggers, and multi-variant phrase matching.

---

### Mode 4: Expert / RegEx (`regex`)

Full regular expression matching wrapped as `^(?:<your-pattern>)$` with **`i`** (case-insensitive) and **`s`** (`dotAll`, so `.` matches newlines) flags.

| Pattern | Matches | Does NOT Match |
|---|---|---|
| `order\s+\d+` | `Order 12345` | `My order 12345` *(not anchored to start)* |
| `.*order\s+\d+.*` | `My order 12345 is late` | `My order is late` |
| `hi+` | `Hi`, `Hii`, `Hiiii` | `Hi there` |
| `[0-9]{4}` | `4829` | `PIN: 4829` |
| `.{20,}` | Any message with 20+ characters | `Short msg` |
| `\S+@\w+\.([a-z]|\.)+` | `user@example.com` | `not an email` |

- Invalid regular expressions never crash the extension—they safely evaluate to `false`.
- Because RegEx mode is full-match, add `.*` at the start/end if you want partial substring matching.
