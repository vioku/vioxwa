# ./vioXwa Documentation

Welcome to the official documentation for **./vioXwa**, a Chrome Manifest V3 extension for automated WhatsApp Web replies powered by `@wppconnect/wa-js`.

---

## Guides & References

| Guide | Description |
|---|---|
| [Getting Started](getting-started.md) | Installation, building, loading into Chrome, and creating your first rule |
| [Rules & Matching Modes](rules-and-matching.md) | `All Messages` vs `Specific Text`, `Exact`, `Similar`, `Pattern`, `Expert (RegEx)`, priority order, and real examples |
| [Replies & API Webhooks](replies-and-api.md) | Multi-text replies (`Reply First`, `Send All`, `Random`), webhook request/response contract, custom headers, and backend examples |
| [Filters, Schedule, Delays, & Cooldown](filters-and-timing.md) | Global Blacklist, per-rule Whitelist/Blacklist, Schedule (Active Hours), phone normalization, Delays, and Cooldown |
| [Variables Reference](variables.md) | Full reference for `{{...}}` message, custom, and generative system variables (date, time, relative, random) |
| [Activity & Process Unread](activity-and-unread.md) | Live conversation log, unread badge tracking, empty-message guard, and the Process Unread action |
| [Backup & Restore](backup-and-restore.md) | Selective Export, JSON backup schema v1, Import validation, and `Replace` vs `Merge` behavior |
| [Architecture & Development](architecture.md) | MV3 execution contexts, 8-step reply pipeline, FIFO queues, `chrome.storage.local` schema, and testing |
| [Troubleshooting](troubleshooting.md) | Common issues and fixes for initialization, matching, API webhooks, Process Unread, and backups |
