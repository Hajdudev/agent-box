---
name: shrink
description: "Shrink a feature that already works to its smallest clean diff: reuse what the repo has, grill the decisions, then refactor with the specs green."
argument-hint: "fixed point (branch, commit); default: the merge-base with the default branch"
disable-model-invocation: true
---

Borrows the fresh sub-agent axes of `code-review` and the deletion test of `codebase-design` from mattpocock/skills (MIT, `~/.claude/licenses/mattpocock-skills-MIT.txt`).

The feature works and the user likes it. Its behaviour is the spec; the code behind it is a draft, grown piece by piece. This skill turns the draft into the **smallest diff** that keeps that behaviour: everything the repo already has is reused, everything left reads like business English, and the specs stay **green** after every cut.

## Process

### 1. Pin the reference version

The fixed point is what the user named; otherwise the merge-base with the default branch: `git merge-base HEAD "$(git symbolic-ref --short refs/remotes/origin/HEAD)"`. The change is `git diff <fixed-point>` plus the untracked files from `git status --porcelain`.

Run `scripts/save-reference.sh` from the repo. It saves the working tree, untracked files included, as the branch `<branch>-reference`, and leaves the working tree, the index and `HEAD` as they were. This **reference version** is the primary source for the rest of the skill: a behaviour question is settled by reading or running it.

Measure the change: lines added and removed, code and specs counted apart (`git diff --numstat <fixed-point>`, plus `wc -l` on the untracked files).

Done when the reference branch exists and both line counts are written down.

### 2. Take the inventory

Spawn two sub-agents in parallel, each with a fresh context window: the session that wrote the code never judges it. Both get the diff command, the untracked files, and the standards sources listed in step 3 of `~/.claude/skills/fresh-review/SKILL.md` (repo rules win over personal ones).

**Reuse sub-agent**: for every function, type, constant, query, word list and prompt rule the change adds, search the repo for something that already does the job: the same behaviour, a near twin to extend, a shared util or lexicon. Report each as `reuse <symbol> (file:line)` or `none found`, with the search it ran.

**Shape sub-agent**: call the Skill tool with "codebase-design" for the deletion test, and read `~/.claude/skills/shrink/references/misses.md` (big cuts earlier runs missed). Report each finding with its hunk:

- logic duplicated inside the change → merge;
- helpers and types that fail the deletion test (pass-throughs, one-expression wrappers) → inline;
- main paths that don't read as business English at one level of abstraction → rewrite;
- specs that assert which mock was called, or repeat another spec's case → cut;
- behaviour nobody asked for, and changes to shared code other features call (name each caller) → question;
- the biggest piece of the change: why is it this big? Name what it keeps working out again that one saved field could answer, and the redesign that saves it → question, with the edge cases that change.

Merge both reports into one **inventory**: every symbol the change adds carries exactly one **verdict** (reuse, merge, inline, rewrite, cut, question, keep) with its evidence as `file:line`.

Done when every added symbol has a verdict.

### 3. Grill the questions

Call the Skill tool with "grilling". The frontier is every question verdict: a cut the user would see, a shared-code change other features feel, scope beyond the feature. Recommend the answer that keeps the diff smallest. Implementation choices are yours: pick one and state it.

Done when every question verdict has the user's answer.

### 4. Show the cut list

Turn the inventory into a **cut list**, in this order: reuse, merge, inline, rewrite, cut. One line per cut: what goes, what replaces it, the lines it saves, the behaviour change (none, or the answer from step 3). End with code and spec lines, before → after, as estimates.

Wait for the user's go.

### 5. Cut, green

Call the Skill tool with "coding-conventions" before the first edit. Apply the cut list one cut at a time. After each cut, run the specs of every file it touched and typecheck those files; the next cut starts once they are green. A red spec means the cut changed behaviour: compare with the reference version, then fix the cut, or put it back and mark it skipped.

Done when every cut is applied or skipped with its reason.

### 6. Measure and review

Measure the change again, the same way as in step 1. Call the Skill tool with "fresh-review".

Report: code and spec lines before → after, the cuts applied, the cuts skipped and why, the reference branch, and both review reports.

Then ask the user whether this run missed a big cut they found themselves. If yes, add an entry to `references/misses.md` in the shape of the ones there, with their OK.
