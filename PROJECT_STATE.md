# Zaqoota project state

## Active work · Milestone 3 operations and initial Milestone 4 slice

- Worktree `.model-artifacts/commercial-demo`; branch `codex/commercial-demo`; base checkpoint `8907d5c9f1cf5b8cd3651260c432e8f04d70cf62`. Draft PR #58 remains open and unmerged. Preserve untracked `dist-build-check/` and `mock-menu-upload.png`.
- Existing protected Cloudflare Pages preview: https://codex-commercial-demo.zaqoota-app.pages.dev. Last verified deployment commit is `e48dbfbf356a46ab32e864ba097802766437396e`, using isolated staging project `xhmjsqpegnmexqasjuvr`. No deployment was made from this turn.
- Staging migrations already applied for central ordering, dish options/import, staff ordering, assignments/dispatch, preparation notes, staff attribution and note batch-scope correction. No migration was added or applied this turn.
- Authenticated waiter session (`Staging Waiter`, Arsal Staging): Table 1 request accept/complete verified; Ask-for-water escalation to manager, dispatch to assigned waiter, waiter acceptance/completion and retained history verified. Waiter catalog only offered assigned Tables 1 and 2; direct backend denial for unassigned Table 3 was not attempted.
- Staff order Batch 8 was submitted by Staging Waiter for Table 1: Mineral Water (Test), 1.5 L, Chilled with ice, Rs 330, with private preparation note. Manager confirmed it. Customer running-order view showed the confirmed line and price, omitted the note, and retained POS as final-bill authority.
- The separate M3 Isolation Demo owner session remains authenticated and was not used to impersonate another principal. Authenticated cross-tenant reads/writes were not tested through an ordinary-user API session; the available SQL connector uses an elevated management context and was not used as a substitute.
- Browser alert permission is enabled and the UI reports 15-second active / 60-second background polling. A fresh synthetic “Ask for the bill” request is waiting; its appearance in the waiter queue and OS notification receipt were not observed. Locked-phone delivery is not guaranteed.
- Native Edge emulation confirmed widths 390, 768 and 1440. The remote window constrained height to 692 px for mobile/tablet captures; the 1440×900 desktop emulation was available. Full 390×844 and 768×1024 visual acceptance and physical-phone testing remain open.
- Initial Milestone 4 implementation adds per-restaurant, device-local customer favorites with save/remove buttons and a filter. It stores no account or server data. Focused tests (11 across 3 files), TypeScript, production build, and browser bundle safety checks passed. Existing large `model-viewer` chunk warning remains. These changes are uncommitted and not deployed.
- No production changes, merge, payment, paid AI, WhatsApp send, backup or recovery operation occurred.

## Open gates

Authenticated cross-tenant backend isolation, direct unassigned-table denial, foreground browser notification receipt, full target-height responsive screenshots, and physical-phone behavior remain unverified. Milestone 3 stays open. M4 favorites are code-tested but require a protected preview deployment and browser acceptance.
