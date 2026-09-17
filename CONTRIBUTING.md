# Working on this project

## Branches

```
feat/bookings-status      new behaviour
fix/nginx-ws              something broken
chore/ci-cache            tooling, no product change
```

`type/scope-what`. Scope is the module. **A branch lives 1–3 days**, does one thing,
merges, and dies.

If a branch is older than three days it is too big — split it. This is the rule that
matters most. Five people on long branches means nobody can use anyone else's work,
and the merge at the end is a week you do not have.

## Pull requests

- one approval, CI green
- small: if the diff is over ~400 lines, it should probably have been two PRs
- describe what changed and what you tested, not a list of files

## main

`main` always runs. `npm run up` must work on a clean clone at every commit.

If you break it, fixing it is your priority over whatever you were doing.

## Before you push

```bash
npm run typecheck
npm run test
npm run up            # the full stack, not just dev mode
```

## Adding a backend feature

Create `backend/src/modules/<feature>/` and register its routes in
`backend/src/app.ts`. See `backend/src/modules/README.md`.

## Things that will get a PR rejected

- a secret in the repo
- a change that breaks `npm run up`
- a schema change without a migration
