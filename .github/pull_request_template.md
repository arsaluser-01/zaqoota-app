## Change and verification

Describe the behavior, tests and relevant evidence. Distinguish source, staging, production and activation. Never paste credentials, private records or recovery material.

## Handoff / manual merge gate

- [ ] PROJECT_STATE.md, docs/ai/WORK_LOG.md and docs/ai/NEXT_STEPS.md updated for substantial code work, with structured state/evidence as applicable; otherwise explain a genuinely trivial exception below.
- [ ] Current PR-head checks `continuity` and `verify` succeeded; the exception, if any, was reviewed by a maintainer.
- [ ] Actual environment/approval/execution/verification status and any partial failure recorded; frozen release candidate preserved.
- [ ] No unrelated local work or secrets included; exact merge authorization obtained separately from any deployment authorization.

Optional exception: for a truly trivial edit, add a standalone visible line with a specific reason. This fenced example does not grant an exception:

```text
Project-State-Exception: Formatting-only correction; runtime behavior and project status remain unchanged.
```

Until server-side required checks are available, the maintainer must enforce this gate manually. Do not push directly to main or merge failed/missing checks. This checklist cannot technically prevent a privileged bypass.
