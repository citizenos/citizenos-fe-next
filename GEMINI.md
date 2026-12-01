# CitizenosFeNext - Project Instructions

This project is the modern Angular 22 frontend for the CitizenOS platform, replacing the legacy frontend with a scalable, strongly-typed, and zoneless architecture.

## Project Overview
- **Purpose**: Modern frontend for CitizenOS, enabling civic participation, group decision-making, and secure electronic voting.
- **Technology Stack**: 
    - **Runtime**: Node.js `26.x`
    - **Framework**: Angular 22.3 (Zoneless, Standalone Components, CSS transitions — no `@angular/animations`).
    - **State Management**: `@ngrx/signals` (v22) and Angular Signals.
    - **Language**: TypeScript 6.0 (Strict mode).
    - **Styling**: SCSS with design tokens and shared mixins.
    - **Internationalization**: `@ngx-translate/core` v18 (signal APIs: `currentLang()`, `getFallbackLang()`, `TranslatePipe`, `TranslateDirective`).
    - **Security**: `dompurify` HTML sanitization (`src/app/core/utils/sanitize-html.ts`), URL/redirect validation (`src/app/core/utils/url-validation.ts`), Express 5 with CSP/compression/security headers (`server.js`).
    - **E-ID Integration**: `@web-eid/web-eid-library` for secure digital signatures.
    - **Testing**: Vitest 5 via `@angular/build:unit-test` (Unit) and Playwright + `@axe-core/playwright` (E2E & a11y).

## Building and Running
- **Development Server**: `npm run dev` or `ng serve` (runs at `https://dev.citizenos.com:4200`).
- **Production Server**: `npm start` (`node server.js`).
- **Production Build**: `npm run build` (runs `prebuild.js` + `ng build`) or `npx ng build` (without regenerating `config.json`).
- **Unit Testing**: `npm test` or `npx ng test --watch=false`.
    - **CRITICAL**: Always use `ng test` (`@angular/build:unit-test`). Never run `npx vitest` directly as it skips the Angular compiler and will cause signal-related test failures.
- **End-to-End Testing**: `npm run e2e` (Playwright).
- **Linting**: `npm run lint` (ESLint — 0 errors, 0 warnings).

## Architectural Guidelines
- **Zoneless Angular**: The project uses `provideZonelessChangeDetection()`.
- **Standalone Components**: Every component, directive, and pipe must be `standalone: true`.
- **Signals-First**: Use `signal()`, `computed()`, `effect()`, `input()`, `output()`, and `model()` for state and data flow.
- **Dependency Injection**: Use the `inject()` function instead of constructor injection.
- **Services**: Prefer the `@Service()` decorator over `@Injectable({ providedIn: 'root' })` for root-provided services.
- **Data Fetching**: Use `resource()` and `httpResource()` for reactive data fetching.
- **Change Detection**: Components default to `OnPush`. Only use `ChangeDetectionStrategy.Eager` if legacy behavior is strictly required.
- **Control Flow**: Use the modern `@if`, `@for`, `@else`, `@empty`, `@switch` syntax.
- **Routing**: Use `isActive()` signal for checking route activity. Localized routes are managed under `:lang`.

## Development Conventions
- **No `any` Type**: Never use `any`. Use proper interfaces, `Partial<T>`, `unknown`, or specific types.
- **Naming**: Use kebab-case for file and directory names.
- **Component Checklist**:
    - `standalone: true`.
    - `ChangeDetectionStrategy.OnPush` (Implicit default in Angular 22).
    - No `CommonModule`, `RouterModule`, or `@angular/animations` imports.
    - Use `inject()`, Signals, `takeUntilDestroyed()`, and explicit `RouterLink` / pipes.
    - Accessible modals via `DialogService` (`ConfigurableFocusTrapFactory`, focus/scroll restoration).
- **ESLint & Prettier**: Strict adherence to linting rules is required (`0` errors, `0` warnings).

## Key Files
- `CLAUDE.md`: Local guidance and quick references.
- `AGENTS.md`: AI agent context and repository structure.
- `server.js`: Express 5 SSR/static production server with CSP, compression, and security headers.
- `src/app/app.config.ts`: Core application configuration.
- `src/app/app.routes.ts`: Root routing configuration.
