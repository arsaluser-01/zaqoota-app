# Next steps — Zaqoota

## Active acceptance gates
1. Customer account: use an already-authorized signed-in session to test favorite add/remove/persistence, customer-scoped history, current-menu reorder, other-customer privacy and customer-only sign-out. Current in-app context is signed out; do not send another email without fresh authorization.
2. Loyalty: verify award, duplicate receipt rejection, redemption and activity history only with a legitimate settled qualifying purchase. Do not fabricate payment or treat submitted/confirmed orders as paid.
3. Notifications: test actual foreground OS notification and sound only in a browser/device that exposes delivery evidence. Polling and visible status are the fallback; background/locked-phone delivery remains unsupported/unverified.
4. Complete separate customer-account and order/session tenant tests. Waiter assigned Table 1, unassigned Table 3 and waiter cross-tenant queue denial passed through the fixed authenticated staging diagnostic.
5. Admin portal is code-reviewed, not live-tested. Use an authorized operator/MFA session to verify onboarding, versioned packages, capacity/entitlements, expiry and renewal; do not create charges, payments or package assignments.
6. Before any controlled pilot, replace synthetic No photo dishes with restaurant-approved photography and perform physical-phone checks. No full performance/egress benchmark has run; prior build warns about the model-viewer bundle.
7. For independent reviewers, keep the existing Access-protected preview; authorize named preview identities and separate synthetic app roles. A public demo needs a separate isolated database and cost/security approval first.

## Verified this checkpoint · 1 Dec 2026
- Authenticated Arsal waiter: own queue read and assigned Table 1 access passed; cross-tenant M3 queue and unassigned Table 3 order RPC returned explicit 42501 denials; Table 3 was absent from authorized tables.
- One synthetic Table 1 Call waiter request appeared in the foreground waiter queue, was accepted/completed, and customer status changed to Completed. No OS notification or sound receipt; polling transport was not isolated.
- Fresh protected-preview visit to the removed QA path rendered the ordinary public landing page. No code, migration or staging configuration was changed.
- Customer account source/RLS/reorder logic and admin portal controls were reviewed, not live-accepted. Customer context was signed out; loyalty card was 0/5 and no eligible paid receipt existed.

## Parked / Later
- Web Push, guaranteed background/locked-phone alerts, physical-phone acceptance, genuine restaurant photography and measured egress/bundle performance.
- Analytics attribution for offers/recommendations until privacy-safe impression/acceptance events exist.
- Keep PR #58 draft/unmerged and preserve local edits and untracked files. No production changes or payments.