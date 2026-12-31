import { spawnSync } from "node:child_process";
import { globSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { array, looseObject, number, object, parse, string, type GenericSchema } from "valibot";
import { expect, test } from "vitest";

/**
 * src/ here is code that must fail. Each line says which rules should catch it, so a rule that stops working fails this
 * test. That happens when a folder is renamed, a config is loosened or an upgrade drops a rule.
 */
const here = import.meta.dirname;

function run<T>(tool: string, args: string[], output: GenericSchema<unknown, T>): T {
  const result = spawnSync(join(here, "../../node_modules/.bin", tool), args, { cwd: here, encoding: "utf8" });
  try {
    return parse(output, JSON.parse(result.stdout));
  } catch {
    throw new Error(`${tool} did not print what was expected:\n${result.stdout}${result.stderr}`);
  }
}

const Oxlint = object({
  diagnostics: array(
    looseObject({
      code: string(),
      filename: string(),
      labels: array(looseObject({ span: looseObject({ line: number() }) })),
    }),
  ),
});
const AstGrep = array(
  looseObject({ ruleId: string(), file: string(), range: looseObject({ start: looseObject({ line: number() }) }) }),
);

function reported(): string[] {
  const oxlint = run("oxlint", ["-c", "canary.config.ts", "--no-ignore", "-f", "json", "src"], Oxlint);
  const astGrep = run("ast-grep", ["scan", "--json", "src"], AstGrep);
  return [
    // a code looks like "typescript(no-explicit-any)"
    ...oxlint.diagnostics.map((d) => `${d.filename}:${d.labels[0]?.span.line} ${/\((.+)\)$/.exec(d.code)?.[1]}`),
    ...astGrep.map((d) => `${d.file}:${d.range.start.line + 1} ${d.ruleId}`),
  ];
}

function expected(): string[] {
  return globSync("src/**/*.{ts,tsx}", { cwd: here }).flatMap((file) =>
    readFileSync(join(here, file), "utf8")
      .split("\n")
      .flatMap((line, i) => {
        const rules = /expect: (.+)$/.exec(line)?.[1]?.split(" ") ?? [];
        return rules.map((rule) => `${file}:${i + 1} ${rule}`);
      }),
  );
}

test("every rule still catches the mistake it is for", () => {
  expect([...new Set(reported())].toSorted()).toEqual(expected().toSorted());
});
