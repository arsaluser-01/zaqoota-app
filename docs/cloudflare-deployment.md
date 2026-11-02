# Cloudflare Pages deployment

This is a Vite static application. Use the repository root and output directory
`dist`. Cloudflare currently skips automatic installation and runs
`bun install --frozen-lockfile && bun run lint && bun run build`. This command
remains supported without dashboard changes.

The toolchain is Bun 1.4.4 (`package.json`) and Node 22.23.4 (`.node-version`).
`bun.lock` is the dependency lockfile. After changing dependencies, run
`bun install` and commit the updated lockfile. Verify with:

```sh
bun install --frozen-lockfile
bun run lint
bun run test
bun run build
```

Pages reads `.node-version`; an existing `NODE_VERSION` override takes precedence.
See the [Cloudflare build image documentation](https://developers.cloudflare.com/pages/configuration/build-image/).

Configure the application's existing public `VITE_*` variables for the target
environment. Never put a Supabase service-role key into a frontend variable.

GitHub Actions performs a fresh frozen installation, TypeScript checking, tests,
and a production build on Linux for every pull request and push to main.

## Confirmed failure

The November 2 deployment of commit `9923402` stopped during dependency
installation: `bun.lock` did not include Vitest, which was in `package.json`.
Bun 1.4.4 rejected it with `lockfile had changes, but lockfile is frozen`.
The repair updates `bun.lock` and removes the competing pnpm lockfile.
That deployment did not reach TypeScript checking or the production build.
