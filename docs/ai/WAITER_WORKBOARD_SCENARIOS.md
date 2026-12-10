# Waiter workflow: acceptance and exception scenarios
Current UI candidate organizes existing states and fixes handed-over task actions. Suggested workload/capacity policy is planned, not enforced by this patch. No deployed changes.

| Scenario | Expected result |
| --- | --- |
| Rush: two guests submit together on the same table, plus an older order elsewhere | Keep both batches; one table card, both acknowledgments visible. Do not merge receipts. |
| A table has one confirmed batch and another new batch | Show under New orders; never hide behind the confirmed batch. |
| A waiter covered two tables, both served; another waiter is actively helping a diner | Count active tasks separately from assigned tables; served tables do not make a waiter busy. Recommend free staff, not necessarily the fewest table assignments. |
| Kitchen backlog, five confirmed orders, no “ready” signal | Show Confirmed, not served. Do not call food ready or reserve waiter capacity for the entire cook. |
| New order arrives when everybody is carrying out quick requests | Show it above normal waiting items; suggestions after presence and active-work checks. Do not auto-drop an accepted service request. |
| Mixed urgent issue, new order, routine water | Existing overdue/critical or escalated context stays prominent. For future dispatch, recommend critical help then new orders then routine requests, with aging so water cannot starve. Do not infer an emergency from ordinary “Ask assistance.” |
| Accepted formal assistance while quick work is queued | Planned policy: one accepted full-attention task blocks another while active. Quick pending tasks stay visible to other waiters; no global cap based on table count. |
| Bill request and new order on the same table | Keep both controls on the same card; prioritize new acknowledgement except a flagged bill needs its own clear warning. Never mark as paid from a request. |
| POS mismatch | Flag needs manager review; prevent payment confirmation until reviewed. Does not require waiter to invent an amount. |
| Waiter goes on break after accepting service | Keep original acceptance in history, flag manager handover, let replacement finish assigned work. |
| Last available waiter goes off shift | Do not silently assign to someone off shift. Manager can see uncovered work; waiter's screen shouldn't suggest they can take things. |
| Two waiters claim a cover table at once | Only first successful server claim wins. Winner sees details, loser gets already-covered state and refreshed list. |
| Shared claimant serves and closes before another guest scans | New guest/claimant must not see prior bill; late stamp remains scoped to the responsible waiter or manager. |
| Waiter loses network right after taking a table | Preserve current view with stale label and check server queue before retry. No optimistic paid/claimed state. |
| Waiter is on the cancellation/confirm control when a card moves after polling | Preserve focus or restore to the same card/section, not the page top. |
| One waiter during a rush | Let manager see overload. Recommend one full-attention task or up to two quick tasks, not a cap that makes new orders invisible. Review timing thresholds on real service data before enforcing. |

Local UI evidence: current Waiter workspace components (live API replaced with fixture) passed 320px light, 390px light and 390px dark Chromium checks. The mixed-batch card appeared once with its unacknowledged batch visible; separate escalation, service, checkout and served/waiting lanes had text labels and passed text contrast checks. An accepted request handed to a new waiter now offers the completion button, matching existing server authorization. Tabs, IDs and status messages remain explicit rather than relying on color. Current browser code does not assert a real notification or kitchen-ready event.

Release follow-up: an uncovered table with only served orders stays out of Needs a waiter until it has an active bill or service request. The list distinguishes new orders, confirmed orders, bills, new service, and manager handovers. New orders show first among claimable tables; no automatic workload assignment or hard capacity limits. Covered waiters can still see their served visits.
