# Linting

| Where                    | What it checks                                                                     | How the rule itself is tested     |
| ------------------------ | ---------------------------------------------------------------------------------- | --------------------------------- |
| `.prettierrc.json`       | Layout. Nobody argues about it.                                                    |                                   |
| `tsconfig.base.json`     | Types                                                                              |                                   |
| `oxlint.config.ts`       | General mistakes, type-aware checks, size limits, and which folder may import what | `lint/canary/`                    |
| `lint/ast-grep/rules/`   | Mistakes specific to this game                                                     | `lint/ast-grep/tests/` and canary |
| `tests/shared/*.test.ts` | Facts about the whole repo, such as names only being in `names.ts`                 |                                   |
| `.githooks/pre-commit`   | All of the above except the canary, and the tests that take a second or two        |                                   |
| `.githooks/pre-push`     | Room tests still pass on a slow computer. Stops a push, not a commit               |                                   |
| `CODING_STANDARDS.md`    | Judgment calls. Nothing fails, a reviewer has to notice.                           |                                   |

`oxlint.config.ts` starts from [Cloudflare's preset](https://github.com/cloudflare/oxlint-config).

A failing check stops the commit and says what to write instead:

![A commit stopped because a server timer waits a fraction of a millisecond](commit-stopped.webp)

So does a unit test that fails:

![A commit stopped because a test file spells out three display names](commit-stopped-test.webp)

A push that changes the room tests runs them as if the computer were slow:

![A push stopped because four room tests fail on a slow computer](push-stopped.webp)

## Adding a rule

Use the first of these that can do it:

1. **Change the design or the types** so the mistake cannot be written.
2. **Turn on an Oxlint rule.** `npx oxlint --rules` lists them.
3. **Write an ast-grep rule** in `lint/ast-grep/rules/`, with a test file next door. The `message` says what is wrong and the `note` says what to write instead. Oxlint is the only one of the two that knows types.
4. **Write a test**, if it takes more than one file to see the problem.
5. **Add a line to `CODING_STANDARDS.md`**, if it takes judgment.

Then add the mistake to `lint/canary/src/` with `// expect: <rule>` and run `npm test`. The canary catches a rule that silently stops working, for example because a folder was renamed.

ast-grep reads `.ts` and `.tsx` as two languages, so a rule for both needs two files. See `no-fixed-seat`.

## Turning a rule off

One line at a time, naming the rule and the reason:

```ts
// oxlint-disable-next-line typescript/no-unsafe-type-assertion -- only this file writes attachments
// ast-grep-ignore: no-fixed-seat -- the tutorial always seats the player first
```

A rule that keeps firing on good code is a bad rule. Remove it.
