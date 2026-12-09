---
name: learn-from-conversation
description: Review the current conversation (or a span of work) for durable, global lessons about William — preferences, tech choices, ways of working, solved technical problems, reusable procedures — and commit them to the shared wwarby/claude-config repo. Use at the end of a piece of work, when William says "learn this", "remember this globally" or "what did we learn", or on a periodic review. Not for lessons that only matter in the current project: those go in that project's own CLAUDE.md.
---
<!-- shared: wwarby/claude-config skills/learn-from-conversation @ 11605c7 -->

# Learn from a conversation

Goal: anything one project discovers that would help every project ends up in `wwarby/claude-config`, routed to the right file, without duplicates or bloat.

## 1. Get the repo

- On the MacBook it is `~/.claude`, on `main`: `git -C ~/.claude pull --rebase` first.
- Elsewhere: the repo must be linked to the session or project, with push access. Clone or fetch it and work on the latest `main`. If it isn't reachable, tell William in one line and list the candidates in your reply instead.

## 2. Collect candidates

Read back over the conversation and note each thing that fits one of these:

| Kind | Signal | Example |
|---|---|---|
| Preference | William states or corrects how he wants something | "Don't ask me to review PRs" |
| Tech choice | A technology was picked or rejected for a reason that generalises | "Playwright over Puppeteer for screenshot framing: ..." |
| Way of working | A process William asked for, or one that clearly worked | "One PR per idea even if asked in one message" |
| Solved problem | Something cost real effort to diagnose and will recur elsewhere | A toolchain error, a platform quirk, an API gotcha |
| Procedure | A multi-step task likely to be repeated in other projects | Releasing to a store, setting up a scheduled task |

Keep a candidate only if **all** hold:

- **Global**: would help in a different project. Project-only facts go in this project's `CLAUDE.md` instead.
- **Durable**: still true next month. No dated narrative, no machine-state snapshots, no one-off workarounds for a bug that's already fixed.
- **Evidenced**: William said it, or it was proven in this conversation (a passing test, a working fix). Don't promote a guess.
- **Safe**: no secrets, tokens, passwords or other people's data. The repo is private, but treat it as shareable.

Nothing qualifies? Say so in one line and stop. An empty run is a fine result.

## 3. Check against the repo

For each candidate, grep the repo (`CLAUDE.md`, `knowledge/`, `skills/`) for the topic.

- **Already recorded, same meaning**: drop it.
- **Recorded but incomplete**: extend that line or section; don't add a second one.
- **Contradicts what's recorded**: don't overwrite silently. Ask William first, quoting the old text, the new text and the evidence; commit only once he agrees.

## 4. Route and write

Follow the routing in `context-maintenance` (one fact, one home; pointers elsewhere):

- Rule or preference needed in most sessions → `CLAUDE.md`, the section that owns it, one or two lines.
- Tech choice → `knowledge/tech-choices.md`, under its area: the choice, why, what it beat.
- Solved problem → `knowledge/solutions/<topic>.md` (one file per tool, platform or library; create it if missing, and add its row to `knowledge/README.md`). Each problem: **Symptom** (the exact error text where there is one, so it's searchable), **Cause**, **Fix**.
- Procedure → extend the skill that owns the topic; a new `skills/<name>/SKILL.md` only when no existing skill would trigger on the same request. Follow "Writing a skill" in `context-maintenance`, and add the skill to the Map in `CLAUDE.md`.

Write in the repo's voice: terse, British spelling, no emoji, the lesson not the story.

## 5. Commit to main

This repo takes commits straight to `main`, no pull requests (William's rule for this repo only).

- One commit per topic. Imperative subject; the body says why, the kind of lesson, and the source project.
- `git pull --rebase` then `git push` (on the Mac the post-commit hook pushes). If the push is rejected because `main` moved, pull with rebase and push again; never force-push.
- Tell William in one line what you added and where.

## 6. Keep the project in step

If the lesson also changes how the current project should behave, make that change in the project too, in the same piece of work, rather than waiting for the next sync.
