# 5. Public repo; only Spencer and James contribute

Date: 2026-12-24 · Status: accepted

## Context
Spencer wanted the code publicly viewable (the site links to it) while only he and James can change it. Making it public has two consequences. First, a self-hosted runner would run code from anyone's pull request on the home server. Second, the commit history shows the authors' email addresses; Spencer chose to publish the history as-is.

## Decision
- PR checks run on GitHub-hosted runners. The self-hosted runner only runs the deploy job, and only for pushes to `main` in this repository.
- Workflows from forks need maintainer approval before they run.
- Only collaborators (Spencer and James) can push branches or merge. Branch protection on `main` requires the `test` check.
- Interaction limits restrict issues and PRs to collaborators. GitHub caps these at six months, so they need renewing.

## Consequences
Anyone can read and fork the code. Nobody else can change the live site through the repo.
