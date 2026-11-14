# Zaqoota

React/Vite restaurant menus, Supabase Auth/database/private media, owner management, 3D/AR, analytics and an internal Admin Portal. Local order selection is a preview; ordering/POS/payment gateways/delivery are not operational products.

Start with [PROJECT_STATE.md](PROJECT_STATE.md) and [AGENTS.md](AGENTS.md). Then read [current priorities](docs/ai/NEXT_STEPS.md), [workflow](docs/ai/WORKFLOW.md), [environments](docs/ai/ENVIRONMENTS.md), [decisions](docs/ai/DECISIONS.md) and [access guide](docs/ai/ACCESS_GUIDE.md).

Use pinned package.json/bun.lock/.node-version tooling: `bun install --frozen-lockfile`, `bun run dev`, `bun run lint`, `bun run test`, `bun run build`. Only public Supabase URL/key belong in VITE variables. Obtain the correct isolated environment securely from the founder.

Handoff validation: `node --test scripts/project-state.test.mjs`, then `node scripts/project-state.mjs check`. Canonical evidence is tracked and usable in a clean clone; private operational material stays outside Git.
