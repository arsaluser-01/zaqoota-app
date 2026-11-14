# Continuity workflow

Universal instruction: read AGENTS.md, PROJECT_STATE.md and NEXT_STEPS; inspect Git/environment/approval; perform authorized work; update state/history/evidence before handoff. No tool-specific memory or duplicate policy files required.

## Recording progress
Edit structured facts in state.json, run `node scripts/project-state.mjs render`, update human context, WORK_LOG and current NEXT_STEPS. Add dated sanitized evidence under docs/ai/evidence. Preserve superseded history explicitly. Include commits/PR/tests, observed deployment IDs, approvals, failures/limits and one next action. Keep secrets/private records outside Git; clean clones must remain useful without ignored local artifacts.

source.commit is the reviewed integrated baseline/candidate, not the hash of its own documentation commit. Identify pending feature branches in WORK_LOG; advance source baseline only after verified merge. Every environment has its own evidence/timestamp.

## Automatic enforcement
CI `Project state and handoff / continuity` runs read-only without secrets on PRs and main. It checks required files, local Markdown file links, portable evidence paths, timestamp/SHA/status fields, generated-summary agreement and machine-checkable deployment/activation contradictions.

Code-changing PRs must update PROJECT_STATE.md, WORK_LOG.md and NEXT_STEPS.md. Code includes app/SQL/scripts/runtime assets/workflows/build configuration. Documentation-only PRs need no artificial handoff edits but must still validate files/links/state.

A truly trivial code edit can use this visible standalone PR-body line:

Project-State-Exception: Formatting-only correction; runtime behavior and project status remain unchanged.

Reasons must be 20–500 characters outside comments/code fences; parsed only as data, never shell code. Maintainers assess whether justified. This exception waives only changed-document coverage, not safety or validation.

Local commands: `node --test scripts/project-state.test.mjs`; `node scripts/project-state.mjs check`. After committing, set PROJECT_STATE_BASE_SHA to the full comparison base to exercise coverage. No secrets/network needed. CI fetches history and uses pull_request, never privileged pull_request_target; token contents:read, credential persistence disabled.

## Manual setup and limits
Repository admin must separately approve a branch rule requiring `Project state and handoff / continuity` (confirm emitted check name on its first PR), alongside existing checks. Without that setting the check is advisory. Do not modify branch protection/permissions/billing implicitly; verify private-plan feature availability first.

CI cannot prove narrative accuracy, external freshness/deployment, founder permission, complete hidden logs or compliance outside the repository. It does not update state automatically after releases; the executing assistant/operator records actual outcomes. Link checks verify files, not remote websites or Markdown anchor semantics.

Current account limitation, exact emitted check names, prepared rule and visible manual fallback: [enforcement](ENFORCEMENT.md). No mandatory server rule is active. Each production checkpoint, including a partial failure, must update state/evidence/NEXT_STEPS before handoff.
