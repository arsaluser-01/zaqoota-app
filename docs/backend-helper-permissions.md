# Targeted helper permissions

Revoke direct API execution only for `rls_auto_enable()` (event trigger) and `touch_updated_at()` (row trigger). Keep intentional public menu/event RPCs and authenticated membership/owner functions intact. These helpers use fixed search paths, and no security-definer capability is added by this migration.

The pre-change ACLs are captured in `private-model-rollback-baseline.json`. If rollback is needed, restore those exact ACLs; do not blanket-grant other definer functions. Confirm anon/authenticated cannot directly execute these two helpers, then exercise a real member dish update to verify its timestamp trigger still works. RLS and trigger-based writes remain authoritative.
