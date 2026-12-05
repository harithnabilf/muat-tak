# Working together in this repo

Three of us push here, each with our own AI agent. Follow these rules for every git step so we don't overwrite each other's work. If you are an AI agent, read this before you run any git command.

## Who works on what

| Who | GitHub | Area |
|---|---|---|
| Anis | `nasuhv` | UI and UX: styles, brand, landing page, layout (`app/src/*.css`, `app/src/ui/Landing.tsx`, `app/src/ui/brand.tsx`, `app/src/three/HeroMark.tsx`, `app/src/three/StoryRoom.tsx`) |
| Harith and Sye Hng | `harithnabilf`, `tansyehng` | Features, any of them (floor plan reading, room editor, 3D room, AR, the listing reader, Feng Shui, and whatever comes next). We swap freely, so neither of us owns a part of the code. |

Because Harith and Sye Hng both work on features, say in the group chat what you are starting before you start, and check `gh pr list` so two people don't build the same thing.

Some files are shared and get edited by more than one of us: `app/src/styles.css`, `app/src/data/types.ts`, `app/src/ui/Workspace.tsx`, `app/src/ui/RoomEditor.tsx`, `app/src/three/RoomScene.tsx`. Keep changes there small. Add new code at the end instead of moving existing code around. Say in the pull request which shared files you changed.

## Already have work in progress? Do this once

Until now some of us committed straight to `main`. If you have uncommitted changes, or commits on `main` that aren't on GitHub yet, move them onto a branch first:

```
git switch -c <your-name>/<topic>        # takes your uncommitted changes with it
git add <the files you changed>
git commit -m "<what it does>"
```

Then do steps 3 to 5 below. After that pull request is merged, run `git switch main` and `git pull`, and use the normal loop from then on.

## The loop

**1. Start every piece of work on a fresh branch from the latest `main`.**

```
git switch main
git pull
git switch -c <your-name>/<topic>        # e.g. anis/landing-copy, syehng/fengshui-bed
```

Never commit to `main` directly. Never push to someone else's branch.

**2. Commit small and often on your branch.** Run `git status` first, then `git add` the files you actually changed. Don't blindly `git add -A`.

**3. Before you push, take in everyone else's work and check that it still runs.**

```
git fetch origin
git merge origin/main                    # resolve any conflicts (see below)
cd app
npx tsc -b
npm test
npm run build
```

All three must pass. Use merge, not rebase, so you never need to force-push.

**4. Push and open a pull request.**

```
git push -u origin <your-name>/<topic>
gh pr create --base main --fill
```

**5. Merge it.** We're in a hackathon, so you can merge your own pull request once step 3 passed and GitHub says there are no conflicts:

```
gh pr merge --merge --delete-branch
```

Tell the group chat that you merged. If your change touches code someone else is working on right now, ask them to look first.

**6. After it is merged, go back to step 1** for the next piece of work. Don't keep working on a branch that has already been merged.

## Merge conflicts

- Read both sides. Keep what both people meant to do. Never take one side of a whole file without reading the other.
- If two people added code at the same place (common at the end of `styles.css`), keep both blocks.
- If the conflict is in code someone else is working on and the right answer isn't obvious, stop and ask them. Don't guess.
- After resolving, run the step 3 checks again before you commit.

## Never

- `git push --force` to `main`, or `git reset --hard` / `git checkout -- .` / `git stash drop` on work you didn't write.
- Commit secrets or big files: `.env*`, API keys, `node_modules/`, `dist/`, raw Hi3D `.glb` exports in `inbox/hi3d/`, or the organiser's spreadsheets and PDFs. `.gitignore` already blocks these, so never use `git add -f`.
- Publish the public site from a branch. Only Harith publishes, from an up-to-date `main`, with `sh tools/publish-public.sh`.

## Several agent sessions on one computer

Two sessions in the same folder share one branch and one set of files. If one runs `git switch`, `stash` or `reset`, the other's unsaved work moves or disappears. Give each extra session its own folder:

```
git worktree add ../muat-<topic> -b <your-name>/<topic> origin/main
```

If sessions do share a folder, don't switch branches or stash while another one is editing there.
