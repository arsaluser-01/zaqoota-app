# Zaqoota contributor and AI instructions

Universal startup: **Read AGENTS.md, PROJECT_STATE.md, docs/ai/NEXT_STEPS.md and relevant DECISIONS.md entries; verify Git and environment; resume only the authorized next action.** Any AI/editor can follow these files without proprietary memory.

Before work: inspect status/branch/commit and [access boundaries](docs/ai/ACCESS_GUIDE.md). Preserve staged, unstaged and untracked work. Fetch main before starting a focused fix/... or feature/... branch; reuse a related branch if appropriate. No codex prefix. Distinguish source, local tests, staging, deployment and activation; a merge is not a deployment.

During work: record material decisions/assumptions and partial failures in [WORK_LOG](docs/ai/WORK_LOG.md). Keep production and staging evidence separate. Preserve tenant isolation, MFA, private media, historical prices/audits and existing restaurant access. Never commit secrets, dumps, Auth/MFA material, private models or customer records.

## Structured error recovery
Treat ordinary syntax, patch, command invocation, dependency, build, test and schema errors as recoverable development issues. Diagnose each from the current source and environment, correct it or switch to a distinct authorized method, and do not repeat an identical failing operation indefinitely. Timebox difficult individual blockers to about 10–15 minutes, then continue independent authorized work where possible. Stop only when further action risks security, data integrity, unauthorized spending or irreversible damage, or when a platform-enforced restriction blocks the action; never bypass such restrictions.

After substantial work: update PROJECT_STATE.md, docs/ai/state.json, WORK_LOG.md and NEXT_STEPS.md as applicable. Record files/commits/tests, deployment/approval status, blockers and one next action. Run `node scripts/project-state.mjs render`, `node scripts/project-state.mjs check` and relevant tests. Read-only/uncommitted work still requires a durable report and an explicit note about whether repository state was updated.

A visible `Project-State-Exception: <specific reason of 20–500 characters>` in a PR can justify no state change for a truly trivial code edit. Maintainers must review it. It never waives safety or file/link/state validation.

Production mutation requires explicit founder approval. Present one exact release scope; after approval, routine commands/tests and minor reversible in-scope issues do not need repeated permission. Escalate scope expansion, new security/data risk, insufficient/destructive recovery, extra access/cost/configuration, or a major failed gate needing a different plan. Documents/runbooks are not permission.

Keep hosting holds and backup scheduling in their recorded states. Do not infer permission to merge/deploy, run SQL, create operators, assign/verify payments, suspend restaurants, reset passwords, change Auth/DNS/SMTP/billing or activate backups. See [workflow](docs/ai/WORKFLOW.md) and [environments](docs/ai/ENVIRONMENTS.md).

CI checks structure, links and handoff coverage; it cannot prove narrative truth, grant approval, verify live services or force assistants outside the repository to comply.
