# Changelog

All notable changes to this project will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.0.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]
### Added
- `sanitize-html` (`dompurify`) and `url-validation` (`getSafeRedirectUrl`, `isSafeHttpUrl`, `openExternalUrl`) utilities, plus `isValidEmail` helper (`src/app/core/utils/validation.ts`) with full unit test coverage.
- Unit tests for `DialogService`, `SeoService`, `authGuard`, `languageResolver`, `ConfigStore`, `ItemsListService`, and `TopicService` (218 test files, 1788 passing tests).
- Accessibility (`DialogService` CDK focus trapping, focus/scroll restoration, `role="dialog"`, `aria-modal="true"`, form control `aria-label`s, `.overlay` `role="presentation"`) and Playwright `accessibility.spec.ts` run under the `public` project.
- Dynamic `document.documentElement.lang`, `<link rel="canonical">`, and `hreflang="x-default"` synchronization in `SeoService`, plus `DOCUMENT` token imports migrated to `@angular/core`.
- Comprehensive Registration form with validation (Company, Confirm Password, Terms, Show in Search).
- Password visibility toggle (eye/eye-off) for password fields.
- Social login integration (Facebook, Google, Smart-ID, Estonian ID) via partner URL flow.
- Custom `InputComponent` support for legacy floating labels and Noto Sans typography.
- Standardized `ButtonComponent` variants and sizes aligned with legacy design system.
- `JSONPointerCompiler` support for resolving legacy `@:` translation string references.

### Changed
- Updated all npm dependencies to latest compatible versions (`@angular/*` 22.3.0, `@ngrx/signals` 22.0.1, `@ngx-translate/*` 18.1.0, `vitest` 5.1.2, `eslint` 10.16.0, `express` 5.3.0, `config` 5.0.1, `@web-eid/web-eid-library` 2.1.0, `@playwright/test` 1.65.1, `typescript` 6.0.3) and removed `legacy-peer-deps=true` from `.npmrc`.
- Migrated `@ngx-translate` usage to v18 signal/standalone APIs (`TranslatePipe`, `TranslateDirective`, `currentLang()`, `getFallbackLang()`).
- Refactored `flattenedArguments` and `ArgumentComponent` to immutable cloning and strict `Argument` interfaces (0 `any` types across the entire codebase, 0 ESLint errors/warnings).
- Fixed RxJS subscription and `shareReplay(1)` reference-counting leaks with `takeUntilDestroyed` and `shareReplay({ bufferSize: 1, refCount: true })`.
- Replaced deprecated `@angular/animations` triggers with CSS transitions and migrated `IconRegistryService` & `TopicMemberGroupService` to `@Service()` + signals.
- Lazy-loaded `EasyMDE` via dynamic import, deduplicated 24 `@font-face` blocks and dark-theme CSS tokens, added `noopener noreferrer`, `type="button"`, and `loading="lazy"` across templates, and tightened component style budgets.
- Refactored `InputComponent` to use `ViewEncapsulation.None` for precise native input styling.
- Global typography updated to Noto Sans across the application.
- Standardized flexbox alignment for action buttons.
- Migrated initial scaffolding to Angular 22 Zoneless patterns and `@angular/build:unit-test`.
- Updated project documentation (`AGENTS.md`, `CLAUDE.md`, `GEMINI.md`, `CHANGELOG.md`).

### Removed
- Removed `@angular/animations`, legacy `web-eid`, `lodash`, `validator`, `pixelmatch`, `@types/marked`, dead `vitest.config.ts` / `src/test-setup.ts`, and `dashboard.component.html.legacy`.

### Security
- Hardened HTML rendering with `DOMPurify` across `SafeHtmlPipe`, `MarkdownPipe`, `MarkdownDirective`, `TopicContentComponent`, `IdeaReplyComponent`, `ActivityItemComponent`, and `StepTopicInfoComponent`.
- Prevented open redirects on `redirectSuccess` flows, replaced detached `.innerHTML` parsing in `DashboardComponent` with `DOMParser`, enforced Etherpad `postMessage` origin validation, and hardened `server.js` / `prebuild.js` with `compression`, CSP (`frame-ancestors`, `form-action`), security headers, cache policy, and prototype-pollution guards.
