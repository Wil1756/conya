# Daily commit and push

This note keeps the daily routine in the project. The same routine is saved
as a personal skill named `daily-commit-and-push`, so every new chat can use it.

## When to do it

Do this routine when the user says "daily commit", "commit and push",
"push today", or starts a new day of work on Conya.

## Steps

1. Look at the work. Run `git status` and `git diff`. Read only the changed
   files. Do not commit secret files, keys, real site records, build output,
   `node_modules`, `.next`, or `tmp-*` scratch screenshots.
2. Work on a short professional branch named `type/short-description`.
   Never work on `main` directly for a change. Never force-push. Never
   rewrite a shared branch.
3. Run the smallest check that covers the change: `npm run typecheck`,
   `npm test`, and `npm run build` when the change touches app code.
   Do not run a production build while a dev server shares the `.next`
   folder. Stop the dev server listener first, then restart one dev server.
4. Commit with a detailed conventional message. Use the repository identity
   `Wil <100162128+Wil1756@users.noreply.github.com>`. Do not add AI-tool
   names, signatures, or co-author trailers.

   ```
   type(scope): short imperative summary

   Why: one or two sentences on the reason for the change.
   What: a short list of the main changes, with file areas.
   Checked: the commands and browser checks you ran, with honest results.
   Risk: what is not checked yet, or "none known" if the checks cover it.
   ```

5. Push the branch to GitHub (`Wil1756/conya`) after the commit. If there is
   no GitHub login in the workspace, say so plainly. Give the branch name and
   the commit hash. Do not claim a push worked unless you saw it succeed.
6. Finish with a short message in simple English: branch name, commit hash,
   what the commit does, what you checked, and the next small step.

## GitHub checks that block a merge to main

The file `.github/workflows/ci.yml` runs a job named
`typecheck, test, and build` on every push to `main` and every pull request
to `main`. It checks types, runs all tests, and builds the app.

To make the check block a merge, the repo owner must turn on branch
protection for `main` in GitHub settings:

1. Open the repo settings, then Branches, then Add classic branch protection
   rule (or add a ruleset).
2. Set the branch name pattern to `main`.
3. Turn on "Require status checks to pass before merging".
4. Select the check `typecheck, test, and build`.
5. Turn on "Require branches to be up to date before merging".
6. Turn on "Do not allow bypassing the above settings", if you want no
   exceptions.

This step needs repo-admin rights in github.com. It cannot be done from the
repo files alone, and it cannot be done from this cloud workspace.
