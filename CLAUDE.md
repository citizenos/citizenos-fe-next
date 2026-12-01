# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

> This is `citizenos-fe-next` — the Angular 22 frontend replacing the legacy app. The parent `CLAUDE.md` (one directory up) has the full architecture reference. This file adds local corrections and quick-reference items.

## Commands

```sh
npm run dev        # Dev server (ng serve) at https://dev.citizenos.com:4200
npm start          # Production Express server (node server.js)
npm run build      # Generate config.json via prebuild.js + production build → dist/
npx ng build       # Production build without modifying assets/config/config.json
npm test           # Run all unit tests via ng test (uses Angular compiler)
npm run lint       # Run ESLint (0 errors, 0 warnings enforced)
npm run e2e        # Playwright end-to-end tests
npm run e2e:ui     # Playwright UI mode (interactive)
```

Single test file:
```sh
npx ng test --no-watch --include src/app/path/to/file.spec.ts
```

**CRITICAL**: Never `npx vitest run` directly — it skips the Angular compiler, causing `input()` signals to appear uninitialized and 60+ tests to fail. Always use `ng test`.

## Component Compliance Checklist

Every new or migrated component must satisfy:

- No `CommonModule` import (import explicit pipes/directives instead)
- No `@angular/animations` or `RouterModule` (use CSS transitions and explicit `RouterLink` / `RouterOutlet` / `RouterLinkActive`)
- `inject()` DI — no constructor injection
- `@Service()` for root-provided services
- `signal()` / `computed()` for local state — no `new BehaviorSubject()` in components or new registries
- `takeUntilDestroyed()` for RxJS subscriptions in components; `shareReplay({ bufferSize: 1, refCount: true })` for shared streams
- `@if` / `@for` / `@else` / `@empty` — not `*ngIf` / `*ngFor`
- `ChangeDetectionStrategy.OnPush` on every component
- `standalone: true` on every component
- No unused imports
- `@ngx-translate` v18 signal API (`translate.currentLang()`, `translate.getFallbackLang()`, `TranslatePipe`, `TranslateDirective`)
- Sanitize raw HTML with `sanitizeHtml()` (`dompurify` in `src/app/core/utils/sanitize-html.ts`) and validate redirect/external URLs with helpers in `src/app/core/utils/url-validation.ts`

## Correction: `ItemsListService` has a `reset()` method

Despite what the parent CLAUDE.md says, `ItemsListService` **does** have a `reset()` method (line 90 of `core/services/items-list.service.ts`). Call `service.reset()` to restore default params and page 1.

## TypeScript Strictness & Linting

- **Do NOT use the `any` type** when resolving TypeScript errors, migrating components, or writing tests.
- Avoid introducing new lint warnings (especially `@typescript-eslint/no-explicit-any`).
- Use proper domain interfaces, `Partial<T>`, or explicitly define proper object shapes. If absolutely necessary, cast through `unknown` to a more specific type.
- When writing tests, supply proper mock objects adhering to strict interface definitions rather than casting partial mock data as `any`.

## Verification Status

- Node 26 (`engines.node: 26.x`) is required by Angular CLI 22.
- All unit test suites (`218` test files, `1788` tests via `npx ng test --watch=false`) and ESLint (`npm run lint`, `0` errors / `0` warnings) pass cleanly.
- `vitest.config.ts` and `src/test-setup.ts` were removed; unit tests run through `@angular/build:unit-test` configured in `angular.json`.

## Dialog System Quick Reference

```typescript
// Open
const ref = dialog.open(MyDialogComponent, { data: { foo: 'bar' } });
ref.afterClosed().subscribe(result => ...);

// Inside dialog component
private data = inject<{ foo: string }>(DIALOG_DATA);
private dialogRef = inject(DialogRef);
this.dialogRef.close(result);
```

Import path: `src/app/shared/dialog` (via `index.ts` barrel).

## Argument / Ideation Special Cases

- `argument.edits` is a **keyed object**, not an array — use `Object.entries()` or `keyvalue` pipe.
- `ArgumentComponent` uses `forwardRef(() => ArgumentComponent)` for recursive nesting — do not remove.
- After argument mutations, **emit to the parent** — do not call a service reload; `TopicArgumentService` exposes no reload trigger.
