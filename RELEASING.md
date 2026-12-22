# Website release process

Cursor and Codex use one release process. The pluma website is published by GitHub Pages from GitHub `main`.

1. Claim the shared task, reserve files and fetch `origin/main`. Review approved changes on a separate task worktree. Record release approval and the rollback SHA in the shared issue.
2. Push a release candidate to `release/website/issue-ISSUE`, or open a pull request against `main`. **Deploy to GitHub Pages** automatically tests and builds that candidate. Candidate branches and pull requests cannot upload a production artifact or activate Pages. Wait for successful tests and build for the exact approved candidate SHA.
3. Integrate the verified changes into `main` with the release coordinator. The automatic workflow repeats tests and production build against the final canonical commit, then deploys that artifact from the exact same SHA. Production deployment is restricted to `main`, including manual workflow dispatch. Every deployment is backed by GitHub source before activation.
4. Verify the successful production Pages deployment points to the exact canonical SHA. Record the workflow, commit and rollback SHA on the task. The hourly cloud monitor checks GitHub Pages deployments and raises a shared drift alert if canonical source and the active deployment differ.
5. The clean Cursor and Codex baselines fast-forward on shared sync. Active worktrees explicitly integrate canonical updates.
