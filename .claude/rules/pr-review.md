# Pull Request Review Policy

- Never merge a PR while any review comment thread (from a human reviewer or a bot such as GitHub Copilot) remains unresolved.
- Before merging:
  1. Inspect all PR review threads via `gh api graphql`.
  2. For every valid suggestion, apply the fix, verify tests/builds pass, push the update, reply explaining the fix, and resolve the thread.
  3. For any invalid or out-of-scope suggestion, reply concisely explaining why and resolve the thread.
  4. Re-check after pushing in case bots post follow-up comments; only merge once every review thread is resolved.
