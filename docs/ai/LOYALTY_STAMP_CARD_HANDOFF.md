# Customer loyalty stamp card

Base: protected staging #294, `55106c1f7bb9bc262929aa4b6eb6b0b4d7bce2e4`.

## Scope
- Present a real restaurant-first digital stamp card in the existing Restaurant rewards dialog, with warm ivory/amber on deep green, program/reward text, visible checked filled stamps and empty outlined stamp slots.
- Same component also used by the existing owner draft preview and unjoined guest; their slots are empty, with no fabricated personal balance, progress, or claim state.
- Keep terms (minimum purchase, paid-visit requirement and restaurant-defined terms) outside the visual card. Keep join/restore, recovery, activity and the QR-free reward dish action separate and unchanged.
- Threshold is the server's existing 1–50; compact grid for larger counts. The visual grid shows the current reward threshold, not the entire ledger. The actual balance and number of available rewards are separate accessible text, and progress has an accessible name. No card balance, reward eligibility or payment logic changes.

## Verification
- 18/18 local focused tests across MenuLoyalty and its activity source guards. Existing automatic award and staff complementary-ticket assertions retained.
- Local Chromium mounted actual MenuLoyalty/GuestVisitDialog/GuestRewardDish, compiled candidate source with Tailwind 4.3.3 using synthetic RPC responses (never connected to hosted records). Passed 7 viewport/state cases: 390 intermediate; 320 zero; 390 full dark; 320 high-count 27/50 dark; 1280 seven/5; 320 unjoined target 1; 390 Urdu RTL. Exact slot count, filled count, widths, dialog overflow, and progress state verified. Extra 4 cases passed: below threshold no redemption action, complete exposes the existing dish picker; unjoined offers Join; disabled does not display rewards entry. No redemption submitted.
- Local screenshot for approved sales document usage is an actual source component with synthetic demonstration restaurant/fixture stamp balance, not actual customer data or hosted acceptance.
- No DB migration, package/restaurant configuration, payment, earning, QR, or hosted data mutation. No production or main changes.
- Exact repository CI and founder-approved protected staging deployment are separate gates. Signed-in Owner preview and hosted guest card visual acceptance on real Android remain to be checked after deployment.

## Next
After exact CI, ask for approval of this source-only protected-staging release. Verify existing real card, unjoined view, and owner preview without issuing any stamps or test redemption. Do not alter restaurant or program settings.
