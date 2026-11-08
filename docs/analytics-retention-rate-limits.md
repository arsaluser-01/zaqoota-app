# Revised analytics retention and basic abuse controls

## Approved and deployed — 8 November 2026

The owner explicitly approved this revised policy: retain new detailed events for **12 calendar months**; preserve long-term daily summaries and a monthly rollup; expire new media-rate counters after **24 hours**; run daily at **07:00 Asia/Karachi**; preserve all pre-existing detail/counter rows; make the initial **240 events/restaurant/minute** cap configurable; and record dropped events. The revised migration is installed in the testing project.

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

Rollback-only SQL fixtures verified: the default cap records 240 of 245 attempts and counts five drops; setting a second restaurant's cap to three records three of five and counts two drops; expired new detail is pruned after 12 months while protected legacy detail and all daily/monthly counts remain. Private-role checks deny client schema/function access. All fixtures and the temporary cap change rolled back. All 927 pre-existing events remain, and both backfilled summary totals are 927. See `analytics-retention-verification.json`.

The daily job is active with schedule `0 2 * * *`, but its first scheduled execution and actual 24-hour counter cleanup have not yet been observed. Application events are append-only; privileged historical edits need corresponding summary reconciliation. Future expired detail cannot be reconstructed from aggregates without a backup.

## Deployment status and limits

Automatic review rejected the original proposal; it was not installed. The owner revised it to the policy above and explicitly approved deployment. Two expired Supabase deployment confirmations caused no changes; a later confirmation completed successfully. The earlier pre-install probe is not used as passing evidence; the post-install rollback-only verification above is authoritative.

The cap bounds stored analytics volume; it is not anti-bot protection and an attacker may consume a restaurant's allowance. The media endpoints still use a pseudonymous, unsalted SHA-256 IP fingerprint; rotating keyed fingerprints and trusted-gateway handling remain follow-ups. Do not describe those hashes as anonymous or claim complete abuse prevention.

## Rollback

Unschedule only `zaqoota-analytics-maintenance`, drop only `menu_events_basic_rate_limit`, and retain boundary/settings/summary tables until their contents are explicitly exported or disposed of. Do not remove pg_cron if other jobs depend on it. Backups are required to recover deleted detailed records; daily/monthly summaries preserve counts, not their original detail.
