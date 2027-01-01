# Applying the database updates to production

Founder approval is needed for each run, including the trial. One command applies all 66 waiting updates together: either every one is saved or none is. It reads the password hidden; never paste it into chat or Git.

It stops without changing anything if production's structure or update history is not what was practised, if any update fails, if the final structure differs from the tested one, or if the number of restaurants, members, categories, dishes, photos, models, promotions or operators changes.

## Before

1. Use the approved commit, with no uncommitted changes in `supabase`.
2. Choose a quiet time. Menus may not open while it runs, for up to a few minutes, in the trial too.
3. In Supabase, open `zaqoota-storage`, choose **Connect**, then **Session pooler**, and copy only the host.
4. Have the database password ready. If it is unknown, check what else uses it before resetting it.

## Trial

Does all the work on production, checks it, then undoes it. Use it first, on any earlier day.

```powershell
powershell -ExecutionPolicy Bypass -File scripts\admin\cart-session-qa\release-updates.ps1
```

It must end with `TRIAL PASSED`.

## Release

Only at gate 5 of the [launch plan](LAUNCH_PLAN.md), with the new website and server functions ready to follow at once: the old website may not work with the updated database.

```powershell
powershell -ExecutionPolicy Bypass -File scripts\admin\cart-session-qa\release-updates.ps1 -Apply
```

It asks for the word `APPLY` and must end with `DONE`. If the connection drops, run the trial: it says if the release is already done. After `DONE` there is no undo.
