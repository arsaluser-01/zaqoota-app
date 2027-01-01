# Launch plan: one friendly restaurant

Written 31 December 2026. A plan, not permission: every step marked **Approval** needs the founder's yes when its turn comes.

**Goal:** one restaurant takes real dine-in orders by table QR. The guest orders, the manager confirms and tells the kitchen, the owner manages the menu. Money is taken at the restaurant's own till.

**Position:** the code is tested locally, but the live site still runs an older version. Launch on the day gate 5 passes, not on a fixed date.

## What was checked on 31 December (read-only)

| Item | Found |
|---|---|
| Production database | 27 updates applied; 66 waiting |
| Staging database | 3 updates waiting: `20261229120000`, `20261231120000`, `20261231130000` |
| Supabase plan | Free: no automatic backups, idle projects can pause, two-project limit already used |
| Last verified backup | 13 November 2026; too old for this release |
| Production server functions | Visit counting is older than the code; AI menu import is not installed; two leftover test functions |
| Live site | Both hosting addresses still show the old Zaqoota version |
| Domain | `daavaro.com` is registered, uses Cloudflare DNS and Hostinger mail, and shows a "Coming soon" page |
| Sign-up email | Confirmation is already required on production; no Daavaro sender is recorded |

## Decisions

1. **Web address.** Decided: `daavaro.com`. `davaro.com` (one "a" fewer) is an unrelated 2006 registration; never print it.
2. **Hosting.** Decided: Hostinger for the website, domain, DNS and mailbox; Cloudflare is no longer used for the new site. DNS is still on Cloudflare today, so its records move to Hostinger first (gate 4). Keep the old Vercel address working for QR codes already handed out.
3. **Email.** Decided: Resend, connected to Supabase sign-in. The Hostinger mailbox stays for reading and replying.
4. **Staging.** Decided: retired. Checked 31 December: its structure and AI import function are fully in `main`, and its three real 3D files are already on production. Only sample menus and pictures remain. Paused on 1 January 2027, not deleted; it can be restored for one year. The free slot is unused.
5. **Supabase plan.** Decided: stay on Free for now. No backup before the release (founder, 1 January 2027: no data there is worth keeping). From the first real restaurant on, take one by hand after each service day, database and uploaded files ([steps](PRODUCTION_BACKUP.md)). Free allows 5 GB of downloads a month and the largest 3D file is 43 MB, so launch without 3D or with small models only. Upgrade for a second restaurant, wider 3D use, or when losing a day of orders is unacceptable.
6. **Restaurant.** Open: name, manager, owner, table count, approved menu and prices, tax rule, support contact.

## Gate 1: code ready for the domain

- Merge the branch that adds the web hosting rule and makes `daavaro.com` the default QR address.

Pass: `main` checks pass on the exact commit meant for launch.

## Gate 2: real phones on production, before any restaurant opens

Run after gate 5, using the demo restaurant only. No real restaurant is invited until this passes. One Android and one iPhone, one of them modest, on restaurant-like Wi-Fi and on mobile data, using made-up orders.

- Guest: scan a table QR, order with sizes and a note, see Sent, Confirmed, Served.
- A second phone at the same table is refused with a reason; the manager uses "Allow a new phone".
- Change a price while a cart is open; the guest is asked to agree.
- Lose the connection while sending; "Check my order" shows one order, not two.
- Manager: confirm, serve, cancel, bill, payment, close the visit. Alerts work with the manager's screen open.
- Owner: edit a dish, photo and price; hide a dish; read the order in reports.
- Print one QR at actual size and scan it. Any 3D dish shown at launch is tried on both phones; otherwise leave 3D off.

Pass: no lost, doubled or wrongly priced order, and no wrong total.

## Gate 3: practise the updates

Done on 1 January 2027, without a backup by founder decision (nothing on production today is worth keeping). Production was compared read-only with the code: its structure matches exactly, apart from the old `menu-assets` file area. All 66 updates then applied in order to a local copy with production's exact functions, similar made-up data and its permission defaults, and ended in the tested structure. Nothing was removed from restaurants, dishes, models or promotions.

Eight of the 66 need Windows line endings; with plain endings the run stops partway. Follow the [baseline](../../supabase/baseline/README.md); a blind `db push` will not work.

Not covered: Supabase's own services were simplified, and the run did not use production's real rows.

The [release command](PRODUCTION_UPDATE.md) applies all 66 as one change, all or none, and has a trial that undoes itself.

The trial passed on production on 1 January 2027 and was undone. Repeat it if any update file changes before the release.

## Gate 4: production settings

Each is an **Approval**; the founder enters secrets directly, never in chat or Git.

- DNS: list every current Cloudflare record, recreate the needed ones in Hostinger (mail MX, SPF, DKIM and DMARC included), then change the nameservers. Check that the mailbox still sends and receives.
- Hosting: `daavaro.com` on Hostinger, with HTTPS. Upload the contents of `dist`, including the hidden `.htaccess`, at gate 5 and not before. Check that `/m/<code>` and `/owner` open directly.
- Anyone who can change files on that hosting can change the sign-in page. Limit who has access and turn on two-step sign-in there.
- Supabase sign-in addresses for the new domain, including `/owner` and `/reset-password`.
- Email: add the domain in Resend, copy its DNS records into Hostinger without removing the mailbox records, then enter the Resend SMTP details in Supabase and raise its hourly email limit. Test confirmation, password reset and guest sign-in link with an outside mailbox.
- Confirm the server's trusted visitor-address setting and its secret of at least 32 characters.
- Sentry project and `VITE_SENTRY_DSN`, so crashes are reported.
- One named operator account with two-step sign-in.
- Use Supabase's newer publishable key in the website build; the older `anon` key is being retired in early 2027.
- Set the minimum password length to 10 in Supabase sign-in settings, to match the app.
- Privacy page: founder-approved text with a working contact address. Ask a lawyer to read it.
- An outside uptime check on `daavaro.com` that alerts the founder.

Pass: a new owner outside the team can confirm an email, sign in and reset a password.

## Gate 5: release

One **Approval** naming the exact commit, in a quiet hour with the restaurant closed:

1. Record what is live now. The release command checks the structure itself.
2. Apply the 66 updates with the [release command](PRODUCTION_UPDATE.md): all or none.
3. Deploy the matching server functions, then the website on `daavaro.com`. Update or redirect the old addresses in the same window.
4. Check that `/release.json` shows the approved commit and that the security headers arrive. Open every 3D dish once. Check the old demo menu, owner sign-in, one test order from scan to closed visit, and that one restaurant cannot open another's data.
5. **Approval:** load the [sample menu](../sample-menu/menu.json) into the production demo restaurant, so there is a full menu to show. Real restaurants are not touched.
6. Remove leftover test functions and any old waiter logins.

Stop and do not open if a check fails. The old website may not work with the updated database, and there is no backup, so after the updates are saved the only recovery is a fix forward. If that fails, build a new project from the code; restaurants, accounts and uploaded files there now would be lost.

## Gate 6: first restaurant

Start only after gate 2 has passed.

- Operator creates the package agreement; owner adds and approves the full menu.
- Print QR codes for a few tables first and scan every one.
- Show the manager confirm, serve, cancel, bill, close and "Allow a new phone".
- Keep paper menus on hand. If the app fails, staff take orders by hand and hide the QR codes.
- First service: someone from Daavaro present, a few tables only. Compare app orders with the till at closing.
- Add the remaining tables after two clean services.

## Not needed for the first restaurant

AI menu import, online payment, a kitchen screen, scheduled off-site backups beyond the daily ones, automatic billing, table AR on every dish, and small wording fixes.
