# Zaqoota restaurant pilot handoff

## Demonstrate in two minutes

Open https://zaqoota-app.vercel.app/m/6182f307 or scan the accompanying QR. This is the existing demonstration menu; restaurant approval of its content has not been recorded.

1. Show the restaurant identity, categories, dish photos and visible prices. Search for a dish.
2. Open a dish and explain its ingredients, portion information and availability where entered.
3. Optionally show inline 3D and table AR on a phone where it works. Say that appearance and scale are previews, not a guarantee of the served portion.
4. Add items to the local selection and show the estimated total. **Nothing is sent to the restaurant. The diner shows the selection to staff and places the order with them.**
5. Explain that the owner can maintain prices, photos and availability through https://zaqoota-app.vercel.app/owner. Demonstrate using the owner's own account; never ask them to give a salesperson their password.

Suggested introduction: “Zaqoota gives your restaurant a QR menu that customers can browse without installing an app. You can update the menu, and selected dishes can include an optional 3D preview. We would like to run a small pilot and learn what works for your staff and customers.”

## Agree before onboarding

- Restaurant/branch name, authorized owner contact, currency, and the manager responsible for keeping the menu current.
- Approved dish names, actual prices, availability, descriptions and any ingredient/allergen claims. Use restaurant-supplied facts; do not infer them from photos or models.
- Permission to use logos, photos and model assets. Start with photos and only a few approved 3D dishes.
- Whether QR codes are shared for the restaurant or have table labels. Labels give context; they do not send orders.
- Agreed pilot duration, support contact and commercial terms. No prices, service guarantees or sales-uplift claims are preapproved by this guide.
- Confirmation that this pilot is a menu and local selection tool. Ordering, payments, staff notifications and POS integration are outside the current offer.

## Onboard with the owner

1. The owner signs in or creates an account, then creates/selects the correct restaurant.
2. Add branding, categories, dishes, prices and cover photos. Check the customer preview before publishing.
3. Have the owner approve the full menu. Confirm publish/draft and availability changes work on the customer page. Restore any temporary test changes before opening to diners.
4. Test their price/availability update, photo upload and password recovery. Passwords and reset links remain with the owner.
5. Generate the restaurant's own QR through the owner dashboard. **Do not reuse the sample restaurant code `6182f307` for another restaurant.**
6. Scan on the actual phones and restaurant Wi-Fi/mobile data. Refresh the menu and a direct dish link. Verify each advertised AR dish on the target phone.
7. Give staff a short explanation of the local selection handoff and a way to report incorrect content or technical problems.

## Launch decision

Start with one restaurant and a small verified menu. Launch only when the owner has approved content, the QR opens the correct published menu, routine owner updates work, recovery works, and hosting is suitable for commercial use. Keep a physical menu available during the pilot.

The current stable address is `zaqoota-app.vercel.app`; no custom domain is attached. Use temporary pilot materials now. Decide the owned domain before bulk permanent printing and regenerate QR materials when that address changes.

The Vercel account was observed on Hobby. A commercial plan is required before commercial restaurant operation. No billing change has been made. The operator must complete that account decision; buying a domain alone does not change hosting eligibility.

## Support and rollback

- If 3D fails, use photos and continue browsing. Do not tell customers to repeatedly grant camera permissions. Exclude failing dishes from the advertised AR pilot until checked.
- If prices or availability are wrong, the owner corrects them in the dashboard; staff confirms the actual order and total.
- If a menu cannot load, offer the physical menu and contact the operator. Do not expose private storage or change database permissions to work around an error.
- For a release regression, the operator can restore the last verified production deployment in Vercel. Source changes must still go through a separate fix branch and PR.
- First menu pilot: collect owner feedback on update effort, diner confusion, QR failures and incorrect content. Do not use AR taps alone as evidence of higher sales.

## Verification record — 8 November 2026

- AR button correction accepted as resolved by the user; no further AR-button changes in this handoff work.
- Owner login page and live reset-request form opened. A reset request was accepted for the user-provided mailbox. The user confirmed completion of the requested inbox/reset-screen check. No password or reset token was read or stored.
- Prior isolated owner CRUD and cross-restaurant denial checks passed. Existing restaurant content was not edited for this handoff, and its owner approval remains outstanding.
- Follow-up on 9 November: four manually optimized pilot copies are published after official file validation and user-reported Android appearance, table-scale and exit/relaunch acceptance. Originals are preserved. The user reported a burger Wi-Fi download reduction from 24,089 ms to 3,158 ms on a Tecno Camon 30S; this is one comparison, not a universal guarantee. See `pilot-model-publication.md`. iPhone Quick Look and mobile-data performance remain unverified.
- Public API/media/route check details are in `pilot-live-checks.json`. This evidence does not establish physical QR scans, actual restaurant pricing correctness or owner signoff.
