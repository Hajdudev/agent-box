# Misses

Big cuts the user found that the inventory missed. One entry per miss, added at the end of a run with the user's OK.

## 2026-11-23 DEV-19209 lifestyle map undo

- Missed: undo replayed the whole edit history every time (~300 code, ~600 spec lines).
- Found by the user: "why not keep versions, so undo goes back one?"
- Fix: each saved map stores the id it was built on; undo loads that id. Saved ~280 code, ~550 spec lines; 3 edge cases changed, user accepted.
- Pattern: code that works out again what it could have saved.
