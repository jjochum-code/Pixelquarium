'use strict';
const js = require('@eslint/js');
const globals = require('globals');

module.exports = [
  js.configs.recommended,
  {
    // Spiel: klassische Browser-Skripte, die sich den Namensraum PQ teilen
    files: ['fishdata.js', 'js/**/*.js'],
    languageOptions: { sourceType: 'script', globals: { ...globals.browser, PQ: 'readonly' } },
  },
  {
    files: ['tests/**/*.js', 'scripts/**/*.js', 'eslint.config.js'],
    languageOptions: { sourceType: 'commonjs', globals: globals.node },
  },
];
