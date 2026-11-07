# Table-label analytics

Deploy the migration before the frontend. New clients call `log_menu_event` with bounded text context. UUID and label lookups are constrained to the published restaurant; free-form QR labels such as `4` are stored in `menu_events.table_label` with a null managed `table_id`. These labels are untrusted analytics context, not verified seating or order authorization. No online ordering is introduced. The legacy UUID-only RPC is retained for old clients.

Verify with isolated fixtures: a label `4` creates an event, a managed table UUID resolves within its own restaurant, foreign item IDs and hidden dishes do not create events, and unsigned-in clients cannot read the event table. Optional analytics failures do not block menus. On rollback, restore the old frontend and retain the new nullable column so no recorded data is lost; remove the new function only after new clients are no longer in use.
