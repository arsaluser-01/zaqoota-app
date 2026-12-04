# FoodLantern engineering program

Scope: the independent remediation brief, the [27 original requirements](REQUIREMENTS_TRACKER.md), [defect and release ledger](REMEDIATION_BACKLOG.md), and the original audit/traceability workbook retained by the founder. Work only on the protected commercial-demo staging release and nonfinancial synthetic fixtures. No production change or pilot sign-off is implied by a staging pass.

Baseline: commit 683f1b47dccfdb524bb68332efce565abd70c2a8; protected Cloudflare preview 75a5576c; isolated Supabase staging. 391 native tests passed at that commit. Owner assisted draft with reordered extras and unavailable required group passed in the browser; manager and guest were not independently verified. Revised evidence supersedes only the corresponding prior result.

| Workstream | Current scope and proof | Next measurable exit |
|---|---|---|
| A — defects | D01–D06 code candidate deployed and scoped audit fixes verified where noted. Neutral fallback is not real photography. | Malformed-link recovery gives actionable guidance; validate owner redirect and same-option/staff/guest behaviors on actual roles. |
| B — business workflows | Clean synthetic Table 2 identified; containing tenant and previous Table 1 history distinct. Prior isolated SQL/logic checks. | Complete customer → waiter and manager/owner → served → closure, with locked subtotal and no external transactions. Keep guest history/favorites, retry and qualifying loyalty separate. |
| C — commercial admin | Core plan, menu/AR/capacity and override rules are present. Local calendar and demo entitlement checks exist. | Test allowed nonfinancial expiry/policy fixtures; secure operator MFA and founder grace, grandfathering, pricing and downgrade choices cannot be assumed. |
| D — architecture | Preserve React and Supabase. Harden cart and order context boundaries before extracting more application orchestration. | Prove malformed persisted data cannot disrupt other dishes and staff drafts do not follow table switches. |
| E — database | Known schema history mismatch, with two bodies and RLS policy checked read-only and present. | Source-compatible disposable Supabase replay; verify grants, constraints and representative operations. No staging repair from ID drift. |
| F — security and tenancy | Metadata and ordinary role checks only; tightly scoped verification is not authorization clearance. | Verify normal authorized access/denial and role revocation in isolated role sessions; never bypass controls or run attack probes. |
| G — design | Warm neutral missing-photo fallback, verified offers separated from announcements. | Curate actual photos/copy, then review menu and staff screens at representative widths. |
| H — accessibility and responsive | Native controls, keyboard labels and recovery states are scoped; 360–390 px and physical accessibility not signed off. | Capture keyboard/focus behavior, localization/RTL, zoom and actual iOS/Android widths; test AR on separate device lines. |
| I — performance | Build sizes proved; browser network and field use still unknown. | Measure startup static-import closure separately from AR/PDF/owner; record mobile QR-to-menu and loading by representative device/network. |
| J — resilience/recovery | Historical encrypted backup and readback only. | Assigned alert owner, current authorized backup status, independent timed non-production restore and fallback test. |
| K — quality assurance | Pinned CI and isolated PostgreSQL parity; neither substitutes for native hosted behavior. | Maintain CI with regressions and keep clean cross-role and device evidence in the acceptance matrix. |
| L — maintainability | Draft PRs, expected-SHA staging promotion, evidence ledger, and rollback checkpoint. | Pin exact CI/build and deployments, update audit workbook and scores only with new evidence, and hold production. |

## Table 2 acceptance continuation

Staging waiter, manager and owner passed sequential normal sign-ins. The owner draft check and malformed QR recovery passed. Full hosted dining was blocked by the original restaurant-wide cart. Candidate adds per-table carts with access to the separate legacy browse draft. Validation remains open until the protected browser run confirms isolation, locked amount, confirmation/serving, and closure.

## Verified sequential dining lifecycle

One safe hosted customer → waiter → manager → served/closed workflow passed on protected staging. Locked total PKR 130; one served batch and no open Table 2 session. See [evidence](evidence/2026-12-04-staging-table-two-lifecycle.json). This is not proof of physical-device, simultaneous-diner, or recovery/finance readiness. The prior missing role and shared-cart prerequisites are resolved for this sequential test.

## Release gate

Internal demo remains allowed; a supervised demo requires a curated menu and disclosed limitations. Controlled and unsupervised pilots and launch remain NO-GO until the relevant acceptance criteria above have passed. Operations requiring authorized roles, physical devices, financial fixtures/commercial policies, or separate recovery access should be listed together for the founder only after independent work is exhausted.
