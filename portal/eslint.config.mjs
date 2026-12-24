import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";
import prettierConfig from "eslint-config-prettier/flat";

const eslintConfig = defineConfig([
  ...nextVitals,
  ...nextTs,
  prettierConfig,
  {
    rules: {
      "@typescript-eslint/consistent-type-imports": [
        "warn",
        { prefer: "type-imports", fixStyle: "inline-type-imports" },
      ],
      "@typescript-eslint/no-unused-vars": [
        "warn",
        { argsIgnorePattern: "^_", varsIgnorePattern: "^_" },
      ],
    },
  },
  globalIgnores([
    ".next/**",
    "out/**",
    "build/**",
    "coverage/**",
    "next-env.d.ts",
    "supabase/.temp/**",
    // The earlier photo tooling and browser scripts are kept unchanged while their author
    // still uses them. They are CommonJS command-line scripts, not part of the Next.js app.
    "classify-queue.cjs",
    "import-media.cjs",
    "test.cjs",
    "test-admin.cjs",
    "test-book.cjs",
    "test-design.cjs",
    "test-gallery.cjs",
    "test-mobile.cjs",
    "test-office.cjs",
    "test-prd.cjs",
    "test-video.cjs",
  ]),
]);

export default eslintConfig;
