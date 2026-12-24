# 2. Deploy with a self-hosted GitHub Actions runner; PRs auto-merge when green

Date: 2026-12-24 · Status: accepted, amended by 0005 (the repo is now public, and PR checks run on GitHub-hosted runners)

## Context
The server is a VM on Spencer's home network that GitHub's hosted runners can't reach. The goal is that "Claude, make a game" ends with the game live, with nobody clicking deploy, while broken code never reaches the live site.

## Decision
A GitHub Actions runner runs on the server as the unprivileged user `party`. That user also owns the app as a systemd user service. Every PR runs `npm run check` and `npm test`. PRs are opened with auto-merge, and branch protection requires the `test` check. A push to `main` runs the tests again and then `scripts/deploy.sh`: an immutable release directory, an atomic symlink switch, a restart, a health check, and a rollback on failure.

## Consequences
- The deploy takes minutes, and pass/fail shows in GitHub.
- A runner executes code from the repo, so the repo must stay **private**, with only trusted collaborators. (On a public repo, strangers' PRs would run on the home server.)
- The runner can only touch what the `party` user owns, not the rest of the VM.
- No human reviews a game before it goes live. If that becomes a problem, add a required review to branch protection.
