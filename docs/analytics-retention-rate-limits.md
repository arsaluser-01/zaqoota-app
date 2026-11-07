# Revised analytics retention and basic abuse controls

## Revised proposal — 8 November 2026 (not deployed)

This section supersedes the earlier 90-day proposal below. Per the owner's latest instruction: retain new detailed events for **12 calendar months**; preserve long-term daily summaries and a monthly rollup; expire new media-rate counters after **24 hours**; run daily at **07:00 Asia/Karachi**; preserve all pre-existing detail/counter rows; make the initial **240 events/restaurant/minute** cap configurable; and record dropped events. The revised SQL is pushed for explicit approval, not deployment.

The private settings row permits a cap of 1..100000. Atomic minute counters bound both legacy/new RPC inserts. A private daily summary table counts recorded and dropped events by UTC date, restaurant and event type; the invoker-security monthly view sums those persistent daily rows. Existing detail is backfilled into summaries without editing or deleting it. No diner identity, table label, item detail, IP, token or signed URL is added to summaries. Summaries are not age-pruned, but remain tied to the restaurant's lifecycle through its foreign key. Above-cap event attempts increment dropped counts without inserting detailed rows.

The installation boundary protects every existing event ID and media-counter minute, including the bootstrap minute. Only new detail beyond that boundary becomes eligible for deletion after 12 months. New media-rate and minute counters become eligible after 24 hours and are removed by the next daily cleanup; actual age can therefore approach 48 hours. Only this job's own run history is pruned after seven days.

Operator configuration and monitoring (private schema; not browser APIs):

```sql
update zaqoota_analytics.settings set events_per_restaurant_per_minute=240 where singleton;
select restaurant_id,day,event_type,recorded_events,dropped_events,
 round(100.0*dropped_events/nullif(recorded_events+dropped_events,0),2) as drop_percent
from zaqoota_analytics.daily_event_summaries
where day >= (now() at time zone 'UTC')::date-7
order by day desc,dropped_events desc;
select * from zaqoota_analytics.monthly_event_summaries order by month desc;
```

After approval, verify configurable limits, recorded/drop counts, independent tenants/minutes, 12-month detail expiry, retained daily/monthly summaries, legacy-row protection, private-role access and actual cron execution. Application events are append-only; privileged historical edits need corresponding summary reconciliation. The revised migration has not been applied or dynamically verified. Future expired detail cannot be reconstructed from aggregates without a backup.

## Superseded initial proposal (historical context only)

**Deployment pending explicit approval.** Automatic approval review rejected applying this migration because it adds a persistent insert trigger, enables pg_cron and schedules deletion of future analytics. No quota/retention schema or job was installed. An attempted quota probe consequently found the unchanged 245-row behavior, then rolled back; it is not a passing verification. Run the cap/retention and scheduling checks only after an approved deployment. The existing dataset remains protected by the proposed boundary, but deletion of future expired records is irreversible without a separate backup.

The existing anonymous event RPCs remain usable; a database insert trigger caps both legacy and new paths at 240 recorded events per restaurant per minute. The counter is atomic and keyed by restaurant/minute, with no diner identity/IP added. Above the cap, analytics rows are dropped without failing menu browsing. This is a basic volume bound, not an anti-bot guarantee; distributed attacks or starvation of a restaurant's metrics still require gateway-level controls.

Pilot defaults for newly collected data: menu events 90 days, hashed-IP gallery/model rate counters 24 hours, and minute-level event counters until daily maintenance removes buckets older than two minutes. A private retention boundary protects every event ID and minute bucket existing when the migration runs. **Existing data is not deleted.** A legacy-data export/retention decision remains necessary rather than silently destroying the current dataset.

Daily maintenance runs at 02:00 UTC (07:00 Asia/Karachi) through a narrowly named pg_cron job; only that job's run history is pruned after seven days. The private schema is not exposed to the browser, RLS is enabled on internal tables, and client roles cannot call its functions. The service-role maintenance function is invoker-only and does not grant extra client privileges. Check actual cron execution history after the first scheduled run; installing a schedule alone is not proof it ran.

Gallery/model handlers still hash the gateway-provided IP using SHA-256 for their existing request quota. This is pseudonymous, not anonymous: unsalted hashes can be guessed, and forwarded-IP trust must be checked at the deployed gateway. A keyed/rotating fingerprint or gateway rate limiter remains a follow-up; do not claim full abuse prevention or anonymity. No passwords, access tokens, signed URLs, or precise location are added to analytics.

Rollback: unschedule only `zaqoota-analytics-maintenance`, drop only `menu_events_basic_rate_limit`, and keep the private boundary/counter tables until any new data is exported or intentionally removed. Do not remove pg_cron if other jobs/extensions now depend on it. Restore legacy helper definitions from the captured baseline if separately required; this migration does not replace application RPCs.
