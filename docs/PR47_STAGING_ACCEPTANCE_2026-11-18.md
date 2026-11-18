# PR47 staging acceptance — Android gate failed

Approved source: 54097be90adfb1bcc2bcc4eafa1647405d817efc. Deployment: f100b2a9-c9d4-4cb8-bcf0-eb54f4fe3a91, Cloudflare Preview project zaqoota-staging-20261112. [Live staging dish](https://ar-permission-recovery.zaqoota-staging-20261112.pages.dev/m/stage-a/item/20000000-0000-4000-8000-000000000001?t=4); backend xhmjsqpegnmexqasjuvr only.

| Check | Result |
|---|---|
| Source/CI/compiled artifact |PASS exact approved head, both CI checks,16 file hashes on immutable+alias,4 SPA routes each |
| Actual customer workflow |PASS category/menu, dish, private gallery1px fixture, automatic prep and inline cube; desktop unsupported AR notice/repeated tap/return to photos |
| Android permission denial |**FAILED — founder reports no retry guidance and repeat tap does nothing** |
| Android restoration/placement/exit-relaunch on this build |Not reported; do not carry older passes into this revision |
| Owner and QR |PASS authenticated existing staging owner; QR/menu links point to staging; no saved edits |
| Admin |PASS founder MFA, overview and restaurant navigation; read-only inspection |
| Isolation/media |PASS7 owner isolation/Admin assertions +10 public private-media/session checks;11 scripted Edge calls,0 scripted model downloads |
| Production/settings |Unchanged; both holds reloaded; no merge/SQL/functions/media/Auth/DNS/billing changes |
| Cleanup |Scoped keyring Wrangler login logged out and verified; local diagnostic server stopped |

The independent customer/owner/Admin checks are real application tests, not the isolated HTML fixture. Physical denied/granted camera and placement cannot be verified on this desktop. The current stage fixture is a synthetic cube and private1px image, not real food presentation/scale acceptance. [Actual menu screenshot](ai/evidence/2026-11-18-pr47-real-menu.jpg).

## Remaining race and local follow-up

The extended local fixture reproduced two failures in the approved code: (1) hidden→visible after a denial erased the alert; (2) hidden→visible before the rejection reset the attempt, so the rejection was ignored (attempts2/failures1). These are source/locally confirmed event-order bugs; the founder phone’s exact exception/event trace was not captured.

New local correction only changes browser-resume handling: keep a pending WebXR attempt until its outcome/watchdog, and do not clear existing failure guidance merely on visibility return. Native external AR and a completed session still reset. The same local scenarios then show persistent guidance, repeated-denial logging once per attempt, grant, launch lock and normal exit/relaunch (attempts5/failures3/starts2).229 tests, typecheck and build pass. [Local-only screenshot](ai/evidence/2026-11-18-pr47-local-resume-recovery.jpg); [new artifact](ai/evidence/2026-11-18-ar-permission-resume-candidate-artifact.json).

**This additional source is not deployed.** The live alias and immutable f100b2a9 still serve approved54097be. No production merge/release proposal is recommended after the failed physical gate.

## Next approval

Review the new PR47 head and approve one replacement staging-only frontend preview to the same isolated project/alias, with bounded normal testing, optional official temporary Wrangler login and verified logout. Preserve failed immutable f100b2a9, both production holds and production runtime0dc4e5f. No merge, backend, production, scale, media or configuration change. After physical denial/restoration/placement/exit acceptance passes, prepare one separate coordinated **frontend-only** production merge/release proposal; no SQL or Edge deployment is needed for this fix.

That later proposal must pin the tested source, normal merge strategy and both host artifacts, preserve CF66151621/Vercel77FitWWyT rollback, keep holds and tenant/media controls, verify both stable menus/owner/Admin/inline/deep links, and stop on failed device/security/identity/configuration gates. Do not execute it or ask for production authorization before corrected staging acceptance.
