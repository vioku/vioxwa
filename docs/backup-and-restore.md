# Backup & Restore (Export / Import)

`./vioXwa` supports selective JSON backups covering all six storage sections from **Settings → Export / Import**.

---

## Backup Sections

| Section Key | UI Label | Contents |
|---|---|---|
| `config` | **Settings** | Master toggle (`enabled`), `delaySec`, and `similarityConfidence` |
| `rules` | **Rules** | All rules in priority order |
| `blacklist` | **Blacklist** | Global blacklist phone entries |
| `variables` | **Custom Variables** | User-defined `{{...}}` variables |
| `activity` | **Activity** | Recorded conversation history |
| `cooldowns` | **Cooldowns** | Active per-`(ruleId, sender)` cooldown timestamps |

---

## Exporting a Backup

1. Open **Settings** and click **Export**.
2. In the **Export Backup** bottom sheet, check the sections you want to include (all 6 are selected by default, showing item counts).
3. Click **Export JSON** to download `vioxwa-backup-YYYY-MM-DD.json`.

### JSON Schema (Version 1)
```json
{
  "app": "vioxwa",
  "version": 1,
  "exportedAt": "2026-12-17T07:00:00.000Z",
  "data": {
    "config": {
      "enabled": true,
      "delaySec": 5,
      "similarityConfidence": 50
    },
    "rules": [],
    "blacklist": [],
    "variables": [],
    "activity": [],
    "cooldowns": {}
  }
}
```
Only checked sections appear under `data`.

---

## Importing a Backup

1. Open **Settings** and click **Import**.
2. Click **Choose JSON File** and select a `.json` backup file.
3. **Automatic validation** runs before anything is written:
   - Checks valid JSON syntax, `app === "vioxwa"`, `version === 1`, and each section's structure.
   - If invalid, an error message is shown immediately and no data is modified.
4. Once valid, checkboxes appear **only for the sections present in the file**, along with item counts.
5. Select the import mode:
   - **Replace**: Overwrites existing data for every checked section.
   - **Merge**: Keeps existing data and merges incoming items without duplicates.
6. Click **Import Selected**. Settings counts and sliders refresh immediately.

### Merge Rules per Section

| Section | Merge Strategy |
|---|---|
| `config` | Updates `enabled`, `delaySec`, and `similarityConfidence` from backup |
| `rules` | Updates existing rules with matching `id`; appends new rules at the end |
| `blacklist` | Deduplicates by canonical phone number (ignores spaces, punctuation, and leading `+`) |
| `variables` | Updates variables with matching normalized name; appends new variables |
| `activity` | Merges by chat `phone`, deduplicates messages by `timestamp + dir + text`, sorts chronologically, caps at 200 messages/chat and 100 chats |
| `cooldowns` | Combines maps; for matching keys, keeps the newer timestamp (`Math.max`) |
