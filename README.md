<!-- AI Generated Code by Deloitte + Cursor (BEGIN) -->

# Playwright Enterprise Framework

An opinionated, production-ready Playwright + TypeScript automation framework for end-to-end, API, accessibility, visual regression, and analytics testing — with optional AI-driven self-healing and test generation.

## Highlights

| Capability | Implementation |
| --- | --- |
| Test runner | Playwright Test (latest) |
| Language | TypeScript (strict, ES2022) |
| Architecture | Page Object Model + Fixtures + Reusable Utilities |
| Environments | `dev` / `qa` / `staging` / `prod` via `NODE_ENV` and `.env.<env>` |
| Parallelism | Built-in (`fullyParallel`, configurable workers, CI sharding) |
| Retries | Per-environment with backoff in helpers; flake-aware reporting |
| Diagnostics | Screenshots, videos, traces, network logs, browser console capture |
| Reporting | Playwright HTML, JUnit, JSON, Allure, custom logger reporter |
| AI module | Self-healing selectors + test generation (OpenAI) |
| Analytics | GA4 / Segment / Amplitude / Mixpanel / Adobe capture + Zod validation |
| Accessibility | `@axe-core/playwright` with WCAG 2.x tag support |
| Visual | Pixel-diff comparisons with masking & threshold tuning |
| Quality gates | ESLint, Prettier, Husky, lint-staged, TypeScript typecheck |
| CI | GitHub Actions matrix sharding + Allure publishing |

## Folder Structure

```
playwright-enterprise-framework/
├─ src/
│  ├─ pages/              # Page Object Model
│  │  ├─ base/            # BasePage abstract class with resilient actions
│  │  ├─ auth/
│  │  └─ dashboard/
│  ├─ tests/              # Spec files grouped by purpose
│  │  ├─ e2e/
│  │  ├─ smoke/
│  │  ├─ regression/
│  │  ├─ api/
│  │  ├─ ai/
│  │  ├─ analytics/
│  │  ├─ accessibility/
│  │  ├─ visual/
│  │  └─ auth.setup.ts    # Auth setup project
│  ├─ utils/              # Reusable utilities
│  │  ├─ logger/          # Winston logger w/ daily rotation
│  │  ├─ api/             # Typed API client wrapper
│  │  ├─ data/            # Faker data factory
│  │  ├─ helpers/         # wait/retry/dates/strings/files
│  │  └─ reporters/       # Custom Playwright reporter
│  ├─ fixtures/           # Custom Playwright fixtures
│  ├─ ai/                 # AI clients, healers, generators
│  │  ├─ clients/
│  │  ├─ healers/
│  │  └─ generators/
│  ├─ analytics/          # Network + analytics event capture/validation
│  │  ├─ collectors/
│  │  └─ validators/
│  ├─ accessibility/      # axe-core runner + WCAG profiles
│  ├─ visual/             # Visual regression utilities + baselines
│  ├─ prompts/            # LLM prompt templates (versioned)
│  │  ├─ test-generation/
│  │  ├─ healing/
│  │  └─ analysis/
│  ├─ config/             # Env-aware typed config loader
│  │  └─ environments/    # dev/qa/staging/prod profiles
│  ├─ setup/              # Global setup + teardown + Allure env
│  └─ types/              # Shared TS types & tag constants
├─ test-data/             # JSON fixtures, user data
├─ reports/               # All run artifacts (gitignored)
├─ .github/workflows/     # CI pipelines
├─ playwright.config.ts
├─ tsconfig.json
├─ .eslintrc.cjs
├─ .prettierrc.json
└─ package.json
```

## Quick Start

```bash
# 1. Install dependencies (also installs Playwright browsers)
npm install

# 2. Create environment file from template
cp .env.example .env.qa
# Edit .env.qa with your URLs and credentials.

# 3. Run all QA tests
npm test

# 4. Open the latest report
npm run report
```

## Common Scripts

| Script | Purpose |
| --- | --- |
| `npm test` | Run all tests against `NODE_ENV=qa` |
| `npm run test:smoke` | Run `@smoke` tagged tests |
| `npm run test:regression` | Run `@regression` tagged tests |
| `npm run test:e2e` | Run end-to-end specs |
| `npm run test:api` | Run API specs |
| `npm run test:a11y` | Run accessibility specs |
| `npm run test:visual` | Run visual regression specs |
| `npm run test:ai` | Run AI healing/generation specs |
| `npm run test:analytics` | Run analytics validation specs |
| `npm run test:dev` / `:staging` / `:prod` | Switch environments |
| `npm run test:headed` | Run with browser UI |
| `npm run test:debug` | Run in `PWDEBUG=1` |
| `npm run test:ui` | Open Playwright UI mode |
| `npm run test:parallel` | Force 4 workers locally |
| `npm run codegen` | Open Playwright codegen |
| `npm run report` | Open the Playwright HTML report |
| `npm run allure:serve` | Serve Allure report locally |
| `npm run allure:generate` / `allure:open` | Generate/open static Allure |
| `npm run lint` / `lint:fix` | ESLint |
| `npm run format` / `format:check` | Prettier |
| `npm run typecheck` | TS strict typecheck |
| `npm run clean` | Remove all generated artifacts |

