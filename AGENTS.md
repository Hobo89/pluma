# pluma shared agent rules

## Work together

- Confirm the assigned application, actual repository root, branch, base commit and pending changes before editing. Work from the latest verified source and check the shared task board for overlap.
- Use one Git worktree and a clearly named branch per concurrent task. Keep task changes in your own worktree. Coordinate edits to shared modules, API contracts and migrations with the other agent.
- Preserve existing user and agent changes. Do not reset, discard, force-push or overwrite another checkout. Avoid unrelated refactors.
- Commit focused changes and include the branch, base commit, changed files, tests, migration requirements and open issues in the task handoff. Review and integrate concurrent changes sequentially, then rerun the combined checks.
- Either Cursor or Codex can work on any assigned application. The task board identifies ownership for each task. A single designated release coordinator controls each production release.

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
