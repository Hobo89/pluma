# pluma shared agent rules

## Work together

- Confirm the assigned application, actual repository root, branch, base commit and pending changes before editing. Work from the latest verified source and check the shared task board for overlap.
- Use one Git worktree and a clearly named branch per concurrent task. Keep task changes in your own worktree. Coordinate edits to shared modules, API contracts and migrations with the other agent.
- Preserve existing user and agent changes. Do not reset, discard, force-push or overwrite another checkout. Avoid unrelated refactors.
- Commit focused changes and include the branch, base commit, changed files, tests, migration requirements and open issues in the task handoff. Review and integrate concurrent changes sequentially, then rerun the combined checks.
- Either Cursor or Codex can work on any assigned application. The task board identifies ownership for each task. A single designated release coordinator controls each production release.

## Shared task tracker and synchronization

- Use the private GitHub issue tracker at https://github.com/Hobo89/pluma-development/issues as the shared record of tasks. Before editing, claim or create an issue, apply one status label and one agent label, and record the application, branch, base commit and overlapping files. Use `status:backlog`, `status:in-progress`, `status:review` or `status:blocked`. Close the issue after verified completion; record whether a release is still pending.
- Before starting work, run `python3 development/coordination-repo/scripts/task_tracker.py preflight` from the Pluma project root and read the generated `coordination/ACTIVE-TASKS.md`. Check both agents' active and review tasks, ownership, application, branch and overlapping files. Create a safe issue if none describes the request. Name a new task branch `cursor/issue-N-short-name` or `codex/issue-N-short-name`, then run `task_tracker.py claim N --agent cursor|codex --worktree PATH --scope DESCRIPTION` (select the actual agent). Hooks publish Git metadata to that issue while work occurs. The agent records meaningful decisions, test results and status transitions before finishing a turn or handing off; do not infer completion from a stopped session.
- Before modifying application files, declare exact repository-relative paths with `python3 development/coordination-repo/scripts/task_tracker.py reserve --agent cursor|codex --worktree PATH --file RELATIVE_PATH` (repeat `--file` for each path). Direct file-edit hooks check and reserve paths automatically when active; reserve explicitly before shell/script-based writes. If the tracker identifies another agent's reservation or unintegrated file changes, pause those files and coordinate in both linked GitHub issues. The current owner commits clean changes and runs `task_tracker.py handoff --agent OWNER --worktree PATH --to-issue N --file RELATIVE_PATH`. The receiving agent integrates the handed-off commit or exact file contents, then reserves the files again. Keep work on unrelated files moving. For same-agent tasks with observed overlap, record and follow the agreed integration order.
- Fetch the canonical GitHub branch before starting new work. From the shared Mac workspace run `sh development/sync.sh`. A task already in progress keeps its own branch and explicitly integrates newer upstream changes before review or release. Read the current shared coordination rules even when a feature branch predates them.
- Before releasing Wallet or voucher, update the exact production source recipe, expected module hashes and release manifest for the candidate, then run its GitHub production verification workflow against that commit. After authorized deployment, record the returned immutable Cloudflare version ID, exact module and contract readback and rollback reference, publish the verified source to the canonical branch, and confirm the live deployment monitor agrees. Website releases must come from GitHub main and pass the Pages workflow. Never publish an unverified source snapshot as the production baseline.

## Brand and design

- Write `pluma` and `pluma home studio` in lowercase throughout customer-facing copy, including headings, signatures and email subjects.
- Use the approved orange-accented identity. Primary calls to action are pill-shaped, with lowercase labels. On neutral surfaces use orange `#FF5E20` with warm-white `#FFFBF5`. On orange surfaces use warm-white with charcoal `#1F1F1F`. For normal-size orange buttons with light text, use an accessible darker shade such as `#CF430C`. Preserve visible keyboard focus and contrast on hover and active states.
- The former forest-green and lime `pluma-studio-layout` kit is retired. Its files are historical reference material.
- Preserve existing accessibility, responsive behavior, localization, and approved user-facing behavior unless the task explicitly changes it.

## Testing and releases

- Use synthetic data and separate local ports or isolated test resources. Check which environment and credentials are actually bound before running integrations.
- Protect live customer records, bookings, emails, payments, vouchers, balances, keys and pass-signing credentials. Keep secrets and private customer data outside Git.
- Run the relevant tests and build. A release must integrate the approved changes, verify the current active deployment and its runtime contract, test on staging when available, and record the deployed commit/version and rollback reference.
- Coordinate production deployments, migrations, shared services, binding changes and scheduled jobs with the release coordinator. Keep release evidence distinct from editable source. Never deploy a recovery snapshot as if it were the active production build.

## Public website

- GitHub `Hobo89/pluma` main is the production website source. Start new tasks from its latest verified commit, plus any approved project rules branch until merged.
- Edit source under `src/`, `public/`, and relevant tests. Run `npm ci`, `npm test` and `npm run build`.
- When working on the homepage hero reliability task, follow `.cursor/rules/pluma-hero-opening.mdc` if its task-specific condition applies.
- Website GitHub Pages deployment is triggered by main. Coordinate merging into main with the release owner.

- Before releasing the Website, follow [RELEASING.md](RELEASING.md). The exact reviewed GitHub source must pass tests and build before it can activate the GitHub Pages production deployment.
