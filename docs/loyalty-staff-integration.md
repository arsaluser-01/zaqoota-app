# Loyalty and Staff integration

Owners can configure and operate Loyalty from the existing dashboard. Staff can use `/loyalty/staff/<restaurant-public-code>` with their existing Supabase session. This route reuses the existing login form. PR #50 can link to it from the selected restaurant without introducing another staff role.

The Loyalty migration is standalone. If PR #50 is present, PostgreSQL resolves its existing `zaqoota_service.can_work(uuid)` helper at call time. Staff access fails closed when the helper is absent, and every code lookup, award and redemption checks the active restaurant. Settings, adjustments, and reports always require owner membership. Test access before and after installing the Staff migration in an isolated environment.

Award one stamp per confirmed eligible purchase using a stable unique receipt or order reference. The authorized operator checks the real purchase and enters its amount. The database validates the configured minimum and prevents reuse of the receipt. For rewards, fulfill the configured reward manually after confirmation. No cart, pricing, review, or order event is a loyalty transaction.

Stamps carry forward when settings change. New targets apply to existing balances, and saving settings invalidates outstanding codes. The ledger keeps the stamp cost and reward description for completed redemptions. An owner can correct the balance with a signed adjustment and a reason. Historical issuance and redemption counts reflect actual ledger events, including transactions later corrected by a separate adjustment.

The customer's recovery key is a bearer secret stored in their browser and can be manually transferred. No account or contact information is collected. If the browser data and the saved recovery key are both lost, the card cannot be restored. Never ask customers to show their recovery key to staff. The five-minute single-use action code is the only credential staff need.
