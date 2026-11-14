# Continuity enforcement — verified November14

PR44 head1e01909cdc9076e1eb728fd3b516cf1871ce80f1 had successful `continuity` and `verify` check runs, emitted by GitHub Actions app15368. The workflow is called Project state and handoff; the actual required status context is **continuity**, not the combined workflow/job display label.

GitHub reports private visibility, main protected=false and rulesets HTTP403: Upgrade to GitHub Pro or make this repository public to enable this feature. Classic protection read returns Resource not accessible by integration; connector administration limitations do not establish what every account setting contains. No visibility, billing, protection or provider setting changed. Do not make this private repository public to obtain checks.

## Prepared future configuration — not activated

After separately approved plan/access support, configure a rule for main requiring pull requests and current-head passing statuses **continuity** and **verify**, GitHub Actions app15368, with branches up to date before merging. Keep force pushes/deletions disallowed and retain/union every existing rule, required check, review and deployment restriction. Never replace protections with a smaller set. Inspect the current configuration again before applying; no automatic purchase or permission expansion is authorized.

Equivalent required-status subsection (illustrative only, not a complete protection replacement):

```json
{"strict":true,"checks":[{"context":"continuity","app_id":15368},{"context":"verify","app_id":15368}]}
```

## Current practical fallback

The secret-free CI check fails for code PRs missing handoff documents, malformed state, supported contradictions and missing evidence/links. Documentation-only changes need no artificial handoff edits. A visible justified exception waives only coverage, never structural/state validation. Body edits rerun this check so adding/removing an exception is re-evaluated.

[The PR template](../../.github/pull_request_template.md) makes the manual gate visible: compare exact head/base/diff, require both current-head successful checks, review exception justification, confirm authorization/hosting holds where relevant, then normal approved merge only. No direct main pushes, force/auto-merge, or merging failed/missing checks. This is procedure plus CI, not server-enforced blocking; an owner can bypass it while main remains unprotected. Maintainers must inspect changes to the checker/workflow itself.

Every substantial AI task ends with a durable handoff, including read-only and uncommitted work. After each production execution checkpoint, record affected environment, actual commit/function/SQL/provider versions, approval used, executed/verified/incomplete status, evidence and next action. Partial failure uses release status blocked with the actual applied-migration count; preserve earlier history. Run render/check before handing off. This requirement applies to continuity changes themselves.

Fresh clones can read AGENTS.md and the canonical docs without ChatGPT Memory or ignored reports. They cannot recover account credentials or prove live external state from documents alone. CI cannot prove narrative truth, human permission, freshness or prevent an assistant outside this workflow from ignoring instructions.
