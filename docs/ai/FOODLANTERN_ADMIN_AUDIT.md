# FoodLantern platform admin audit · 7 December 2026

## 7 December · recover from stalled admin workspace reports

The platform overview, restaurant directory and details now stop waiting when a report stalls, explain which report timed out, and enable retry. Existing account access, package and billing checks stay separate. Local verification covered all three paths, successful retry, and a previous restaurant response settling after navigation. No database changes.

## 7 December · show recorded guest activity without diner details

The restaurant support checks can now show recorded menu opens, dish views, AR starts and AR failures from the preceding 168 hours. Repeated events count; zero does not establish no use. No event rows, unique guest counts, conversion or playback rates are exposed. Forty-seven focused app tests and eleven isolated SQL assertions passed.

## 7 December · show photo and Urdu dish-name coverage

Menu diagnostics now count available dishes with neither a configured poster nor a same-restaurant gallery reference, and dishes that use their original name when the Urdu menu is shown. These are setup counts, not file delivery or translation quality tests. Existing admin access and tenant records are unchanged. Forty-five focused app checks and ten isolated SQL assertions passed.

## 7 December · recover unavailable billing details

The admin billing screen rejects incomplete history or amount data, bounds stalled reads, and lets operators retry core billing separately from financial totals. The last loaded detail remains visible on a transient refresh failure, with new actions disabled; the same already captured request can still be retried. Fifty-four focused tests and a helper type check passed. No billing records or permissions were changed.

## 7 December · explain effective access without changing it

The admin Subscription panel distinguishes demos, legacy access, unassigned limits, and missing data using the server’s effective status and flags. It no longer labels a missing limit as legacy or missing access as off. This is display-only; agreement, enforcement and payment actions are unchanged. Thirteen focused checks passed.

## 7 December · group restaurant support checks

Read-only diagnostics now live under one keyboard-operable disclosure, separate from billing. Collapsing it preserves results for the current restaurant. The prior AR release was verified by a signed-in operator on a synthetic restaurant: one available dish switched on, one approved active model, zero missing approved links. This does not establish phone playback.

## 7 December · distinguish AR switches from approved model links

Read-only per-restaurant AR diagnostics count available dishes with AR on and an approved active model bound to the same dish and restaurant. Forty focused application tests and eleven isolated SQL assertions passed. File availability and device playback remain separate.

This is a platform-operator audit, separate from restaurant owner and waiter acceptance. Code presence is not a hosted pass. The signed-in QA browser verified the overview, restaurant details, billing views, and menu, operations and guest diagnostics on the protected staging synthetic restaurant. The approved-link counts were also verified on the same restaurant: 1 linked, 0 missing. This is not storage or native device QA. No billing, entitlement, permissions or tenant records were changed.

## Platform-admin acceptance map

PASS means the stated read-only scope was observed while signed in on the Phase 2 synthetic restaurant in protected staging, not that the whole underlying product feature is accepted. PARTIAL means the admin can inspect setup or summary data, but runtime behavior, writes or additional operational evidence are still open. NOT TESTED means no hosted acceptance for that scope is recorded here.

