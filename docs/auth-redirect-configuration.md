# Auth redirect correction and verification

Observed in the testing project's dashboard on 8 November 2026:

- Email provider enabled; new signup enabled; email confirmation enabled.
- Secure email change enabled. Secure password change / current-password requirement were disabled. These were inspected, not changed.
- Leaked-password protection disabled and marked Pro-only. The organization is on Free. No billing change or upgrade was made.
- Site URL still points to `https://ais-dev-nd5gc67i6qjcvyu2ovmhrp-852035681189.asia-east1.run.app`.
- Redirect allowlist contains only that AI Studio host's `/reset-password` and `https://zaqoota-app.pages.dev/reset-password`. Current Vercel confirmation/recovery URLs and local development callbacks are missing.

## Prepared correction (approval pending)

Set Site URL to `https://zaqoota-app.vercel.app` and add these exact URLs, preserving both existing entries:

```text
https://zaqoota-app.vercel.app/owner
https://zaqoota-app.vercel.app/reset-password
http://localhost:3000/owner
http://localhost:3000/reset-password
```

The frontend already requests `/owner` for signup confirmation and `/reset-password` for recovery on its current origin. This corrects provider configuration, without changing credentials, disabling confirmation, widening wildcard redirects, or altering the account workflow. Existing old links remain permitted during transition.

Rollback: restore the old Site URL above and remove only the four new entries, leaving the two original reset URLs intact. Record the observed saved state after any change.

Real confirmed fixture accounts successfully signed in and performed authorized operations; cross-restaurant operations were denied. That does not prove signup confirmation email or recovery-message delivery. SMTP/deliverability and real email-click flows require a controlled mailbox and remain unverified. No test messages were sent to actual users. Password requirements should be checked as settings, not inferred from frontend minimums; the dashboard's minimum-length control was redacted in the inspection tool and was not changed blindly.

Reference: [Supabase redirect URLs](https://supabase.com/docs/guides/auth/redirect-urls), [password protection and plan limits](https://supabase.com/docs/guides/auth/password-security).
