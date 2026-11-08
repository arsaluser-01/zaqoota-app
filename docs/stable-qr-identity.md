# Stable QR identity

QR generation and owner share links now use the stable address supplied for this project, `https://zaqoota-app.vercel.app`, instead of the current dashboard origin. An optional `VITE_PUBLIC_MENU_ORIGIN` HTTPS root origin can replace it when the owner chooses a custom domain. Configure it in hosting; do not commit environment files. The helper rejects localhost, `run.app`, branch-preview origins, credentials, paths and query/hash suffixes, falling back to the known stable address.

The database trigger rejects changes to existing `restaurants.public_code` values. Inserts still get the current random code default; names, slugs, menu content and publication remain editable. Existing codes and printed URLs are preserved. Rollback only this trigger/function if operationally required; changing a code after rollback will break previously printed links.

The stable Vercel domain is verified as reachable, not a claim that a custom domain has been purchased or a printed QR scanned on physical devices. Confirm the chosen domain, TLS and the restaurant/table on real Android/iPhone scans before printing a pilot batch.
