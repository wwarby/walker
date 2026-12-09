---
name: sync-shared-context
description: Pull relevant global preferences, rules, knowledge and skills from William's shared wwarby/claude-config repo into the current project, and update items copied earlier. Use when linking that repo to a new project, on a periodic sync, when William says "sync shared context" or "check the config repo", or before starting work in a project that hasn't synced in a while. The other direction (proposing lessons back) is learn-from-conversation.
---
<!-- shared: wwarby/claude-config skills/sync-shared-context @ 11605c7 -->

# Sync shared context into a project

`wwarby/claude-config` is the single source of William's global context. Claude Code on the MacBook loads it natively as `~/.claude`, but cloud sessions and Claude project threads can't, so each project keeps its own copy of what it needs. This skill brings that copy up to date.

## First run in a project

When William says "read my shared dev context rules" (or similar) in a project that hasn't used this repo before:

1. **Link the repo to the Claude project** so every future thread has it:
   - From a project thread with repository tools: attach `wwarby/claude-config` and save it to the project (`add_repo` with `save_to_project: true`; William approves the prompt). Ask for push access, so the project can commit learnings.
   - Otherwise, ask William to add it in the project's settings under Repositories (`wwarby/claude-config`).
   - In local Claude Code on the MacBook nothing is needed: it is `~/.claude`.
2. **Make it stick:** add the snippet from this repo's `README.md` ("How it is used") to the project's instructions. Project instructions are loaded in every conversation, which is what makes the shared rules reliable; a sync alone only helps threads that read the copied files. If you can't edit project instructions yourself, give William the snippet to paste.
3. **Run the first sync** (sections 1 to 5 below), so the rules that apply are copied into the project's repo and memory.
4. **Gap audit, once:** compare what the project actually has against the rules, and write down what's missing. Check at least: tests (coverage, integration tests, visual checks per `visual-qa`); disk hygiene (`scripts/clean.sh` to the contract, build locations and `scratch/` git-ignored, a "Disk hygiene" section in `CLAUDE.md`, no local copy of a global skill that contradicts it); local rules that contradict the global ones (asking William to merge, review or approve bug-fix releases; permanent deletes; legacy Antigravity material); localisation; telemetry (`app-telemetry`); support address, Gmail filter and the app's row in the support map; marketing site, SEO and mobile layout (`marketing-site`, `seo-and-aso`); store listing fields; no ads; release automation; pinned dependencies recorded; GitHub-hosted workflows on a private repo (macOS runners, runs on every push: `knowledge/solutions/github-actions.md`). Fix what's safe and small straight away, through PRs; list the rest for William, biggest gap first, with a recommendation each. Gaps that only matter at release (translations, store pictures) are noted, not fixed, while the app is still being shaped.
5. **Keep it fresh:** sync again when the project's sync record is more than a week old, when William asks, or at the start of any large piece of work. A project with a scheduled task may add a weekly sync to it.
6. **Contribute back:** at the end of each piece of work, run `learn-from-conversation`.
7. Tell William in a few lines what was linked, what was copied and where, and the audit's top gaps.

## 1. Read the shared repo

Fetch the latest `main` (clone it if the session has it linked; on the MacBook read `~/.claude` after `git -C ~/.claude pull`). Note the commit SHA. Read in this order, stopping when the rest clearly doesn't apply:

1. `CLAUDE.md`: always relevant. Its Map lists everything else.
2. `knowledge/README.md`, then only the knowledge files that match this project's stack or problems.
3. Skill descriptions (the frontmatter of each `skills/*/SKILL.md`), then the bodies of skills that match.

If this project's `CLAUDE.md` has a "Shared context" section with a last-synced SHA, read `git log --stat <sha>..origin/main` first: on a routine sync only what changed since then needs looking at.

## 2. Decide what applies

- **Always:** the global rules in `CLAUDE.md` (communication, git and PRs, autonomy, standards, code), except the note that this repo itself takes direct commits. Projects that don't build software still take communication and autonomy.
- **By relevance:** a knowledge file or skill only if it matches this project's platforms, stack or kind of work. A Garmin skill doesn't belong in a web app.
- **Always, for a project that builds anything on the Mac:** `disk-hygiene`. It replaces any older local disk or clean-up skill: remove the local one in the same PR.
- **Always, once:** `learn-from-conversation` and this skill, so the project can sync and contribute without help.
- **Never:** MacBook machinery (`hooks/`, `settings.json`, `scripts/bootstrap.sh`) into a project that never runs on the Mac.

## 3. Copy it in

Where it goes depends on what the project has:

- **A repo:** the global rules go in a `## Shared rules` section of the repo's `CLAUDE.md` (or a `docs/shared-context.md` it links to, if that section would pass about 150 lines). Skills go in `.claude/skills/<name>/` with their `references/` and `scripts/`. Knowledge goes alongside the shared rules, or in `docs/` with a pointer.
- **No repo** (a Claude project without code): the project's instructions or memory, condensed to what the project uses, with the source path for each item.

Mark every copied block or file with its source so the next sync can find and update it, and so nobody edits it locally by mistake:

```
<!-- shared: wwarby/claude-config CLAUDE.md#communication @ 1a2b3c4 -->
```

At the top of a copied skill, put the same marker as the first line after the frontmatter.

Then add or update the project's sync record in its `CLAUDE.md`:

```
## Shared context
Synced from wwarby/claude-config @ <sha>. Items marked `<!-- shared: ... -->` are copies: change them upstream (learn-from-conversation), not here. Project-specific rules below override them.
```

## 4. Update and prune

- A marked item whose source changed: replace it with the new text.
- A marked item whose source was removed or renamed upstream: remove or rename it here too.
- A marked item that was edited locally: don't overwrite blindly. If the local edit is a project-specific refinement, move it out of the marked block into a project section. If it's a global improvement, propose it upstream with `learn-from-conversation`, then take the upstream text.
- Project rules that now duplicate a shared one: remove the project copy. Project rules that deliberately differ: keep them, under a clear project heading, since the project's own rules win.

## 5. Land it

Make the changes through the project's normal flow (a PR in a repo). Description: the SHA synced to, items added, updated and removed, and any conflict between a shared rule and a project rule. Tell William in one line, with the link. Nothing changed? Say so in one line; don't open an empty PR.
