import globals from 'globals';

// Only the rules that catch broken wiring after a move (see CLAUDE.md, "npm run check").
export default [
  { ignores: ['vendor/', 'dist/', 'node_modules/', 'docs/', 'mockups/'] },
  {
    files: ['src/**/*.js'],
    languageOptions: {
      ecmaVersion: 2022,
      sourceType: 'module',
      globals: globals.browser,
    },
    linterOptions: { reportUnusedDisableDirectives: 'off' },
    rules: {
      'no-undef': 'error',
      'no-import-assign': 'error',
      'no-const-assign': 'error',
      'no-dupe-keys': 'error',
      'no-unused-vars': 'warn',
    },
  },
];
