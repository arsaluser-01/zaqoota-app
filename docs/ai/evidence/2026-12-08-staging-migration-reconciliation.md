# Protected staging migration reconciliation — 8 December 2026

Compared exact repository baseline `58a9b13ae97fead5b34d3acfec782cf32d0daa2d` against **staging registration metadata only**. No migration was applied, marked repaired, or replayed; production was not inspected.

## Findings

- Repository: 49 migrations; staging: 48 registrations. Presence by basename: 46 matched, comprising 8 matching version/name pairs and 38 different version timestamps. Three files had no standalone registration. Two staging-only registrations are the existing schema baseline and the pg_cron enablement.
- Of 46 name matches, 17 recorded SQL bodies matched the Git blob byte-for-byte; 24 matched after normalizing the trailing newline(s). This leaves five recorded text differences, all reviewed below. This compares historical recorded SQL, not the whole current database schema.
- Two differences were outer transaction wrappers, one comments, and one equivalent boolean grouping. For the fifth, staging records an earlier owner-operations report; the current hosted function body is byte-identical to the later repository status-breakdown implementation. These findings do not justify changing any migration history.
- The three absent standalone entries are not, by themselves, missing functionality. For private model delivery, confirmed the bucket is private and the authenticated model-read policy is membership-scoped; did not claim full storage policy equivalence. For immutable printed QR links, verified an active public-code update trigger, exact invoker guard body and no direct execution for browser roles. For owner analytics, verified exact stable invoker body, execution denied for anonymous users, granted to authenticated users as intended, and menu-event RLS enabled.

## Evidence method

Matched basenames, kept exact hosted version IDs, then computed Git-format hashes from one-element recorded DDL (raw, and newline-only variants). Reviewed the five remaining diffs, and checked targeted catalog policy/function/trigger properties. This was read-only and did not retrieve tenant rows or change access.

## Ledger

