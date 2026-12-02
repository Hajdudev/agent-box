---
name: coding-conventions
description: Use when planning, writing, modifying, reviewing, or explaining code in any language or repository.
---

# Coding Conventions

## Purpose

Apply the user's personal coding conventions where the repository does not
already decide. A repository's documented rules and existing patterns win over
personal conventions.

## Required workflow

Before producing a technical plan, code change, or code review:

1. Detect the relevant language, role, framework, and activity.
2. Look under `references/` for every applicable Markdown file.
3. Read all applicable files completely before acting.
4. State which convention files were loaded. If none apply, state that no
   personal convention is defined for this context.
5. Apply the loaded conventions throughout the work.

For an applicable context, load files from the most general to the most
specific locations that exist:

```text
references/shared/*.md
references/languages/<language>/general.md
references/languages/<language>/<role>.md
references/languages/<language>/<activity>.md
references/frameworks/<framework>/*.md
```

Examples of `<role>` are `backend` and `frontend`. Examples of `<activity>`
are `testing`, `review`, and `architecture`.

## Precedence

Use this order when guidance conflicts:

1. Direct instructions from the user for the current task.
2. Explicit requirements of the current project or task.
3. Existing repository patterns.
4. Personal convention files loaded by this skill.
5. General ecosystem practices.

When a repository rule or pattern conflicts with a personal convention, follow
the repository and say in one line which personal rule was set aside. Never
edit convention files as a side effect of another task.

## Empty convention set

An empty `references/` directory is valid. It means the user has not defined
personal conventions yet. Continue the task using explicit project
requirements and sound engineering judgment after reporting that state.
