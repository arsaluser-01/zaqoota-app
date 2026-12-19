# Four-role production release preflight

Status: **HOLD.** This is a preparation ledger, not an executable migration list or production authorization.

- Tested protected-staging runtime: `cad4221ad37bb1d186525e42a190019b0070b7a6` (#282). Tracked production ref: `b8268883d195c3739d87332516e698fc6af3055c`. Cloudflare actually served `c9c24c97ff0847b580fe6a451c567bc110da11f6`; reconcile Vercel separately before promotion. Automation holds remain on.
- Branch-to-branch delta: 717 changed files; 62 added migration files; changes in 14 Edge Function source files. The `pilot-model-staging` function is staging-only; do not promote it. Review the exact compatible bundles and settings for live traffic, model delivery, gallery delivery and menu import separately from frontend promotion. Keep menu import off unless provider settings and authorization are verified.
- Production/staging have 27/61 registered migrations respectively. Of 62 changed files below, eight names already appear in production; five of those also have their own staging registration. Three are incorporated into staging's baseline rather than standalone rows. The remaining 54 names are recorded on staging and absent by name on production. Name equality is not proof of body/catalog equality. Preserve all existing history; never repair, reset or apply the table as a batch. Read-only schema checks confirm production lacks shared floor, visit billing, admin support, and the no-payment closure RPC.
- The approved recovery-manifest change restores shared floor, support, and visit-billing coverage without accepting unknown schemas. All 36 backup safety checks and five isolated order/assignment/billing/package fixtures passed. A native PostgreSQL 17 synthetic archive used the reviewed selection/filter and restored all three new schema records, three RLS flags and three validated cross-schema foreign keys. The tiny 1.13-second test is not an operational recovery time claim. No managed Auth, Storage, secrets, actual production export, or independent current replacement-host restore was tested by this drill.

## Migration inventory for review

| Repository file | Production registered version | Staging registered version | Next check |
| --- | --- | --- | --- |
| `20261107211332_private_model_delivery.sql` | 20261107213354 | — | Preserve; verify current definition |
| `20261107213843_immutable_restaurant_public_codes.sql` | 20261107214030 | — | Preserve; verify current definition |
| `20261111012254_owner_analytics.sql` | 20261111013708 | — | Preserve; verify current definition |
| `20261112103744_traffic_ingestion.sql` | 20261114121807 | 20261112113732 | Preserve; verify current definition |
| `20261112104646_media_authorization_fairness.sql` | 20261114122130 | 20261112113839 | Preserve; verify current definition |
| `20261112161559_admin_portal_foundation.sql` | 20261114122233 | 20261112174331 | Preserve; verify current definition |
| `20261112172019_admin_subscriptions.sql` | 20261114125619 | 20261112174345 | Preserve; verify current definition |
| `20261113042317_admin_operations_reporting.sql` | 20261114125735 | 20261113043911 | Preserve; verify current definition |
| `20261125204902_staff_service_requests.sql` | — | 20261127212016 | Candidate; replay in sandbox first |
| `20261125212702_whatsapp_ordering.sql` | — | 20261127212039 | Candidate; replay in sandbox first |
| `20261125215105_ai_menu_import.sql` | — | 20261127212050 | Candidate; replay in sandbox first |
| `20261125220441_menu_offers.sql` | — | 20261127212057 | Candidate; replay in sandbox first |
| `20261125222022_smart_upselling.sql` | — | 20261127212104 | Candidate; replay in sandbox first |
| `20261126225001_multilingual_menus.sql` | — | 20261127212111 | Candidate; replay in sandbox first |
| `20261126225625_customer_feedback.sql` | — | 20261127212119 | Candidate; replay in sandbox first |
| `20261126230631_loyalty_rewards.sql` | — | 20261127212126 | Candidate; replay in sandbox first |
| `20261128173000_staff_roles_and_menu_permissions.sql` | — | 20261128104357 | Candidate; replay in sandbox first |
| `20261128174000_preview_demo_entitlement.sql` | — | 20261128104416 | Candidate; replay in sandbox first |
| `20261129112240_central_table_orders.sql` | — | 20261129112240 | Candidate; replay in sandbox first |
| `20261129113535_retain_base_dish_price.sql` | — | 20261129113535 | Candidate; replay in sandbox first |
| `20261129124244_dish_options_and_structured_menu_import.sql` | — | 20261129124244 | Candidate; replay in sandbox first |
| `20261129232646_staff_dispatch_profiles.sql` | — | 20261129232646 | Candidate; replay in sandbox first |
| `20261130100000_staff_assisted_ordering.sql` | — | 20261129221043 | Candidate; replay in sandbox first |
| `20261130100553_staff_order_preparation_notes.sql` | — | 20261130100553 | Candidate; replay in sandbox first |
| `20261130101111_staff_order_attribution_name.sql` | — | 20261130101111 | Candidate; replay in sandbox first |
| `20261130101605_fix_staff_order_note_batch_scope.sql` | — | 20261130101605 | Candidate; replay in sandbox first |
| `20261130123000_staff_visual_catalog.sql` | — | 20261130082254 | Candidate; replay in sandbox first |
| `20261130130000_staff_shift_assignments.sql` | — | 20261130082307 | Candidate; replay in sandbox first |
| `20261130232543_customer_loyalty_history.sql` | — | 20261130183024 | Candidate; replay in sandbox first |
| `20261201125500_optional_customer_accounts.sql` | — | 20261130194607 | Candidate; replay in sandbox first |
| `20261201132000_consume_duplicate_loyalty_code.sql` | — | 20261130201858 | Candidate; replay in sandbox first |
| `20261201180000_owner_operations_analytics.sql` | — | 20261130214823 | Candidate; replay in sandbox first |
| `20261201200000_owner_operations_analytics_status_breakdown.sql` | — | 20261130221859 | Candidate; replay in sandbox first |
| `20261204141314_keep_open_table_orders_in_staff_queue.sql` | — | 20261204141314 | Candidate; replay in sandbox first |
| `20261205181000_no_empty_cart_sessions.sql` | — | 20261205223042 | Candidate; replay in sandbox first |
| `20261205233000_recommended_assignment_only_if_empty.sql` | — | 20261205233812 | Candidate; replay in sandbox first |
| `20261207040000_admin_menu_support_snapshot.sql` | — | 20261207040046 | Candidate; replay in sandbox first |
| `20261207043000_admin_operations_support_snapshot.sql` | — | 20261207042639 | Candidate; replay in sandbox first |
| `20261207044000_admin_guest_support_snapshot.sql` | — | 20261207042858 | Candidate; replay in sandbox first |
| `20261207050500_admin_ar_support_snapshot.sql` | — | 20261207045722 | Candidate; replay in sandbox first |
| `20261207063000_admin_catalog_coverage.sql` | — | 20261207062637 | Candidate; replay in sandbox first |
| `20261207073000_admin_guest_activity.sql` | — | 20261207072822 | Candidate; replay in sandbox first |
| `20261207184000_admin_attention_queue.sql` | — | 20261207183823 | Candidate; replay in sandbox first |
| `20261207190000_admin_catalog_review.sql` | — | 20261207184907 | Candidate; replay in sandbox first |
| `20261207192500_listing_report_inbox.sql` | — | 20261207190012 | Candidate; replay in sandbox first |
| `20261207195000_listing_moderation.sql` | — | 20261207195724 | Candidate; replay in sandbox first |
| `20261207201500_admin_order_value.sql` | — | 20261207200013 | Candidate; replay in sandbox first |
| `20261208043000_admin_package_drafts.sql` | — | 20261207232751 | Candidate; replay in sandbox first |
| `20261208044500_table_water_options.sql` | — | 20261207232854 | Candidate; replay in sandbox first |
| `20261208111646_reuse_closed_table_order_receipt.sql` | — | 20261208111646 | Candidate; replay in sandbox first |
| `20261209231701_paid_visit_billing.sql` | — | 20261209232529 | Candidate; replay in sandbox first |
| `20261210000100_shared_floor_waiter_routing.sql` | — | 20261210002528 | Candidate; replay in sandbox first |
| `20261210004328_verified_visit_feedback.sql` | — | 20261210005036 | Candidate; replay in sandbox first |
| `20261210021500_waiter_close_covered_visit.sql` | — | 20261210022637 | Candidate; replay in sandbox first |
| `20261210025500_require_paid_visit_for_loyalty_stamp.sql` | — | 20261210025856 | Candidate; replay in sandbox first |
| `20261212231500_fixed_bundle_sizes.sql` | — | 20261212230553 | Candidate; replay in sandbox first |
| `20261216232000_dish_category_placements.sql` | — | 20261216231305 | Candidate; replay in sandbox first |
| `20261219053000_automatic_paid_visit_loyalty.sql` | — | 20261218231239 | Candidate; replay in sandbox first |
| `20261220053000_qr_free_reward_dish_tickets.sql` | — | 20261218233007 | Candidate; replay in sandbox first |
| `20261220213000_versioned_package_checklist.sql` | — | 20261219212745 | Candidate; replay in sandbox first |
| `20261220213100_protect_recorded_billing_receipts.sql` | — | 20261219215407 | Candidate; replay in sandbox first |
| `20261220213200_close_cancelled_visit.sql` | — | 20261219231245 | Candidate; replay in sandbox first |

## Release gates

1. **Establish the starting point.** Obtain a reviewed, schema-only, production-shaped fixture including current public/app schemas and matching managed roles, extensions, Auth and Storage prerequisites. Keep source data and credentials out of the fixture. Historical rollout/rollback entries and name matching do not define a clean bootstrap; several historical tracked bodies are known to differ from recorded staging text. Match predecessor bodies and active catalog definitions, including legacy menu, media and admin access, before ordering the candidate changes.
2. **Rehearse the upgrade in isolation.** Seed synthetic active and legacy tenants, with a diner, owner, manager and separate admin. Apply only the reviewed ordered migration list to the disposable fixture. Verify no automatic subscription, payment, change to legacy access, staff assignment or loyalty activation. Check private media, auth callbacks, current tenant boundaries, and four-role interactions. Include busy-shift reconnect, checkout, all-cancelled closure, and billing-off behavior. POS comparison deferred by founder; no real payments. Do not rely on locked-phone alerts.
3. **Prove recovery using the new schema.** Test source capture and replacement-host restore of database, managed Auth, Storage and private media in isolation; preserve the schema-only and fixture boundaries above. Separately agree current production recovery point, independent key custody, timing, and operational fallback before any live migration. For a failed upgrade, stop and preserve evidence; use the reviewed backward-compatible frontend rollback or an explicitly approved recovery plan, never an automatic production restore.
4. **Only then request exact rollout approval.** Specify source hash, ordered SQL/body digests, grouped function bundles/settings, both production hosts, maintenance window, approved pilot restaurant and smoke traffic. Keep order/payment tests out of real customer records. Verify serving revisions/database identity and obtain signed-in customer, owner, staff and operator smoke evidence. No enabling backups, billing, external messaging, or other provider settings by implication.