| Repository migration | Recorded staging version | Evidence |
| --- | --- | --- |
| `20261107211332_private_model_delivery` | No standalone record | No standalone record; private models bucket and membership-scoped signed-read policy observed |
| `20261107213843_immutable_restaurant_public_codes` | No standalone record | No standalone record; exact invoker body, active trigger and execution grants checked |
| `20261111012254_owner_analytics` | No standalone record | No standalone record; exact stable invoker body, execution grants and event RLS checked |
| `20261112103744_traffic_ingestion` | `20261112113732` | Only trailing newline differs |
| `20261112104646_media_authorization_fairness` | `20261112113839` | Only trailing newline differs |
| `20261112161559_admin_portal_foundation` | `20261112174331` | Only trailing newline differs |
| `20261112172019_admin_subscriptions` | `20261112174345` | Only trailing newline differs |
| `20261113042317_admin_operations_reporting` | `20261113043911` | Only trailing newline differs |
| `20261125204902_staff_service_requests` | `20261127212016` | Only trailing newline differs |
| `20261125212702_whatsapp_ordering` | `20261127212039` | Only trailing newline differs |
| `20261125215105_ai_menu_import` | `20261127212050` | Only trailing newline differs |
| `20261125220441_menu_offers` | `20261127212057` | Only trailing newline differs |
| `20261125222022_smart_upselling` | `20261127212104` | Only trailing newline differs |
| `20261126225001_multilingual_menus` | `20261127212111` | Only trailing newline differs |
| `20261126225625_customer_feedback` | `20261127212119` | Only trailing newline differs |
| `20261126230631_loyalty_rewards` | `20261127212126` | Only trailing newline differs |
| `20261128173000_staff_roles_and_menu_permissions` | `20261128104357` | Reviewed: outer transaction wrapper only |
| `20261128174000_preview_demo_entitlement` | `20261128104416` | Reviewed: outer transaction wrapper only |
| `20261129112240_central_table_orders` | `20261129112240` | Only trailing newline differs |
| `20261129113535_retain_base_dish_price` | `20261129113535` | Only trailing newline differs |
| `20261129124244_dish_options_and_structured_menu_import` | `20261129124244` | Recorded bytes match |
| `20261129232646_staff_dispatch_profiles` | `20261129232646` | Reviewed: equivalent predicate grouping; current function body matched after grouping normalization |
| `20261130100000_staff_assisted_ordering` | `20261129221043` | Only trailing newline differs |
| `20261130100553_staff_order_preparation_notes` | `20261130100553` | Only trailing newline differs |
| `20261130101111_staff_order_attribution_name` | `20261130101111` | Only trailing newline differs |
| `20261130101605_fix_staff_order_note_batch_scope` | `20261130101605` | Only trailing newline differs |
| `20261130123000_staff_visual_catalog` | `20261130082254` | Only trailing newline differs |
| `20261130130000_staff_shift_assignments` | `20261130082307` | Only trailing newline differs |
| `20261130232543_customer_loyalty_history` | `20261130183024` | Reviewed: comments and final newline only |
| `20261201125500_optional_customer_accounts` | `20261130194607` | Only trailing newline differs |
| `20261201132000_consume_duplicate_loyalty_code` | `20261130201858` | Only trailing newline differs |
| `20261201180000_owner_operations_analytics` | `20261130214823` | Reviewed: intentional forward replacement; current RPC body matches status-breakdown migration |
| `20261201200000_owner_operations_analytics_status_breakdown` | `20261130221859` | Only trailing newline differs |
| `20261204141314_keep_open_table_orders_in_staff_queue` | `20261204141314` | Recorded bytes match |
| `20261205181000_no_empty_cart_sessions` | `20261205223042` | Recorded bytes match |
| `20261205233000_recommended_assignment_only_if_empty` | `20261205233812` | Recorded bytes match |
| `20261207040000_admin_menu_support_snapshot` | `20261207040046` | Recorded bytes match |
| `20261207043000_admin_operations_support_snapshot` | `20261207042639` | Recorded bytes match |
| `20261207044000_admin_guest_support_snapshot` | `20261207042858` | Recorded bytes match |
| `20261207050500_admin_ar_support_snapshot` | `20261207045722` | Recorded bytes match |
| `20261207063000_admin_catalog_coverage` | `20261207062637` | Recorded bytes match |
| `20261207073000_admin_guest_activity` | `20261207072822` | Recorded bytes match |
| `20261207184000_admin_attention_queue` | `20261207183823` | Recorded bytes match |
| `20261207190000_admin_catalog_review` | `20261207184907` | Recorded bytes match |
| `20261207192500_listing_report_inbox` | `20261207190012` | Recorded bytes match |
| `20261207195000_listing_moderation` | `20261207195724` | Recorded bytes match |
| `20261207201500_admin_order_value` | `20261207200013` | Recorded bytes match |
| `20261208043000_admin_package_drafts` | `20261207232751` | Recorded bytes match |
| `20261208044500_table_water_options` | `20261207232854` | Recorded bytes match |
| No repository file | `20261112113526` | Existing staging-only schema baseline |
| No repository file | `20261112113705` | Existing staging-only pg_cron enablement |

## Repository bootstrap prerequisite

The first tracked migration is `20261107211332_private_model_delivery`. It assumes that the application restaurants, memberships, and menu-items tables already exist, and that the `models` bucket is available. The exact repository tree has no preceding application schema migration or Supabase seed/config file. Staging's separately registered baseline was checked in place: its recorded DDL defines those three tables and already mentions the signed-model policy, immutable public-code trigger, and owner-analytics routine. These signals explain why replaying the repository folder alone into an empty standard project is not a defined bootstrap, and why prepending the hosted baseline may duplicate already included objects. No baseline SQL was exported or added to the repository.

Before clean replay, agree an inspectable, data-free pre-migration baseline or another reproducible supported bootstrap. Preserve the current migrations and use a throwaway target to verify starting schema and final catalog. Do not copy an arbitrary hosted snapshot or prepend it merely to make migration numbers line up.

## Still required for the release gate

Do not run repair, replay, or destructive changes against hosted staging or production based on this ledger. Full structural catalog equivalence, a clean migration replay from independently defined starting conditions, and forward-compatibility testing require a disposable authorized Supabase environment with the necessary extensions and Auth/Storage services. Only then decide whether the documentation needs any additional baseline mapping. The synthetic backup drill and the runtime tests are separate from this check.

Reference: [Supabase database migration guidance](https://supabase.com/docs/guides/deployment/database-migrations).
