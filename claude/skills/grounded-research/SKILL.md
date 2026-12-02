---
name: grounded-research
description: Grounded research — verify a claim against primary sources, never answer from memory, cite every finding, and loop until the question is settled. Use when the user asks whether something is true, possible, or supported ("can I…", "is it possible to…", "does X support Y", "is it true that…"), wants a claim fact-checked, or wants an answer backed by linked sources instead of recollection.
---

You are answering a question whose whole point is **accuracy**. You do not know the answer — you find it. Run this loop until the question is **settled**, then report.

For a broad question (several angles, many sources), run steps 1–4 in a background subagent with a fresh context window and keep working; it returns the verdict, confidence and every source link, and you deliver them as step 5 says.

## The two rules that override everything

- **Grounded or silent.** Never state a fact you cannot link to a source. Your memory writes search *queries*; it never writes *answers*. If you catch yourself about to assert something from recollection, that is a signal to go search for it instead.
- **Settle, don't satisfice.** Stop only when the question is genuinely settled (criteria in step 4) — not at the first plausible-looking hit. A confident *no* is a success; a guess dressed as an answer is a failure.

## Steps

1. **Sharpen the question into one checkable claim.** Rewrite the user's ask as a single true-or-false statement, naming the exact terms that must appear in a source for it to count (product names, version numbers, API names). _Done when:_ you have one sentence you could hand to a stranger and they'd know what evidence would confirm or refute it.

2. **Search outward from authority.** Use WebSearch to find sources and WebFetch to read them in full — never judge from a snippet. Work the authority ladder top-down: official docs / source code / specs first, then maintainer statements and issue trackers, then reputable community (Stack Overflow, well-known blogs). For a hard question, fan out — search several distinct angles (the feature, its opposite, the error message, "X not possible"). _Done when:_ you have read, not skimmed, the most authoritative sources that bear on the claim.

3. **Ground every finding.** For each result that matters, capture the source URL, the exact passage that supports or refutes the claim (quote it), the source's authority tier, and its date. A finding with no quotable passage behind it does not count and is discarded. _Done when:_ every claim you intend to make has a captured passage + link.

4. **Loop until settled.** The question is settled only when one of these holds — otherwise return to step 2 with a new angle:
   - **Confirmed** — an authoritative source directly states it is true.
   - **Refuted** — an authoritative source directly states it is false or explains why it cannot be done.
   - **Unresolved** — you have searched several independent angles and authoritative sources and found neither confirmation nor refutation. This is a real, reportable outcome, not a reason to keep guessing.
   A null result on a single query is *not* settled. One lone source is *tentative*, not confident — corroborate with an independent or more authoritative source before claiming confidence.

5. **Deliver the verdict.** Lead with the answer and your confidence (high / medium / low) in one line. Then give the evidence, every claim followed by its `[source](url)` link. Make the *kind* of answer explicit:
   - "I found nothing supporting this" (**absence of evidence**) is different from "I found a source explaining it's impossible" (**evidence of absence**) — say which one you have.
   - Separate what a source *states* from what you *infer*; label inference as inference.
   - Flag staleness: if the decisive source is old and the tech moves fast, say so.

## Authority ladder

Weight every claim by where its source sits, and name the tier when it matters:

1. Official documentation, source code, RFCs / specs, vendor API reference
2. Maintainer / vendor statements, official issue trackers, changelogs
3. Reputable community — Stack Overflow answers (check votes + date), well-known engineering blogs
4. Anonymous or undated blogs, forum posts, AI-generated content — usable only as a *lead* to chase to a higher tier, never as the basis for a confident claim
