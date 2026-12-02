---
name: implement
description: "Implement a piece of work based on a spec or set of tickets."
disable-model-invocation: true
---

Copied from the `implement` skill in mattpocock/skills 1.3.1 (MIT, `~/.claude/licenses/mattpocock-skills-MIT.txt`), without the full typecheck and full test suite, and reviewed with `fresh-review`.

Implement the work described by the user in the spec or tickets.

If the user passes a ticket reference, fetch it from the issue tracker and state its title before starting. If the reference is ambiguous, ask.

Call the Skill tool with "mattpocock-skills:tdd" where possible, at pre-agreed seams.

Run the spec files you changed, regularly. Leave the full test suite and the full typecheck to CI.

Once done, call the Skill tool with "fresh-review" to review the work.

Commit your work to the current branch.
