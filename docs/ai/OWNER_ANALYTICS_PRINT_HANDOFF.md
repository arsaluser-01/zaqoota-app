# Owner analytics report-only print

Base: protected staging merge #290, 08c408bafe31df16f8d26e6dd9686678a9617d35. Founder liked analytics UI but Print printed the entire dashboard.

- The existing Print action snapshots only the rendered, authorized current report, with Daavaro branding, restaurant name, report name, selected PKT date range, generated time, comparison and partial-day labels.
- No extra fetch or permission changes. Report totals and charts remain scoped; paginated detail rows, visible ranking groups, selected filters and expanded order rows reflect the current view only. Explicit print scope avoids implying full-history export. Loading/error details remain marked incomplete.
- Print stylesheet excludes dashboard navigation and actions, renders light paper, keeps chart/card units together where feasible and repeats table headers. Static chart controls retain values. After-print cleanup restores normal dashboard printing.
- Existing screen layouts and all 17 report paths remain unchanged. Synthetic mounted report actions exercised all 17 through the actual Print button. Native printer/PDF layout using the hosted signed-in app is still to be verified.
- No migration, data mutation, production deployment, package change or subscription change. Exact Application/Handoff CI and founder approval are required before protected staging deployment.
