import cloudflare from "@cloudflare/oxlint-config";
import { defineConfig } from "oxlint";

const NO_SERVER = { group: ["**/server/**", "cloudflare:*"], message: "client/ cannot import server code." };

/**
 * General rules, type checks and import boundaries. Rules about this game's own code are in lint/ast-grep/.
 * lint/canary/ holds code that must fail, so a rule that stops working is noticed.
 */
export default defineConfig({
  extends: [cloudflare],
  env: cloudflare.env,
  ignorePatterns: ["dist/**", ".cloudflare/**", "lint/canary/src/**"],
  // Types are checked by `npm run types`, because each folder has its own tsconfig.
  options: { typeAware: true, typeCheck: false, reportUnusedDisableDirectives: "error" },
  categories: { correctness: "error", suspicious: "error" },
  rules: {
    // Seat 0 is a real player, so a number is never used as a yes or no.
    "typescript/strict-boolean-expressions": [
      "error",
      {
        allowNumber: false,
        allowNullableBoolean: true,
        allowNullableObject: true,
        allowNullableString: true,
        allowString: true,
      },
    ],
    "typescript/no-deprecated": "error",
    "typescript/no-unnecessary-condition": "error",
    "typescript/prefer-nullish-coalescing": "error",
    "import/no-cycle": "error",
    "no-console": ["error", { allow: ["warn", "error"] }],
    "no-param-reassign": "error",

    // Size limits. Split the code rather than raising these.
    complexity: ["error", 15],
    "max-depth": ["error", 4],
    "max-lines": ["error", { max: 400, skipBlankLines: true, skipComments: true }],
    "max-params": ["error", 5],

    // House style.
    curly: ["error", "multi-line"],
    "typescript/array-type": ["error", { default: "array" }],

    // Off: made for React, or matters of taste.
    "import/consistent-type-specifier-style": "off",
    "import/no-namespace": "off",
    "import/no-unassigned-import": "off",
    "jsx-a11y/prefer-tag-over-role": "off",
    "react/no-unknown-property": "off",
    "react/react-in-jsx-scope": "off",
    // Off: rejects "nickname", which is a valid HTML value.
    "jsx-a11y/autocomplete-valid": "off",
    // Off: `return socket.close()` is fine. TypeScript's noImplicitReturns catches the real mistake.
    "typescript/consistent-return": "off",
  },
  overrides: [
    {
      files: ["src/shared/**"],
      rules: {
        "no-restricted-imports": [
          "error",
          {
            patterns: [
              {
                regex: "^([^.v]|v[^a])",
                message: "shared/ is rules only: no three.js, Preact, Cloudflare or Node imports.",
              },
              { group: ["**/client/**", "**/server/**"], message: "shared/ cannot depend on client/ or server/." },
            ],
          },
        ],
      },
    },
    {
      files: ["src/client/**"],
      rules: {
        "no-restricted-imports": ["error", { patterns: [NO_SERVER] }],
      },
    },
    {
      files: ["src/client/scene/**"],
      rules: {
        // This replaces the rule for client/ above, so it repeats it.
        "no-restricted-imports": [
          "error",
          {
            patterns: [
              NO_SERVER,
              {
                // Anything up a folder except ../../shared/. The linter's regex has no "not followed by".
                regex: String.raw`^(\./)*\.\./([^.]|\.\./[^s])`,
                message: "scene/ is for every board and minigame: it can only import itself, shared/ and packages.",
              },
            ],
          },
        ],
      },
    },
    {
      files: ["src/server/**"],
      rules: {
        "no-restricted-imports": [
          "error",
          {
            patterns: [
              {
                group: ["**/client/**", "three", "three/**", "preact", "preact/**"],
                message: "server/ cannot import browser code.",
              },
            ],
          },
        ],
      },
    },
    {
      files: ["tests/**"],
      rules: { "typescript/no-unsafe-type-assertion": "off", "vitest/no-standalone-expect": "off" },
    },
  ],
});
