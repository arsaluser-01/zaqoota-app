# FoodLantern platform admin: access and acceptance

Historical and current protected-staging evidence is dated by section. This is an audit and a test plan, not authorization to modify billing, tenants or entitlements. Status labels apply only to the scope in the row.

## Who should be able to do what

| Role | Current product surface | Acceptance |
| --- | --- | --- |
| Platform operator with MFA | Restaurant directory, support summaries, plan and billing screens, privileged audit history, named actions below | Signed-in synthetic reads now cover directory, support, catalog, report inbox and order value. Privileged writes have separate acceptance evidence. |
| Restaurant owner | Owner dashboard for the selected business, including live operations; not automatically a platform operator | Separate staging role acceptance remains open. |
| Restaurant manager | Staff workspace and management for the assigned restaurant; not automatically a platform operator | Separate staging role acceptance remains open. |
| Waiter | Assigned tables and permitted staff actions only | Some scoped synthetic unit/SQL tests passed; current signed-in acceptance remains open. |
| Guest | Published menu and permitted guest flows only | Earlier scoped guest QA passed. Guest accounts and actual device tests remain separate. |

## Existing privileged actions

These operations share the platform-operator MFA gate, require a reason, and use request identity for safe replay. Staging catalog inspection matched all six declared operations and confirmed anonymous execution is not granted. The verification below is source and catalog evidence only. No action was run against hosted billing or an existing tenant during this audit.

| Action | Existing behavior reviewed in source | Required synthetic acceptance before relying on it |
| --- | --- | --- |
| Assign or update package | Requires a current published package; existing agreement dates and paid period have constraints. Capacity choices can affect menu items. | Verify invalid or obsolete package is refused, current paid plan is not replaced mid-period, and scope/reason show in the audit. |
| Create charge | Creates a billable record; does not collect payment. Current catalog separates subscription, standard AR model and photography. | Verify the exact charge kind/amount, one record after retry, and no entitlement change simply from creating a charge. |
| Record receipt | Records payment evidence, not verification; should not activate access. | Verify the receipt remains unverified, the intended charge is correct, and the paid-through date remains unchanged. |
| Verify receipt | Allocates a verified payment and can extend a qualifying paid subscription. | Test partial, exact and excess credits separately; no duplicate allocation or renewal on retry. Do not mistake software testing for matching a real bank receipt. |
| Suspend or restore access | Distinguishes AR-only suspension, full suspension and restoration within valid terms. | Check the guest menu and AR independently during each state. Confirm restore does not create new paid days. |
| Void charge | Voids an unallocated charge; allocated charges require a compensating correction. | Verify no duplicate void entry and no effect on a different restaurant or existing posted allocation. |

## Recommended boundary before production write sign-off

- Keep support diagnostics read-only and restaurant-scoped. Do not mirror the owner account, impersonate a diner, or expose their records just to troubleshoot setup.
- If more people need admin access, separate read-only support, finance operations and platform owner privileges. The inspected receipt workflow distinguishes recording from verification, but it does not require a different operator to verify the receipt. Treat a second reviewer as a proposed safeguard, not as an existing feature.
- Keep a reason, actor, target, outcome and request identity auditable for any new privileged action. Before designing cancellations/refunds or role changes, name the one action to support and how to reverse or reconcile it. Do not enable them by default.

## 7 December · latest signed-in staging read checks

The MFA-verified operator saw all five staging restaurants in the default directory. Searching for the designated Phase 2 synthetic restaurant narrowed the directory to one result, and Manage opened that fixture. The Subscription and Billing position rendered; Charges and renewals, Payment history, and Privileged action history each opened. All five read-only support reports returned timestamped results: menu/QR/import (including photo and Urdu-name indicators), order/service/staffing, guest setup, AR model links, and recorded guest activity. Only the synthetic restaurant workspace was opened. No restaurant, role, billing, or customer record was changed.

Separately, the Table 2 guest menu passed lemon search, focus restoration after Clear search, display of current offers, and switching English to Urdu and back without losing Table 2. Nothing was ordered. Hosted error paths, billing writes, other signed-in roles, and physical-phone behavior remain unverified by this session.

## 8 December PKT · operator workspace, moderation and order value

Protected staging at `f14830f91d0b3c9e2d7679a3b45809897ce4b190` is live on the canonical preview (Pages `dd9d341a-9497-42ca-ac83-774132f99b51`). Exact application and continuity checks passed. The application suite reported 660 tests across 99 files, separate from hosted role acceptance.

| Surface | Scoped result | Boundary |
| --- | --- | --- |
| Needs attention and restaurant directory | **PASS, signed-in staging.** Three flagged records in the staged queue; the directory showed five. One click opened the selected synthetic restaurant workspace. | Queue does not establish that every possible issue is detected. |
| Catalog Review | **PASS, signed-in staging for reads and search.** The synthetic restaurant showed two items and a correct no-match state. | This is a view of published listings and linked media indicators, not access to private uploads or proof of AR playback. |
| Report this item and listing inbox | **PARTIAL.** Diner sign-in prompt and signed-in empty inbox rendered; a disposable database covered authenticated intake, duplicate prevention, and reporter privacy. | No actual report was submitted against a hosted restaurant. A report does not hide the item or make a legal finding. |
| Hold and lift | **PARTIAL.** Deployed to staging; database safeguards were read back. Disposable SQL covered the lifecycle, stable retries, and private decision history. | No hosted moderation write was performed. Lift does not republish. The current action is scoped to a reported listing, not an entire restaurant. |
| In-app order value | **PASS for the scoped signed-in read.** Both 7 and 30 days rendered the correct PKT window and empty state for the synthetic restaurant. Nonzero, multi-currency totals were exercised in an isolated fixture. | This is placed order value by current status, excluding cancelled amounts. Not payments, refunds, settlements, or POS sales. No hosted orders or payments changed. |
| Public catalog preview for uncategorized listings | **PARTIAL.** Reproduced the same menu error on both routes before the fix. Valid published items with a null category now get a display-only Other items group; regression tests passed and staging rollout succeeded. | Post-release Windows browser navigation closed the connection before the page loaded. A successful live root and direct dish-link check remains open. |

## Shortest path to acceptance

1. Keep the signed-in successful reads above separate from hosted unavailable-data, retry and additional keyboard checks.
2. Accept owner, manager and waiter separately. Confirm legitimate role labels rather than treating an owner tab as a manager or waiter pass.
3. Exercise writes only on a designated disposable environment and synthetic billing data after agreement on exactly which actions may run. Keep access, audit and replay evidence, not screenshots of sensitive records.
4. Verify physical QR, AR and phone alert behavior separately; a browser-alert button or desktop emulation is not proof of locked-screen delivery.
