# Working on Drachma Drama

- `npm run check` (formatting, lint, types) runs on every commit and in CI. `npm run fix` repairs what it can.
- `docs/decisions/` says why things are built this way. Read the ones your change touches before you design it.
- `CODING_STANDARDS.md` holds what a checker cannot judge. Read it before you review a change.
- Fix the code when a rule fails. Turning a rule off or loosening it needs Faraj's approval, in the PR.
- When Faraj corrects you, or a PR is finished, run the `retro` skill (`.claude/skills/retro/SKILL.md`). It turns mistakes into checks.
