# Variables Reference

Variables let you insert dynamic values into **Text Replies** and **API Header values** using double curly braces: `{{variable_name}}`.

---

## Resolution Priority

When rendering `{{name}}`, `./vioXwa` checks sources in this order:
1. **Message (General) Variables** (`name`, `phone`, `message`)
2. **Custom Variables** (defined in *Settings → Variables → Custom*)
3. **System Variables** (date, time, relative date, random)
4. **Unchanged fallback** — unknown variables remain as `{{unknown}}`

---

## 1. General (Message) Variables

| Variable | Description | Example |
|---|---|---|
| `{{name}}` | Sender's display / push name | `Budi` |
| `{{phone}}` | Sender's resolved phone number | `6281234567890` |
| `{{message}}` | Incoming message text | `Hi, is this available?` |

---

## 2. Custom Variables

Create reusable key-value pairs in **Settings → Variables → Custom** (for example: `store_name`, `bank_account`, `api_token`, `support_hours`).

- Variable names are normalized to lowercase with underscores (`Store Name` → `store_name`).
- **Multiline values supported:** Press `Enter` inside the Value textarea to add line breaks (`Ctrl+Enter` / `Cmd+Enter` to save). Long values are previewed up to 2 lines in the list.
- **Click-to-copy:** On both **System** and **Custom** variable pages, click any `{{variable_name}}` to copy it to your clipboard with an inline `Copied` indicator.
- **Insert Variable picker:** Inside **Rule Form → What to reply (Text)**, click the **Variables** button to open the pinned-tab action sheet (**Custom** / **System**) and insert any variable directly at your cursor position.
- Example usage:
  - Reply: `Welcome to {{store_name}}! Transfer to {{bank_account}}.`
  - API Header: `Authorization: Bearer {{api_token}}`

---

## 3. System Variables

All system variables can be previewed live inside **Settings → Variables → System**.

### Date

| Variable | Description | Example |
|---|---|---|
| `{{date}}` | ISO date (`YYYY-MM-DD`) | `2026-12-17` |
| `{{date_short}}` | Short date (`D/M/YYYY`) | `17/12/2026` |
| `{{date_long}}` | Long date | `17 December 2026` |
| `{{date_full}}` | Full date with weekday | `Thursday, 17 December 2026` |
| `{{year}}` / `{{year_short}}` | 4-digit / 2-digit year | `2026` / `26` |
| `{{month}}` / `{{month_short}}` | Month with / without leading zero | `01` / `1` |
| `{{month_name}}` / `{{month_name_short}}` | Full / short month name | `December` / `Dec` |
| `{{month_year}}` / `{{month_year_short}}` | Month & year | `December 2026` / `12/2026` |
| `{{day_of_month}}` / `{{day_of_month_short}}` | Day of month | `05` / `5` |
| `{{day_of_week}}` / `{{day_of_week_short}}` | ISO weekday (Monday = 1) | `04` / `4` |
| `{{day_name}}` / `{{day_name_short}}` | Full / short weekday name | `Thursday` / `Thu` |
| `{{day_of_year}}` / `{{day_of_year_short}}` | Day of year (1–366) | `351` / `351` |
| `{{week_of_year}}` / `{{week_of_year_short}}` | ISO week number | `51` / `51` |

### Time

