import eslint from '@eslint/js';
import paths from 'eslint-plugin-paths';
import eslintPluginPrettierRecommended from 'eslint-plugin-prettier/recommended';
import tseslint from 'typescript-eslint';

export default tseslint.config(
  { ignores: ['eslint.config.mjs'] },
  eslint.configs.recommended,
  ...tseslint.configs.recommended,
  { plugins: { paths }, rules: { 'paths/alias': 'error' } },
  eslintPluginPrettierRecommended,
);
