import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";

const eslintConfig = defineConfig([
  ...nextVitals,
  ...nextTs,
  {
    rules: {
      "no-restricted-syntax": ["error", { selector: "FunctionDeclaration, VariableDeclarator > FunctionExpression", message: "Use an arrow function." }],
    },
  },
  // Override default ignores of eslint-config-next.
  globalIgnores([
    // Default ignores of eslint-config-next:
    ".next/**",
    "out/**",
    "build/**",
    "next-env.d.ts",
    // Standalone test scripts, not part of the app:
    "quality-test/**",
    // Copies of the project that agents work in:
    ".claude/**",
  ]),
]);

export default eslintConfig;
