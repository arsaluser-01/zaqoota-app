# Next steps — Zaqoota

## Active acceptance gates
1. Customer account: use an already-authorized signed-in session to test favorite add/remove/persistence, customer-scoped history, current-menu reorder, other-customer privacy and customer-only sign-out. Current in-app context is signed out; do not send another email without fresh authorization.
2. Loyalty: verify award, duplicate receipt rejection, redemption and activity history only with a legitimate settled qualifying purchase. Do not fabricate payment or treat submitted/confirmed orders as paid.
3. Notifications: test actual foreground OS notification and sound only in a browser/device that exposes delivery evidence. Polling and visible status are the fallback; background/locked-phone delivery remains unsupported/unverified.
4. Complete separate customer-account and order/session tenant tests. Waiter assigned Table 1, unassigned Table 3 and waiter cross-tenant queue denial passed through the fixed authenticated staging diagnostic.
5. Admin portal is code-reviewed, not live-tested. At `/admin`, use the existing operator account and complete MFA; inspect restaurant onboarding/list, versioned packages, capacity, entitlements, expiry and renewal without saving changes. The reviewed operator UI had no create-restaurant action; per-feature controls for all eight groups were not evidenced.
6. Before any controlled pilot, replace synthetic No photo dishes with restaurant-approved photography and perform physical-phone checks. No full performance/egress benchmark has run; prior build warns about the model-viewer bundle.
7. Mausbot/Lens: allowlist one named reviewer email on the existing preview Access app, have them complete OTP in an inbox they control, then grant only a separate synthetic app role. If there is no reviewer mailbox, founder completes the gate in that browser. Any Access allowlist change requires separate approval; no policy change is authorized or performed by this plan.

## Verified this checkpoint · 3 Dec 2026
- Prior accepted waiter authorization and service-request results remain accepted; not repeated. This checkpoint added a load-aware manager suggestion for an unassigned table using the existing assignment RPC.
- One synthetic Table 1 Call waiter request appeared in the foreground waiter queue, was accepted/completed, and customer status changed to Completed. No OS notification or sound receipt; polling transport was not isolated.
- Fresh protected-preview visit to the removed QA path rendered the ordinary public landing page. No code, migration or staging configuration was changed.
- Five workload-ranking tests passed and TypeScript passed against the latest remote component probe. Hosted workload action is unverified. Admin review was code-level only. The existing customer session was not available; no new email or loyalty receipt was created.

- Hosted asset inventory and staging edge counts are partial; response bytes and per-user performance are not measured. Existing dynamic model-viewer loading was preserved.

## Founder-assisted acceptance session
- Customer: in the same browser context where the verified link opened, visit `https://codex-commercial-demo.zaqoota-app.pages.dev/account?restaurant=fdf1f480&t=1`; confirm the account email, then open `/m/fdf1f480?t=1`, favorite one dish, refresh and check it persists. Open account history and reorder only if an eligible prior order is listed. Use a second independently signed-in test customer to verify that favorite/history data is not visible across accounts. Sign out from Customer account only; owner/staff tabs should remain signed in.
- Loyalty: prefer a genuine already-settled POS receipt. Proposed alternative, only with founder approval: create up to five explicitly non-financial staging ledger fixtures using unique `QA-FIXTURE` references and the configured minimum amount, award through `/staff` → Loyalty, retry one reference to verify duplicate protection, then redeem on the fifth stamp and inspect history. This tests loyalty logic only: the current RPC accepts a staff-entered amount/reference and does not verify POS settlement, so fixtures must never be represented as paid sales.
- Notifications: waiter opens `/staff`, clicks Enable sound and Enable browser alerts from that phone; customer opens `/m/fdf1f480?t=1` and submits one Call waiter request. Record actual sound/OS alert and duplicate behavior; polling/status updates alone are not notification delivery. Locked-phone result remains unknown unless observed.
- Operator: open `https://codex-commercial-demo.zaqoota-app.pages.dev/admin` using the existing operator identity; enter MFA privately, inspect Restaurants and a restaurant’s package/renewal details, then stop without saving charges, payments or package changes.
- Manager assignment: on the protected preview, open `/staff` as Arsal Staging manager → Team & assignments → choose an unassigned active table → compare the suggested available waiter and load counts → Assign. Confirm roster/table assignment. No accepted waiter lifecycle or security test needs repeating.
- Reviewer access: provide the reviewer’s own mailbox; add only that identity to the existing preview Access application, have it complete email OTP, and use a separate synthetic app role. No credentials/cookies are shared.

## Parked / Later
- Web Push, guaranteed background/locked-phone alerts, physical-phone acceptance, genuine restaurant photography and measured egress/bundle performance.
- Analytics attribution for offers/recommendations until privacy-safe impression/acceptance events exist.
- Keep PR #58 draft/unmerged and preserve local edits and untracked files. No production changes or payments.