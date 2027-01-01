# Code cleanup plan

Proposed 1 January 2027 from a read-only review of `main` (`a2a22a9`). The founder approved steps 1 and 2 on 1 January 2027; both are done on `feature/code-cleanup`. Steps 3 and 4 wait until after launch.

Goal: less code, same behaviour. Every step is its own branch and pull request, with the full test run and the affected screens compared before and after. A step that changes behaviour is not cleanup and needs its own decision.

## Step 1: remove code nothing uses (done)

Removed 14 source files no app code loaded, and the functions, properties, imports, tests and package only they used. `noUnusedLocals` and `noUnusedParameters` in `tsconfig.json` stop unused code from returning.

## Step 2: one source for fixed values (done)

- Pakistan dates: `src/lib/pakistanTime.ts`.
- 3D production price: read from the assigned package.
- Main colours: named in `src/index.css`. One-off shades still use raw codes.
- Left for when staging is retired: the staging address in `arDiagnostics.ts` and the scripts that use it.

## Step 3: merge repeated code

- Operator diagnostics cards, list and grid dish cards, sign-in and sign-up forms, the two create-restaurant forms, owner dialog frames, and the repeated create/update payload in `DishModal.tsx`.

## Step 4: split the largest files

- `DishModal.tsx` (2,245), `ownerApi.ts` (1,859), `OwnerDashboard.tsx` (1,834), `DishDetails.tsx` (1,302), `App.tsx` (1,005). This improves clarity, not line count. Few tests run these directly, so add behaviour tests first.

## Leave alone

- Applied database migrations, and the permission, two-step sign-in, tenant and price checks that look repeated: the browser and the server each need their own.
- Saved-data names starting with `zaqoota.`: renaming them drops saved carts and sign-ins.
- PKR as the only currency: the package and billing tables enforce it. Supporting others is a feature.

## Needs a founder decision

- Waiter screens: still used by leftover waiter logins.
- The public demo menu: uses stock photos and placeholder 3D models.
