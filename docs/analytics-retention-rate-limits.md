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

## Deployment status and limits

Automatic approval review rejected the original migration because it would add a persistent trigger and scheduled deletion. Nothing from that proposal was installed. The owner requested this revised policy and a further approval step; no quota schema or cron job has been deployed. The earlier probe ran against unchanged behavior and rolled back, so it is not a passing retention test.

The cap bounds stored analytics volume; it is not anti-bot protection and an attacker may consume a restaurant's allowance. The media endpoints still use a pseudonymous, unsalted SHA-256 IP fingerprint; rotating keyed fingerprints and trusted-gateway handling remain follow-ups. Do not describe those hashes as anonymous or claim complete abuse prevention.

## Rollback

Unschedule only `zaqoota-analytics-maintenance`, drop only `menu_events_basic_rate_limit`, and retain boundary/settings/summary tables until their contents are explicitly exported or disposed of. Do not remove pg_cron if other jobs depend on it. Backups are required to recover deleted detailed records; daily/monthly summaries preserve counts, not their original detail.
