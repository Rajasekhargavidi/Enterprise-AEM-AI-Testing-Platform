# Enterprise Playwright & AI Testing Platform

An enterprise-oriented Playwright + TypeScript automation framework organized around reusable page objects, fixtures, environment-aware configuration, and specialized testing modules. The documented framework includes end-to-end, API, accessibility, visual, analytics, and optional AI-assisted testing capabilities.

## Capability map

| Area | Included approach |
| --- | --- |
| Browser automation | Playwright Test with TypeScript |
| Architecture | Page Object Model, fixtures, reusable utilities |
| Environments | dev / qa / staging / prod configuration |
| Diagnostics | Screenshots, videos, traces, network and console capture |
| Reporting | HTML, JUnit, JSON, Allure and custom logging |
| AI-assisted testing | Optional selector healing and test generation |
| Accessibility | axe-core integration and WCAG-oriented scans |
| Visual testing | Screenshot comparison and baseline management |
| Analytics | GA4, Segment, Amplitude, Mixpanel and Adobe event capture/validation |
| CI | GitHub Actions workflow with sharding and report artifacts |

## Architecture

```mermaid
flowchart TD
  T[Playwright test specs] --> F[Custom fixtures]
  F --> P[Page objects and API client]
  F --> U[Shared utilities and configuration]
  T --> A[Accessibility module]
  T --> V[Visual module]
  T --> N[Analytics module]
  T --> AI[Optional AI module]
  T --> R[Reports and diagnostics]
  CI[GitHub Actions] --> T
```

## Quick start

### Requirements

- Node.js 18 or later
- npm
- Browser dependencies supported by Playwright

### Install

```bash
npm install
```

The package's `postinstall` script installs Playwright browsers and their system dependencies. If that step is not suitable for your environment, follow the Playwright installation guidance for your operating system.

### Configure an environment

Copy the supplied template if present:

```bash
cp .env.example .env.qa
```

Set application URLs and test credentials in the local environment file or CI secret store. Confirm the expected variable names in the environment config before running.

### Run tests

```bash
npm test
npm run test:smoke
npm run test:regression
npm run test:api
npm run test:a11y
npm run test:visual
npm run test:ai
npm run test:analytics
```

Use a non-production environment unless a test is explicitly designed and approved for production.

## Common commands

| Command | Purpose |
| --- | --- |
| `npm test` | Run the QA suite |
| `npm run test:smoke` | Run smoke-tagged tests |
| `npm run test:regression` | Run regression-tagged tests |
| `npm run test:e2e` | Run end-to-end specs |
| `npm run test:api` | Run API specs |
| `npm run test:a11y` | Run accessibility specs |
| `npm run test:visual` | Run visual specs |
| `npm run test:ai` | Run AI-related specs |
| `npm run test:analytics` | Run analytics specs |
| `npm run test:headed` | Run with visible browser |
| `npm run test:debug` | Run in Playwright debug mode |
| `npm run test:ui` | Open Playwright UI mode |
| `npm run codegen` | Launch Playwright Codegen |
| `npm run report` | Open the HTML report |
| `npm run typecheck` | Run TypeScript type checking |
| `npm run lint` | Run ESLint |

## Example: Page Object Model

The repository documents a `BasePage` abstraction and page-specific classes. A typical page object can expose stable locators and reusable actions:

```ts
export class LoginPage extends BasePage {
  readonly path = '/login';
  readonly emailInput = this.page.getByTestId('login-email');

  async open() {
    await this.goto(this.path);
  }
}
```

Adapt the example to the actual application selectors and page-object API in your environment.

## Optional AI module

The documented AI module can be enabled with an OpenAI API key and the `AI_HEALING_ENABLED=true` flag. It describes selector-healing and test-generation helpers. Keep AI-assisted suggestions reviewable: validate suggested locators and generated tests before merging or executing them.

## Security and operational guidance

- Store credentials and API keys in CI secrets or local environment files; never commit them.
- Use synthetic or sanitized test data.
- Keep visual baselines and test artifacts free of sensitive information.
- Review AI-generated code before use.
- Confirm environment targeting before any test run.

## License

MIT (as declared in the package README).

## Maintainer

[Rajasekhar Gavidi](https://github.com/Rajasekhargavidi) · [LinkedIn](https://www.linkedin.com/in/rajasekhargavidi) · [Portfolio](https://rajasekhar-portfolio-pink.vercel.app/)
