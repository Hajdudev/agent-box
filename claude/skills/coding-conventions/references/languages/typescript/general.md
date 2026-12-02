# TypeScript Conventions

## Optimize for cognitive simplicity

Code should read top-down like business English. A reader should understand the domain flow before reading implementation details.

Use this shape:

1. Validate the input.
2. Load the required data.
3. Derive the domain values.
4. Return the business decision.

### Functions and abstractions

Keep each function at one abstraction level. The top-level function should orchestrate domain steps; lower-level functions should own implementation details.

A helper earns its existence when it names a meaningful multi-step domain operation, contains reused policy, or hides external-system complexity. Keep obvious one-line calculations and trivial property access inline; do not create wrappers that only rename a single expression.

Use `is`, `has`, `can`, or `should` prefixes for boolean functions and variables. Prefer explicit domain names over generic aliases such as `Settings`, `Hit`, `Reader`, or `Data` when a clearer name exists.

A `map`/`filter`/`flatMap` chain may stay inline when it expresses one obvious transformation. Extract nested or mixed-responsibility chains behind one meaningful domain function.

### Files and size

A file earns its existence when it owns an independently understandable responsibility. Do not split code into `types` or `helpers` files merely for visual tidiness.

Keep the implementation proportional to the business rule. Do not optimize a line-count target when doing so increases cognitive load, and do not introduce architecture disproportionate to a small behavior change.

### Inputs and external contracts

Prefer named object inputs such as `{ startDate, endDate }` over positional tuples such as `[startDate, endDate]`.

At external API boundaries, verify field names and semantics against official documentation or representative payloads. Never invent semantics from ambiguous values.

### Text apart from logic

Multi-line prompt or message text never sits inside a function's logic. Name it as a template function at the top of the file, or in the feature's constants file: `STATUS_NOT_MATCHED_PROMPT({ statusNames, places })`. The function body only decides which text to use and with which values. Short labels (`'city not recorded'`) may stay inline.

### One step, one function

A new strategy is its own step in the caller's list, not a branch hidden inside another step's function: `byOutline → byGoogleArea → bySameCity`.

### Pre-refactor readability gate

Before a structural refactor, show:

1. The intended top-level code shape.
2. The proposed helper functions, with one sentence explaining why each exists.
3. The proposed files, with one sentence explaining why each exists.

Confirm that this matches the requested reading experience before implementation. Prefer flows such as:

```ts
const schedule = await scheduleReader.read(candidate.productCode);
const bookingTimes = getBookingTimes(schedule, candidate, travelDates);
const deadline = now.plus({ minutes: cutoff }).toMillis();

return shouldKeepProduct(bookingTimes, deadline);
```

## Prefer declarative service calls over substantial inline callbacks

Do not pass substantial inline async functions as configuration when they contain I/O, pagination, error translation, or multi-step business logic. Encapsulate that behavior behind a named method or injected service so the call site states what it does instead of how it does it.

Prefer named function references when a callback remains necessary. Small, obvious callbacks used with operations such as `map`, `filter`, and `some` are acceptable.

### Avoid

```ts
const candidatePage = await searchViatorCandidatesWithCutoff({
  loadPage: async ({ size, searchAfter }) =>
    opensearchClient
      .searchRaw({
        index: PROVIDER_INDEXES.VIATOR,
        body: { query, size, sort, search_after: searchAfter },
      })
      .catch(convertOpenSearchError),
  scheduleReader,
  startDate,
  endDate,
  pageSize,
});
```

This call site exposes page-loading mechanics, infrastructure access, and error handling inside an argument.

### Prefer

```ts
const candidatePage = await viatorCutoffSearch.search({
  query,
  sort,
  pageSize,
  searchAfter,
  startDate,
  endDate,
  operation: "chatExperienceSearch",
});
```

The service owns OpenSearch paging, cutoff evaluation, dependencies, and error translation. The caller supplies only search intent and inputs.

## Tests

Follow the repository's test rules. Keep the tests you write (no temporary specs) and test only the new behavior; once they pass, `git add` them and nothing else. Never delete tests that already existed in the repository.
