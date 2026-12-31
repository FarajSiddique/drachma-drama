# Coding standards

For reviewers. Only judgment calls belong here. If a tool could check it, write a rule instead (see `docs/linting.md`).

- **Bad states cannot be written.** Give each case its own `kind` with only the fields it has, like `Phase` in `match.ts`, rather than one type full of optional fields.
- **Outside data is checked once, where it arrives.** Parse it with valibot in `protocol.ts`, then trust the type.
- **The rules never wait for the screen.** `shared/` returns what happened. Clients decide how long to show it.
- **One owner for each piece of state.** Everything that must survive a restart goes through `save` in `room.ts`.
- **One list, not two kept in step.** Derive the second from the first.
- **Balance numbers live in `economy.ts`**, including the ones that only appear in a card's text. A minigame has its own `tuning.ts`.
- **Tests check what a player or a connected client would see**, in the real Workers runtime. They fail when that breaks, and only then.
- **Comments say why.** A trap, a limit, a decision. Not what the next line does.
