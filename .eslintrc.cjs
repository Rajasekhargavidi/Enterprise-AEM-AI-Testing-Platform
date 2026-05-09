// AI Generated Code by Deloitte + Cursor (BEGIN)
/** @type {import('eslint').Linter.Config} */
module.exports = {
  root: true,
  parser: '@typescript-eslint/parser',
  parserOptions: {
    ecmaVersion: 2022,
    sourceType: 'module',
    project: './tsconfig.json',
  },
  plugins: ['@typescript-eslint', 'playwright', 'import', 'prettier'],
  extends: [
    'eslint:recommended',
    'plugin:@typescript-eslint/recommended',
    'plugin:playwright/recommended',
    'plugin:import/recommended',
    'plugin:import/typescript',
    'prettier',
    'plugin:prettier/recommended',
  ],
  env: {
    node: true,
    es2022: true,
  },
  settings: {
    'import/resolver': {
      typescript: {
        project: './tsconfig.json',
      },
      node: true,
    },
  },
  rules: {
    'prettier/prettier': 'error',
    '@typescript-eslint/no-unused-vars': [
      'error',
      { argsIgnorePattern: '^_', varsIgnorePattern: '^_' },
    ],
    '@typescript-eslint/explicit-function-return-type': 'off',
    '@typescript-eslint/no-explicit-any': 'warn',
    '@typescript-eslint/consistent-type-imports': 'error',
    'no-console': ['warn', { allow: ['warn', 'error'] }],
    'playwright/no-conditional-in-test': 'warn',
    'playwright/no-skipped-test': 'off',
    'playwright/expect-expect': [
      'error',
      {
        assertFunctionNames: [
          'expect',
          'expectLoaded',
          'expectVisible',
          'expectHidden',
          'expectUrlContains',
          'expectLoginError',
          'comparePage',
          'compareElement',
          'scan',
        ],
      },
    ],
    'playwright/no-wait-for-timeout': 'warn',
    'playwright/no-force-option': 'warn',
    'playwright/no-networkidle': 'warn',
    'import/no-named-as-default': 'off',
    'import/no-named-as-default-member': 'off',
    'import/order': [
      'error',
      {
        groups: [
          'builtin',
          'external',
          'internal',
          ['parent', 'sibling', 'index'],
          'type',
        ],
        'newlines-between': 'always',
        alphabetize: { order: 'asc', caseInsensitive: true },
      },
    ],
    'import/no-unresolved': 'error',
    'import/first': 'error',
    'import/no-duplicates': 'error',
  },
  ignorePatterns: [
    'node_modules',
    'dist',
    'reports',
    'test-results',
    'playwright-report',
    'allure-results',
    'allure-report',
    '*.js',
  ],
  overrides: [
    {
      files: ['**/*.tsx'],
      rules: {
        'playwright/expect-expect': 'off',
        'playwright/no-standalone-expect': 'off',
      },
    },
  ],
};
// AI Generated Code by Deloitte + Cursor (END)
