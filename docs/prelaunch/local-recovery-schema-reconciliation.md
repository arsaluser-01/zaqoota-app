# Local recovery: staging schema reconciliation

**Status: investigation evidence, not an executable migration or restore pass.** Reference: protected staging source `cac0b3eabbacee086f9e88063af3b10843be60fd`. No hosted backup, customer rows, keys, or database writes were used.

## Inputs and ordering

- The old workstation baseline matches the first staging migration (MD5 `754e24f85357e0db2f87696fa7b55ea9`; 68,011 characters). Treat it as a source for review, not a script to run. It contains two settings inserts and depends on managed Storage and Auth objects. Do not use the values of the two inserts in a local rehearsal.
- The staging-only second item enables pg_cron. For an offline rehearsal, separately review extension dependencies and never register staging jobs, callbacks, or schedules. Mark intentionally omitted platform behavior outside the parity proof.
- Below are all 31 shared migration names in **recorded staging order**. Applying the repository timestamps in sorted order is not equivalent. The three other pinned source files are `private_model_delivery`, `immutable_restaurant_public_codes`, and `owner_analytics`; verify their current objects individually against the reviewed starting schema rather than replaying all three blindly.

| Staging version | Pinned repository filename | Comparison |
| --- | --- | --- |
| 20261112113732 | `20261112103744_traffic_ingestion.sql` | outer whitespace / CRLF |
| 20261112113839 | `20261112104646_media_authorization_fairness.sql` | outer whitespace / CRLF |
| 20261112174331 | `20261112161559_admin_portal_foundation.sql` | outer whitespace / CRLF |
| 20261112174345 | `20261112172019_admin_subscriptions.sql` | outer whitespace / CRLF |
| 20261113043911 | `20261113042317_admin_operations_reporting.sql` | outer whitespace / CRLF |
| 20261127212016 | `20261125204902_staff_service_requests.sql` | outer whitespace / CRLF |
| 20261127212039 | `20261125212702_whatsapp_ordering.sql` | outer whitespace / CRLF |
| 20261127212050 | `20261125215105_ai_menu_import.sql` | outer whitespace / CRLF |
| 20261127212057 | `20261125220441_menu_offers.sql` | outer whitespace / CRLF |
| 20261127212104 | `20261125222022_smart_upselling.sql` | outer whitespace / CRLF |
| 20261127212111 | `20261126225001_multilingual_menus.sql` | outer whitespace / CRLF |
| 20261127212119 | `20261126225625_customer_feedback.sql` | outer whitespace / CRLF |
| 20261127212126 | `20261126230631_loyalty_rewards.sql` | outer whitespace / CRLF |
| 20261128104357 | `20261128173000_staff_roles_and_menu_permissions.sql` | outer transaction |
| 20261128104416 | `20261128174000_preview_demo_entitlement.sql` | outer transaction |
| 20261129112240 | `20261129112240_central_table_orders.sql` | outer whitespace / CRLF |
| 20261129113535 | `20261129113535_retain_base_dish_price.sql` | outer whitespace / CRLF |
| 20261129124244 | `20261129124244_dish_options_and_structured_menu_import.sql` | exact |
| 20261129221043 | `20261130100000_staff_assisted_ordering.sql` | outer whitespace / CRLF |
| 20261129232646 | `20261129232646_staff_dispatch_profiles.sql` | equivalent parentheses |
| 20261130082254 | `20261130123000_staff_visual_catalog.sql` | outer whitespace / CRLF |
| 20261130082307 | `20261130130000_staff_shift_assignments.sql` | outer whitespace / CRLF |
| 20261130100553 | `20261130100553_staff_order_preparation_notes.sql` | outer whitespace / CRLF |
| 20261130101111 | `20261130101111_staff_order_attribution_name.sql` | outer whitespace / CRLF |
| 20261130101605 | `20261130101605_fix_staff_order_note_batch_scope.sql` | outer whitespace / CRLF |
| 20261130183024 | `20261130232543_customer_loyalty_history.sql` | comments |
| 20261130194607 | `20261201125500_optional_customer_accounts.sql` | outer whitespace / CRLF |
| 20261130201858 | `20261201132000_consume_duplicate_loyalty_code.sql` | outer whitespace / CRLF |
| 20261130214823 | `20261201180000_owner_operations_analytics.sql` | historical body differs; final live body matches |
| 20261130221859 | `20261201200000_owner_operations_analytics_status_breakdown.sql` | outer whitespace / CRLF |
| 20261204141314 | `20261204141314_keep_open_table_orders_in_staff_queue.sql` | exact |

The 31 matches by name consist of two byte-for-byte matches, 24 matches after removing CR and outer whitespace, and five differences narrowed as shown. The owner analytics body was compared with the current routine catalog, not inferred from migration labels. The parentheses change groups an existing AND before OR without changing PostgreSQL operator precedence. These are not proofs of current grants, policies, or schema replay.

## Local replay checklist

1. Use the collision checker in this draft and a fresh disposable environment that cannot contact the hosted projects. Do not reuse an existing source/target container or modify the working checkout. Provision stock Auth/Storage schemas with the actual pinned local Supabase services, not hand-written Auth or Storage substitutes.
2. Review a sanitized baseline before bootstrap. Keep app schema and intended permissions, remove original settings values, and introduce only clearly labelled synthetic values when required. A static top-level scan of the pinned files found scheduler registration, billing test/configuration and legacy-data backfills, traffic and menu-import defaults, and procedural setup blocks. Review all such statements, including executable function/trigger bodies used during the replay. Do not run a cron registration in the rehearsal or expose external paths or endpoints. Do not treat the static scan as an execution safety proof.
3. Recreate and compare the app catalog before seeding any synthetic fixtures. The staging read-only checkpoint has **12 app schemas, 59 base tables, and one view**, excluding managed schemas. Counts are a smoke check only. Compare relevant relation/column definitions, constraints, indexes, triggers, routine bodies and signatures, ownership/grants, row-security flags and policies, and dedicated Storage bucket policies. Report each unexplained difference as a blocker.
4. Only after review, exercise synthetic Auth sign-in and an actual file upload/retrieval after backup and restore to a fresh, separate target. Record evidence for both outcomes and for cleanup. The earlier isolated PostgreSQL archive/restore did not test these services.

### Catalog smoke-check reference

| Schema | Base tables | Views | Routines | Table policies |
| --- | ---: | ---: | ---: | ---: |
| `public` | 14 | 0 | 95 | 16 |
| `zaqoota_analytics` | 4 | 1 | 2 | 0 |
| `zaqoota_billing` | 11 | 0 | 19 | 0 |
| `zaqoota_feedback` | 2 | 0 | 1 | 0 |
| `zaqoota_loyalty` | 3 | 0 | 3 | 0 |
| `zaqoota_menu_import` | 3 | 0 | 3 | 0 |
| `zaqoota_offers` | 1 | 0 | 3 | 0 |
| `zaqoota_ordering` | 1 | 0 | 1 | 0 |
| `zaqoota_orders` | 6 | 0 | 5 | 0 |
| `zaqoota_recommendations` | 1 | 0 | 2 | 0 |
| `zaqoota_service` | 8 | 0 | 9 | 0 |
| `zaqoota_traffic` | 5 | 0 | 3 | 0 |
