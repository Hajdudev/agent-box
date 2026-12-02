---
name: why
description: Use when the user types /why, or asks why something happens ("why is X…", "what's the actual problem?") — find the root cause and explain it plainly without editing any files.
---

# Why

Investigate only. The user decides the fix after reading the answer.

1. Do not edit, create, or delete any files. Do not run commands that change state (deploys, writes, commits).
2. Reproduce the issue if possible. Test several inputs (for example 1, 2 and 3+ guests, or two cities) before saying a bug happens "always".
3. Answer in exactly this shape, in plain words, no jargon:

   - **What's wrong:** one sentence.
   - **Why:** one or two sentences with a concrete example using real values.
   - **Where:** `file:line`.
   - **Smallest fix:** one sentence, naming the files and roughly how many lines change.

4. End with: "Want me to apply the smallest fix?" Then stop and wait.
