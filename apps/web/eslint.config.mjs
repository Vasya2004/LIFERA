import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";

const eslintConfig = defineConfig([
  ...nextVitals,
  ...nextTs,
  // Правило из набора React Compiler (новое в Next 16) срабатывает на привычные безопасные приёмы
  // (чтение localStorage и кэша при монтировании) в старом коде. Пока предупреждение, не ошибка;
  // вернуть в "error" после аккуратной переработки хуков useEntries и useVaulteraTheme.
  {
    rules: {
      "react-hooks/set-state-in-effect": "warn",
    },
  },
  // Override default ignores of eslint-config-next.
  globalIgnores([
    // Default ignores of eslint-config-next:
    ".next/**",
    "out/**",
    "build/**",
    "next-env.d.ts",
  ]),
]);

export default eslintConfig;
