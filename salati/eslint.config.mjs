// Lint for the app's own code (npm run lint). Vendor files (web/vendor, web/capacitor.js) are copies of
// libraries and are not checked.
import js from '@eslint/js';
import globals from 'globals';

export default [
  { ignores: ['web/vendor/**', 'web/capacitor.js', 'android/**', 'ios/**', 'node_modules/**', 'tests/out/**'] },
  js.configs.recommended,
  {
    files: ['web/**/*.js'],
    languageOptions: { ecmaVersion: 2023, sourceType: 'script', globals: { ...globals.browser, ...globals.worker } },
    rules: {
      // catch (e) {} is used on purpose where a failure has a fallback (storage, Intl, plugins)
      'no-unused-vars': ['error', { caughtErrors: 'none' }],
      'no-empty': ['error', { allowEmptyCatch: true }],
      // the text cleaners strip control characters and match Arabic diacritics and odd spaces on purpose
      'no-control-regex': 'off',
      'no-misleading-character-class': 'off',
      'no-irregular-whitespace': ['error', { skipRegExps: true }],
      'preserve-caught-error': 'off'
    }
  },
  {
    files: ['scripts/**/*.js', 'tests/**/*.js'],
    languageOptions: { ecmaVersion: 2023, sourceType: 'commonjs', globals: { ...globals.node, ...globals.browser } },
    rules: { 'no-unused-vars': ['error', { caughtErrors: 'none' }], 'no-empty': ['error', { allowEmptyCatch: true }], 'preserve-caught-error': 'off' }
  },
  { files: ['scripts/ocr-worker.js'], languageOptions: { globals: { ...globals.worker } } }
];
