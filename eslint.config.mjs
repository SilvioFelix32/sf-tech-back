import globals from "globals";
import pluginJs from "@eslint/js";
import tsParser from "@typescript-eslint/parser";
import tsPlugin from "@typescript-eslint/eslint-plugin";

/**
 * @see https://eslint.org/docs/latest/use/configure/
 * ESLint configuration file
 * @type {import("eslint").Linter.Config}
 */
const config = [
    {
        ignores: ["src/generated/**"],
    },
    {
        files: ["**/*.{js,mjs,cjs,ts}"],
    },
    {
        languageOptions: {
            globals: globals.node,
            parser: tsParser,
        }
    },
    pluginJs.configs.recommended,
    {
        plugins: {
            "@typescript-eslint": tsPlugin,
        },
        rules: {
            ...tsPlugin.configs.recommended.rules,
        },
    },
    {
        rules: {
            "@typescript-eslint/no-empty-object-type": "off",
            "@typescript-eslint/no-namespace": "off",
            "@typescript-eslint/no-unused-vars": "warn",
            "@typescript-eslint/no-explicit-any": "off"
        }
    }
];

export default config;