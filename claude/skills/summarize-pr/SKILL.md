---
name: summarize-pr
description: One private page that shows the direction of a PR (Before/Now, decisions, the code that matters, open review threads, tests) so it can be reviewed without reading every line.
argument-hint: "[PR number, URL or branch; default: the PR of the current branch]"
disable-model-invocation: true
---

# Summarize PR

Make one page that lets the user review a PR (theirs or a colleague's) by reading only its **direction**: what changed and why, the decisions, and the code that sets them. AI reviewers already check the **mechanics**, so the page leaves those out.

GitHub is read-only for this skill: read it only through `gather.sh` and `git`. Never edit the PR, comment, review or push.

`<skill>` is `~/.claude/skills/summarize-pr`. `<dir>` is `<scratchpad>/pr-<number>`.

## Steps

1. **Gather.** From the repo of the PR, run `bash <skill>/scripts/gather.sh <dir> [<pr>]`. It writes `pr.json`, `description.md`, `files.tsv`, `full.diff` and `threads.json` (open review threads that a person started, on the current diff), and prints a summary. Done when the summary prints.
2. **Read.** Read `description.md`, `threads.json` and `full.diff`, then the changed code at the head commit (`git show <head sha>:<path>`) until you can name each contract between parts and the line where behavior changes. Done when every file in `files.tsv` is sorted as direction or mechanics.
3. **Write.** Copy `<skill>/templates/page.html` to `<dir>/<repo>-<number>.html`. Fill each `{{…}}` slot; repeat or delete the example blocks (sections, decisions, notes, diffs, threads, test files) as the content needs. Follow [Content](#content). Done when `grep -c '{{' <file>` prints 0.
4. **Publish.** Publish the file with the Artifact tool (icon `code`, a one-sentence `description`). On a re-run in the same session, publish the same path so the URL stays. Reply with the link, the Before/Now in two lines, and any test whose code name misstates what it checks.

## Content

### Direction and mechanics

- **Direction (show):** new or changed types, signatures and contracts between parts, at both ends (where the value is made and where it is read); the line where behavior changes; queries, schema and data writes; text an AI model reads (prompts, tool definitions: show the text, not the code that builds it); a removed safety net (a deleted try/catch or fallback, on the old side); a kept legacy path.
- **Mechanics (leave out):** imports, module and DI wiring, DTO plumbing, renames and moves that keep behavior, input guards, logging, test code. A change repeated at many call sites is shown once, with `//! Same for the other callers`.
- Shown changed lines stay under about 20% of the PR's additions + deletions. Over it, cut a diff that repeats a pattern before cutting text that explains a diff.

### Page order

1. **Header:** the PR title exactly as on GitHub. Then **Before** / **Now**: what a user or caller saw before and sees now, in plain words. Then one note each for the motivation, out of scope and follow-ups from the description. Leave out QA steps, CI claims and how the work was assigned.
2. **Decisions about the whole PR**, at the end of the header.
3. **One section per part of the system**, in the order the data moves (for example repository → service → chat tool). Name it after the part, never the file. Each section: its decisions, then the why that the diff cannot show (one or two sentences), then its diffs. Section ids are lowercase ASCII words joined by hyphens.
4. **Tests.**

### Decisions

A decision is a choice that shapes the PR and that a reviewer could want done differently: which data source, where a check lives, what happens on failure, what gets cached.

- Take each decision the description states, in the author's words.
- Add each one you find in the code that the description leaves out, with the **Found by AI** label. Done when every behavior a caller can observe is either a decision or plainly mechanics.
- Title: the choice. Body: the reason (from the description or the code, else "Reason not stated") and the trade-off.

### Diffs

- Write each diff as a shortened unified diff at column 0: `+` added, `-` removed, a space for unchanged. Keep the enclosing function or class line so the reader knows where the code sits. Use `// ...` for left-out statements, `/* ... */` for left-out expressions, and `@@` alone on a line for a gap.
- Show code that exists on both sides on both sides, shortened the same way, so it reads as unchanged.
- A page comment starts with `//!` (the page shows it muted as `//`). Use it only for a why the code does not carry, or to say that other places make the same change.
- Code lines are at most 100 columns, in the repo's indentation.
- `data-line` is the first changed line at the head commit. Leave it out for a deleted file.

### Review threads

Show every thread in `threads.json` inside the diff of its code, quoting the commented line in `.thread-on`. Comments go in thread order, as simple HTML (`<p>`, `<code>`, `<a>`). Cut a long reply to its first paragraph.

### Tests

- Show the tests that state a non-obvious property, grouped by file, marked `added`, `modified` or `removed`. Use the `it("…")` text as the name.
- Read each shown test's full body at the head commit. When its name says something the assertions do not check, show a name written from the assertions and report the code name in the reply.
- Show every test the PR removes (an `it(` or `test(` name on a `-` line of `full.diff` that no `+` line brings back), unless a renamed test checks the same behavior. A removed test has no `data-line`.

### Words

- Write for an engineer at the company who does not know this code. Name things in plain words; add the code name in `<code>` only when the reader needs it to find the thing.
- Explain a domain term once, at its first use, as `<dfn title="One plain sentence.">term</dfn>`.
- Keep the author's words, fixing only typos, jargon and filler.
