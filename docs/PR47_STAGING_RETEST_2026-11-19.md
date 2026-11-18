# PR47 corrected staging preview — November19

Source **56d74cbf8ff0f00c733a51e710e5c7e7bd604750**; deployment **9007826a-da8d-4914-a0d8-3159b1684159**, Cloudflare Preview project zaqoota-staging-20261112, backend xhmjsqpegnmexqasjuvr only. [Exact Android dish](https://9007826a.zaqoota-staging-20261112.pages.dev/m/stage-a/item/20000000-0000-4000-8000-000000000001?t=4); [stable staging menu](https://ar-permission-recovery.zaqoota-staging-20261112.pages.dev/m/stage-a). Close the old dish tab before opening the new-build URL.

| Check | Result |
|---|---|
| Source / CI / artifact |PASS exact approved head, application+continuity checks,16 artifact/5 input hashes |
| Deployed output |PASS16 byte hashes and4 deep routes each on immutable and stable alias; no production backend/privileged browser key/test fixture |
| Actual customer flow |PASS existing menu/dish, private gallery1px image, automatic private model preparation and inline cube; return to photos |
| AR on this desktop |Expected unsupported-device notice; no physical camera/placement claim |
| Authenticated owner/Admin |PASS retained owner and MFA operator sessions, restaurant navigation; staging QR origin |
| Tenant/media |PASS7 owner/Admin +10 session/private-media checks;11 scripted Edge calls,0 scripted GLB downloads |
| Android denial/retry/restoration/placement/exit |**PENDING founder results on corrected56d74cb** |
| Previous revision |54097be/f100b2a9 remains **FAILED**: guidance absent/repeat tap no-op; preserved immutable |
| Production / cleanup |Unchanged; both holds reloaded; temporary Wrangler logged out and verified |

Synthetic cube/1px gallery does not validate food appearance or deferred AR scale. iPhone remains unverified. No source correction was implemented in this deployment session. [Actual browser screenshot](ai/evidence/2026-11-19-pr47-retest-menu.jpg); [portable evidence](ai/evidence/2026-11-19-pr47-retest.json).

If Android recovery fails again, capture actual phone model, Android version, browser name/version, exact origin, which Camera/AR/Google/OS permission prompt was denied, visible messages/button state and timing, and a sanitized device-side trace where safely available. Do not infer the reason from the local fixture or introduce another speculative patch. No device security/developer setting change or credential collection is authorized by this report.

The [production proposal](PR47_PRODUCTION_RELEASE_PROPOSAL.md) is a conditional draft only: physical acceptance must pass before requesting production approval. No merge, SQL, Edge, Storage, Auth, billing, DNS, email or backup change was made.
