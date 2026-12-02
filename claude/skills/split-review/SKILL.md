---
name: split-review
description: Split the current branch's change into small local slices (one-way doors first) and review them one at a time in hunk; nothing goes to GitHub.
argument-hint: "[base ref; default: the merge-base with origin/development]"
disable-model-invocation: true
---

# Split review

Turn the current branch's change into a **stack**: a chain of local commits, one per **slice**, each small enough to judge alone. The user reviews the slices one at a time in the hunk window, and their notes become fixes on the current branch. GitHub is never touched; the working tree, index and current branch stay as they are.

`<skill>` is `~/.claude/skills/split-review`, `<root>` is `git rev-parse --show-toplevel`, and `<work>` is `$(git rev-parse --absolute-git-dir)/split-review`. Run from the repo's main checkout.

## Steps

1. **Prepare.** Run `node <skill>/scripts/stack.mjs prepare [<base>]`. It snapshots the working tree (untracked files included), diffs it against the merge-base with `origin/development`, and cuts the diff into **units**: one per hunk, or one per file for a binary or mode-only change. Done when it prints the unit count.
2. **Plan.** Read `<work>/units.tsv` and `<work>/full.diff` until you can say what each unit does. Write `<work>/plan.json` by the rules in [Slicing](#slicing):

   ```json
   { "slices": [{ "title": "Listing copy keeps the agent's wording", "door": "two-way", "units": ["001", "004"] }] }
   ```

   Done when every unit id is in exactly one slice.
3. **Build.** Run `node <skill>/scripts/stack.mjs build`. It commits the slices in plan order on `refs/split-review/stack`, writes `<work>/stack.json` (number, title, door, sha, files per slice) and checks that the top of the stack equals the working tree. When it rejects the plan, fix `plan.json` and rerun. Done when it prints the slice list; put that list in the reply.
4. **Review**, one slice at a time, starting at 1:
   1. Open slice n in the [hunk window](#hunk-window) with its [notes](#notes).
   2. Tell the user: `n/total · door · title`, and that "next" moves on.
   3. When the user says "next", save their notes: run `hunk session comment list --repo <root> --type user --json` and append each note to `<work>/review-notes.md` with the slice, file, line, the line's code and the note's text. Add any note they typed in chat.

   Done when the last slice's notes are saved, or the user stops early.
5. **Fix list.** For each saved note, find its line in the working tree by the line's code. Reply with one line per note: the `file:line` on the current branch, the note, and the fix you propose. Fixes wait for the user's go, like any edit.
6. **Clean up.** Bring the [normal diff back](#hunk-window) into the hunk window, then run `node <skill>/scripts/stack.mjs clean` (it deletes the ref and `<work>`). When the user edits the branch during the review, the stack is out of date: say so, clean up, and start again from step 1 when they want to continue.

## Slicing

- **One-way door**: hard to undo after merge or deploy. That covers schema and migrations, data writes and backfills, contracts other code or services read (API routes, DTOs, socket events, queue messages, shared types), config and infra, and removed behaviour or data. **Two-way door**: a revert fully undoes it (logic, prompts, refactors, logging, tests).
- Order: one-way slices first, then two-way. Inside each group, follow the order the data moves (schema → repository → service → tool → prompt).
- A slice is one idea a reviewer can judge alone, at most about 200 changed lines. A unit bigger than that is a slice of its own. Hunks of one file go to different slices when they serve different ideas.
- Tests go in the slice of the code they test.
- Wiring (imports, module and DI registration, lockfiles, generated files) goes in one last two-way slice titled "Wiring".
- The title says the behaviour in plain words, never a file name.
- When `build` says a unit does not apply, move it into the slice of the unit it builds on.

## Notes

Write the slice's notes to `<work>/notes-<n>.json` and load them with `hunk session comment apply --repo <root> --stdin --focus < <work>/notes-<n>.json`. `--focus` makes agent notes visible (they start hidden) and jumps to the first note.

```json
{ "comments": [{ "filePath": "src/a.ts", "newLine": 12, "summary": "2/5 · one-way · Title", "rationale": "Why: …\nCheck: …", "author": "split-review" }] }
```

- Line numbers are the file's lines at the slice commit; take them from `git show <sha>`. Use `oldLine` for a part that is only deleted.
- The first note sits on the first changed line of the first file hunk lists (`hunk session review --repo <root> --json`). Summary: `n/total · door · title`. Rationale: why the slice exists (two lines at most) and what to check.
- Then add one note per line that needs a careful read: a one-way-door line, a changed condition or default, a removed fallback. A note says what to check; bug hunting belongs to `/fresh-review`.

## Hunk window

The window is the Rex pane labeled `Changes` (`rex block ls`). When there is none, open it with `rex do -s "$REX_SESSION" -b "$REX_BLOCK" changes`. Address it with `--repo <root>`, or with its session id from `hunk session list` when several sessions share the repo.

- **Before slice 1**: when `hunk session comment list --repo <root> --type user` shows notes, they are the user's own from before the review; ask before clearing them.
- **Open slice n**: run `hunk session comment clear --repo <root> --all --yes`, then `hunk session reload --repo <root> -- show <sha>`, then load the notes. hunk anchors notes by file and line, not by commit, so a note left over from the previous slice would land on this one.
- **Normal diff back**: close the pane with `rex block close <id>` and open it again with the `changes` action. A reloaded hunk window no longer refreshes live, so loading the diff back into it is not enough.
