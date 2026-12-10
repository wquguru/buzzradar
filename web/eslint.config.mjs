import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";

const tokenMessage = "Colours come from the theme tokens in app/globals.css (bg-panel, text-ink, border-line, text-mint); add a token instead of a literal.";
const bracketColour = "/\\[[^\\]]*(#[0-9a-fA-F]{3,8}\\b|rgba?\\(|hsla?\\(|oklch\\()/";

export default defineConfig([
  ...nextVitals,
  ...nextTs,
  {
    rules: {
      "react/no-danger": "error",
      "no-eval": "error",
      "no-implied-eval": "error",
      "no-new-func": "error",
      "no-console": "error",
      "no-restricted-syntax": [
        "error",
        { selector: `Literal[value=${bracketColour}]`, message: tokenMessage },
        { selector: `TemplateElement[value.raw=${bracketColour}]`, message: tokenMessage },
      ],
    },
  },
  globalIgnores([".next/**", "out/**", "build/**", "coverage/**", "next-env.d.ts"]),
]);
