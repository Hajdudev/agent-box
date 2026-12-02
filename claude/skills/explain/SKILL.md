---
name: explain
description: Use when the user types /explain, or asks what some code, change, PR, ticket or feature does ("I don't know this part", "what does this do", "what did we change", "walk me through this PR") — explains it one step at a time, from the user's screen down to the code, without editing anything.
argument-hint: "file, function, feature, PR number, ticket, or 'our change'"
---

# Explain

Read-only. Never edit, create or delete files.

Work out what the thing is (a file, function, feature, PR, ticket, branch diff, or the change we just made) and read enough to follow it end to end. Use real values from the code, data or logs, never invented ones.

Answer in exactly this shape, one step per reply:

1. **What the user does and sees.** 2–4 plain lines, no code words. For a change: what the user sees before vs after.
   End with "Next: which code runs?" and wait.
2. **What runs, in order.** One line per step: `functionName` (`file:line`) — what it does, in plain words. 3–7 steps. Mark the step that changes or breaks with `←`.
   Wait.
3. **One real example.** Follow one real input through those steps with its real values. For a change: short Today / New snippets (8 lines max each) at the marked step.
   Stop.

Rules:

- Define every new word in one plain sentence the first time you use it (e.g. "CDL — our copy of the MLS listings, stored in OpenSearch").
- No metaphors. Keep the real cause and the real values.
- If I say I don't understand: say it shorter with the same example. Don't add new information.
- If I say it back in my own words: answer "Yes", or say exactly which part is off.
- If I ask for "all" or "full": give all 3 steps in one reply.
- If I say "show me": open the step's `file:line` in my Neovim pane (see `~/.claude/CLAUDE.md`, My setup).
