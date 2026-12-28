# weld-darkrp

An optional shared Weld library for [DarkRP jobs](https://github.com/FPtje/DarkRP/blob/master/gamemode/modules/base/sh_createitems.lua).
Install DarkRP separately. Add this library as a direct path dependency in your consumer manifest. The test in `tests/darkrp.test.ts` uses an isolated consumer, not a deployable example. Real-server job IDs, F4 and chat integration have not been verified.

Call registerJobs with a Job array at shared startup before loadCustomDarkRPItems.
Keep job order identical on both sides. Use an existing category, a single model,
nonnegative integer max (0 means unlimited) and salary, and lowercase ASCII
commands matching ^[a-z][a-z0-9_]*$. A vote also reserves vote<command>.
Use a unique prefix. Existing jobs are skipped with a diagnostic. Other chat
commands and later addons can still collide. Provider errors can leave a
partially installed batch. Restart the map after changes. Weld removes the
listener on reload and leaves existing teams under DarkRP control.