## Environments

Configuration is layered:

1. Compile-time defaults from `src/config/environments/<env>.ts`.
2. Overrides from `.env.<env>` (loaded based on `NODE_ENV`).
3. Final overrides from process env vars.

Switch environments via `NODE_ENV`:

```bash
NODE_ENV=staging npm test
```

## Page Object Model

All page objects extend `BasePage`, which provides:

- `goto`, `waitForReady`, `screenshot`
- `clickResilient`, `fillResilient` (with retry)
- `expectVisible`, `expectHidden`, `expectUrlContains`
- A bound child `logger` and the configured `path` for the page.

```ts
export class LoginPage extends BasePage {
  readonly path = '/login';
  readonly emailInput = this.page.getByTestId('login-email');
  // ...
}
```

## Fixtures

`@fixtures/test-fixtures` exposes:

- `config` — typed `AppConfig` for the active env
- `logger` — per-test child logger (with worker, retry, file metadata)
- `apiClient` — pre-initialized API client
- `loginPage`, `dashboardPage` — POMs ready to use
- `authenticatedPage` — `Page` already logged in as standard user
- `analytics` — auto-attaches/detaches the analytics collector
- `a11y`, `visual` — runners for WCAG and visual regression
- Override of the built-in `page` fixture to capture browser console & failures

```ts
import { test, expect } from '@fixtures/test-fixtures';

test('logs in successfully @smoke', async ({ loginPage, dashboardPage, config }) => {
  await loginPage.goto();
  await loginPage.login(config.users.standard.email, config.users.standard.password);
  await dashboardPage.expectLoaded();
});
```

## Reporting

- `reports/html-report` — Playwright HTML
- `reports/allure-results` — Allure raw results (with `environment.properties` and `categories.json` written by global setup)
- `reports/junit/results.xml` — JUnit
- `reports/json/results.json` — machine-readable
- `reports/logs/` — daily-rotated Winston logs
- `reports/screenshots`, `reports/videos`, `reports/traces`, `reports/test-results`

Generate Allure locally:

```bash
npm run allure:serve
```

## AI Module (optional)

Set `OPENAI_API_KEY` and `AI_HEALING_ENABLED=true` to enable.

- **Self-healing**: `SelectorHealer.tryWithHealing(page, selector, intent)` retries with an LLM-suggested locator if the original fails.
- **Test generation**: `TestGenerator.generate({ feature, acceptanceCriteria })` returns a ready-to-save `.spec.ts`.
- All prompts live under `src/prompts/` so they are versioned alongside code.

When AI is disabled, the module is a safe no-op — tests remain deterministic.

## Analytics Module

`AnalyticsCollector` automatically captures requests to GA4, Segment, Amplitude, Mixpanel, and Adobe endpoints (configurable). `AnalyticsValidator` validates events against Zod schemas or custom matchers and attaches captured payloads to the test report.

## Accessibility Module

`A11yRunner.scan(page, options, testInfo)` runs `@axe-core/playwright` against the current page, attaches the JSON report, and fails the test on `critical`/`serious` violations by default.

## Visual Module

`VisualRunner.comparePage(...)` and `VisualRunner.compareElement(...)` use Playwright's snapshot engine with sane defaults (animations disabled, caret hidden, configurable threshold). Baselines live under `src/visual/baselines/`. Update baselines with `UPDATE_SNAPSHOTS=true npm test` or `npx playwright test --update-snapshots`.

## CI

GitHub Actions workflow (`.github/workflows/playwright.yml`) shards across 4 runners, uploads HTML/Allure/failure artifacts, and publishes a merged Allure report.

## Conventions

- Tag tests with `@smoke`, `@regression`, `@api`, `@a11y`, `@visual`, `@analytics`, `@ai` (see `src/types`).
- Prefer `getByTestId` / `getByRole` selectors. The framework's `testIdAttribute` is `data-testid`.
- Never commit `.env*` files or hard-coded credentials.
- Run `npm run lint` and `npm run typecheck` before pushing.

## License

MIT

<!-- AI Generated Code by Deloitte + Cursor (END) -->
