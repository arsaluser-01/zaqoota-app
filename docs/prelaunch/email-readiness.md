# Authentication email readiness — configuration pending approval

The audited project uses Supabase's default mail sender. It is restricted to project-team recipients and two messages/hour; it is unsuitable for paying restaurant onboarding. No SMTP, Auth URL, DNS or billing settings were changed.

## Lowest-cost initial choice

Resend Free: $0, 3,000 messages/month, at most 100/day. A verified sending domain is required for ordinary external recipients. The restricted testing sender is not a production workaround. Resend Pro starts at $20/month for 50,000 messages. Domain registration/renewal is additional and depends on the chosen domain. Prices checked 2026-11-12: https://resend.com/pricing.md and https://supabase.com/docs/guides/auth/auth-smtp . Recheck before purchase.

For 3–5 restaurants, start with the free allowance after verifying a domain the business controls. Do not introduce a paid plan automatically. Set appropriate Supabase Auth mail limits as part of an approved rollout; provider quota alone does not prevent reset/confirmation abuse.

## Proposed approved rollout

1. User chooses/owns a domain and approves its sender DNS records. Verify the sender in the chosen provider. Keep provider credentials server-side; never use VITE variables or commit them.
2. User separately approves custom SMTP settings and sender identity in Supabase. Store the previous settings securely for rollback. Do not disable email confirmation or weaken recovery checks.
3. Preserve the Vercel production Site URL and existing exact redirects. Review exact `/owner` and `/reset-password` callbacks before approving any new Cloudflare preview origin. Avoid wildcard preview allowlists. SMTP configuration does not itself fix missing redirect entries.
4. Send a limited confirmation/reset test to a controlled external, non-project-team mailbox. User confirms delivery/inbox placement, correct production callback, successful password entry and sign-in. Never collect passwords or recovery links in chat. Test expired/used links and check provider delivery logs without exposing tokens.
5. Check authentication from the Cloudflare test origin, while preserving Vercel fallback. Record actual mail delivery and device results. A previous successful team-mailbox reset does not validate external delivery.

If delivery fails, inspect provider verification, SMTP logs, rate limits and exact callback configuration. Roll back only the approved setting changes; do not remove confirmation requirements.