| Capability | Assessment and accepted scope | What remains |
| --- | --- | --- |
| Platform overview and restaurant directory | PASS, portfolio shortcut reset, directory/detail navigation and package overview observed | Large directories and real network failures; access timeout only simulated |
| Restaurant support navigation | PASS, collapsed by default, opens by keyboard, results retained, billing stays visible | Physical mobile and assistive technology |
| Lifecycle and effective access | PARTIAL, publication, entitlement and agreement visible; new explanations locally tested | Hosted explanation check; package-change, restore, suspension and renewal writes not exercised |
| Billing and audit history | PARTIAL, billing tabs, totals and history opened while signed in | No real charges, receipts, verifications, or reconciliation; mocked failures are not hosted passes |
| Menu and QR (#13, #19, #21–23) | PARTIAL, publication, item and table setup checked | Physical scans, per-table behavior, localization coverage and owner layout remain separate |
| Import and offers (#1, #25) | PARTIAL, saved imports and enabled offers counted | No claim of successful OCR, current offers, live publishing or option health |
| Orders and table service (#2–5, #9, #14, #16) | PARTIAL, staging snapshot opens; nonzero scope and expiry checked in isolated SQL | Hosted real-time acceptance, device sound and screen-off delivery not proven; no live orders sent |
| Staffing (#11, #12, #15) | PARTIAL, configured waiter availability visible | Physical presence, signed-in manager/waiter workflows and balancing separate |
| Guest accounts, offers, loyalty and feedback (#1, #6–8, #10, #17–20, #24) | PARTIAL, setup flags and enabled offers work in staging | Identity, wallet/points, review submissions, conversion, checkout and cross-device behavior not certified |
| Media and AR | PARTIAL, one approved active link and zero missing signed-in; mismatches checked in isolated SQL | File availability, processing reliability and device playback not tested |
| Owner analytics and operational recovery (#26–27) | NOT TESTED from the admin audit | Owner analytics semantics, backup restoration and alerting require separate evidence |
| Privileged support changes | NOT TESTED | No newly granted permissions, impersonation, existing tenant edits or live billing writes |

The broader [27-item checkpoint](https://github.com/arsaluser-01/zaqoota-app/pull/86) is separate. Its seven scoped passes, sixteen partial items, three blocked items and one deferred item are not changed by inspecting a related setting in admin.

## Execution order

1. Keep existing reports accessible during unrelated failures and make access/data states recoverable.
2. Establish a searchable, restaurant-scoped operational view of what exists: menu/QR, orders/service, staff, loyalty/feedback, media and analytics. Start read-only with counts, scope, freshness and empty/error states.
3. Implement non-destructive diagnostics independently, with mocked passes and explicit hosted acceptance. Add privileged write flows only for named requirements, with a specific permission, scope, audit reason and recovery plan.
4. Run a role-by-role staging acceptance pass, using synthetic records for writes and leaving production untouched. Keep the broader guest/staff/device checklist open.

## First verified code change

The overview and directory had to wait for the package catalog even though they never render it. The selected restaurant still has its original package read, while dashboard and directory now use only their own reports. Focused mocked tests cover the request split, filters, detail lookup and access-error propagation. Existing operator access checks are unchanged.

The access form now bounds the initial verification attempt and offers a retry instead of waiting indefinitely. The signed-in browser still needs verification; a network timeout is not a reason to grant access or skip MFA.

Portfolio shortcut cards now ignore any hidden directory search. The first read-only restaurant support snapshot uses existing report fields to show publication, entitlement, available items, AR switches and membership totals. It does not verify native AR, staff on shift or runtime health.

The earlier report split accidentally left the overview catalog empty. It now has its own loading, empty, success and retry states. A transient catalog failure does not hide restaurant details, and an unavailable or unpublished package is not silently replaced.

A separate financial totals failure no longer makes the whole restaurant workspace look down. Fresh totals use the existing restaurant-scoped report and preserve a real zero without inventing one from an incomplete payload.

Menu/QR/support diagnostics are on demand. Stored configuration is not QR hardware acceptance or delivery; saved imports do not measure extraction success. The private aggregate function checks the established platform operator with verified MFA; the public wrapper is security invoker. No customer rows or mutation functions. SQL fixture uses synthetic tenants and scoped allow/deny cases. Revert frontend selection first if needed; the additive read-only routine can be retired after a separate reviewed staging change.

The menu diagnostics controls were verified signed in on a synthetic restaurant: published, two available items, no service configuration and no saved imports. The new operations snapshot distinguishes recent order batches from the live queue, current service requests from expired ones, and staff configuration from physical presence. It is read-only, on-demand and does not display identities, order lines or service contents.

Guest feature diagnostics differentiate absent configuration, disabled features and real zero counts. Offers switched on is not a count of offers currently bookable or displayed; schedules and menu item availability still apply. No guest data, raw URLs, or control over rewards or reviews was added.