| Variable | Description | Example |
|---|---|---|
| `{{time}}` | 24-hour time (`HH:MM:SS`) | `14:05:09` |
| `{{time_short}}` | 24-hour time (`HH:MM`) | `14:05` |
| `{{time_12h}}` | 12-hour time with AM/PM | `02:05:09 PM` |
| `{{am_pm}}` | `AM` or `PM` | `PM` |
| `{{hour}}` / `{{hour_short}}` | 12-hour (`01–12` / `1–12`) | `02` / `2` |
| `{{hour_of_day}}` / `{{hour_of_day_short}}` | 24-hour (`00–23` / `0–23`) | `14` / `14` |
| `{{minute}}` / `{{minute_short}}` | Minutes | `05` / `5` |
| `{{second}}` / `{{second_short}}` | Seconds | `09` / `9` |
| `{{millisecond}}` / `{{millisecond_short}}` | Milliseconds | `042` / `42` |
| `{{time_HH_mm_ss}}` / `{{time_hh_mm_ss}}` | 24h / 12h padded | `14:05:09` / `02:05:09` |
| `{{time_HH_mm}}` / `{{time_hh_mm}}` | 24h / 12h padded (no seconds) | `14:05` / `02:05` |
| `{{time_H_mm_ss}}` / `{{time_h_mm_ss}}` | 24h / 12h unpadded hour | `9:05:09` / `2:05:09` |
| `{{time_H_mm}}` / `{{time_h_mm}}` | 24h / 12h unpadded hour | `9:05` / `2:05` |

### Date & Time

| Variable | Description | Example |
|---|---|---|
| `{{datetime}}` | `YYYY-MM-DD HH:MM:SS` | `2026-12-17 14:05:09` |
| `{{datetime_iso}}` | ISO 8601 with local timezone offset | `2026-12-17T14:05:09+07:00` |
| `{{datetime_full}}` | Full weekday, date, and time | `Thursday, 17 December 2026 14:05:09` |
| `{{timestamp}}` | Unix timestamp in seconds | `1797491109` |
| `{{timestamp_ms}}` | Unix timestamp in milliseconds | `1797491109000` |

### Relative Date

| Variable | Description | Example |
|---|---|---|
| `{{tomorrow_date}}` / `{{yesterday_date}}` | ISO date ±1 day | `2026-12-18` / `2026-12-16` |
| `{{tomorrow_date_full}}` / `{{yesterday_date_full}}` | Full date ±1 day | `Friday, 18 December 2026` |
| `{{tomorrow_day_of_month}}` / `{{yesterday_day_of_month}}` | Padded day ±1 day | `18` / `16` |
| `{{tomorrow_day_name}}` / `{{yesterday_day_name}}` | Weekday name ±1 day | `Friday` / `Wednesday` |
| `{{tomorrow_month}}` / `{{yesterday_month}}` | Padded month ±1 day | `12` / `12` |
| `{{tomorrow_year}}` / `{{yesterday_year}}` | Year ±1 day | `2026` / `2026` |

### Random Generators (Cryptographically Secure)

Backed by `crypto.getRandomValues` (length `N` is clamped to `0..256`):

| Pattern | Character Set | Example |
|---|---|---|
| `{{rand_abc_lower_N}}` | `a–z` | `{{rand_abc_lower_8}}` → `xkqzmpva` |
| `{{rand_abc_upper_N}}` | `A–Z` | `{{rand_abc_upper_8}}` → `XKQZMPVA` |
| `{{rand_abc_N}}` | `A–Z`, `a–z` | `{{rand_abc_8}}` → `XkQzMpVa` |
| `{{rand_abcnum_lower_N}}` | `a–z`, `0–9` | `{{rand_abcnum_lower_8}}` → `xk4q9m2a` |
| `{{rand_abcnum_upper_N}}` | `A–Z`, `0–9` | `{{rand_abcnum_upper_8}}` → `XK4Q9M2A` |
| `{{rand_abcnum_N}}` | `A–Z`, `a–z`, `0–9` | `{{rand_abcnum_8}}` → `Xk4Q9m2A` |
| `{{rand_grawllx_N}}` | `!@#$%^&*` | `{{rand_grawllx_6}}` → `@#%&*!` |
| `{{rand_ascii_N}}` | Printable ASCII (`33–126`) | `{{rand_ascii_12}}` → `aB3$x9!Q7m#P` |
| `{{rand_num_MIN_MAX_LEN}}` | Digits in `[MIN..MAX]` (`0–9`) | `{{rand_num_1_9_6}}` → `482917` |
| `{{rand_password_N}}` | Upper + lower + digits + symbols | `{{rand_password_12}}` → `Kx7#mQ2$pL9!` |
