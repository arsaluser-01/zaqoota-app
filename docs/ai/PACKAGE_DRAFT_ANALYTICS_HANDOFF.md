# Package draft Analytics proposal

Exact protected staging base: `626b15944f839428547a0dea8c03faf6909a7005` (#285).

Admin Package Drafts now presents one Analytics selector: **None** for Menu, **Limited** for Service (Analytics Overview only), and **Full** for Growth (all Analytics tabs). The legacy checkbox is excluded from the editable checklist and feature counts. A version with no explicit level shows an unspecified level plus its historical checkbox or boolean state when available. No level is inferred from a package name or boolean. Reusing the latest draft restores its saved level and photo proposal. Comparison and history render Analytics separately from feature checkboxes.

The catalog returns extra optional Analytics fields. The new v4 draft RPC stores `proposed_analytics_level` as draft metadata, rejects invalid levels and rejects a simultaneous explicit level and legacy Analytics checklist flag. An unspecified level can retain the historical checkbox value. Old v2 and v3 RPCs and request receipts are left intact. V4 retains MFA, exact request replay and stale-base conflict behavior, photo limits, AR fields, and unpublished-only writes. No current access, assigned version, Owner runtime, billing, Storage or photo enforcement changes.

Apply the draft migration before releasing the updated Admin bundle during a separately authorized rollout. The SQL fixture exercises all levels, malformed input, legacy history and receipts, same-request replay, stale base and MFA with PGlite. The local real-component check exercises the one-dropdown form, previous/current comparison, restored latest values, history and a lost-response retry using synthetic RPC data. Hosted migration, full repository CI and protected signed-in Admin remain outside local acceptance.
