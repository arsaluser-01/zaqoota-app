# FoodLantern platform admin audit · 7 December 2026

## 7 December · group restaurant support checks

Read-only diagnostics now live under one keyboard-operable disclosure, separate from billing. Collapsing it preserves results for the current restaurant. The prior AR release was verified by a signed-in operator on a synthetic restaurant: one available dish switched on, one approved active model, zero missing approved links. This does not establish phone playback.

## 7 December · distinguish AR switches from approved model links

Read-only per-restaurant AR diagnostics count available dishes with AR on and an approved active model bound to the same dish and restaurant. Forty focused application tests and eleven isolated SQL assertions passed. File availability and device playback remain separate.

This is a platform-operator audit, separate from restaurant owner and waiter acceptance. Code presence is not a hosted pass. The signed-in QA browser verified the overview, restaurant details, billing views, and menu, operations and guest diagnostics on the protected staging synthetic restaurant. The approved-link counts were also verified on the same restaurant: 1 linked, 0 missing. This is not storage or native device QA. No billing, entitlement, permissions or tenant records were changed.

## Coverage map

| Area | What /admin already exposes in source | Next acceptance or build |
| --- | --- | --- |
| Platform overview and restaurants | Portfolio summary, searchable/filterable restaurant directory, detail deep links | Test failure and empty states, refresh, filter reset, link and virtual keyboard; verify with legitimate operator session |
| Lifecycle and package | Publication summary, effective menu/AR, agreement dates, limits, assignment and restore/suspend actions | Show why access is off and which setting wins; test read-only against a synthetic tenant before exercising writes |
| Billing | Separate charges, receipts and verification, totals, history and reasons | Test currency, reconciliation, retry and audit labels using synthetic records only; never mark an unverified receipt as paid |
| Catalog and guest routes | Link to public menu, dish and AR capacity | Add read-only catalog, publication/QR and localization health; support listings should not publish or edit menus implicitly |
| Menus, options, import and offers | Signed-in menu and import setup counts; guest diagnostics include enabled offers | Add aggregate counts and import/publish failure diagnostics, then permissioned support actions only if independently warranted |
| Orders, table service and staff | Signed-in aggregate batches, service requests and configured waiter status | Verify changing counts with an approved isolated fixture; no customer contacts or order creation |
| Customer features, loyalty and feedback | Signed-in setup flags for loyalty, feedback, review link and recommendations | Verify behavior with separate synthetic guest flows; no impersonation, unneeded personal data, manual loyalty credit, or public review posting |
| Analytics and recommendations | Business/portfolio overview and owner analytics are separate | Distinguish platform metrics from owner analytics; do not label saved suggestions as conversions |
| Media, AR and reliability | Package AR controls and usage summary | Add media processing/availability and known-signal status. Distinguish missing monitoring from healthy |
| Staff entitlements, audit and support | Operator authentication with MFA plus billing-side action history | Document a role and capability matrix and audit/reason workflow before adding any finance, tenant or support privileges |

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
