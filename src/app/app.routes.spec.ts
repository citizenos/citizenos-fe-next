import { TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { provideTranslateService } from '@ngx-translate/core';
import { describe, it, expect } from 'vitest';
import { routes } from './app.routes';
import { ShellComponent } from './core/components/shell/shell.component';
import { PageNotFoundComponent } from './core/components/page-not-found/page-not-found.component';

describe('app.routes redirect', () => {
  it('preserves queryParams when redirecting legacy paths', async () => {
    TestBed.configureTestingModule({
      imports: [],
      providers: [
        provideTranslateService(),
        provideRouter(routes)
      ]
    });
    const router = TestBed.inject(Router);
    await router.navigateByUrl('/topics/t1/ideation/i1/ideas/id1/reports/r1/moderate?token=testtoken');
    expect(router.url).toBe('/en/topics/t1/ideation/i1/ideas/id1/reports/r1/moderate?token=testtoken');
  });

  it('renders localized unknown paths with PageNotFoundComponent inside ShellComponent', async () => {
    TestBed.configureTestingModule({
      imports: [],
      providers: [
        provideTranslateService(),
        provideRouter(routes)
      ]
    });
    const router = TestBed.inject(Router);
    await router.navigateByUrl('/en/non-existent-page');
    expect(router.url).toBe('/en/non-existent-page');

    let node = router.routerState.snapshot.root;
    const matchedComponents: unknown[] = [];
    while (node.firstChild) {
      node = node.firstChild;
      if (node.routeConfig?.component) {
        matchedComponents.push(node.routeConfig.component);
      } else if (node.component) {
        matchedComponents.push(node.component);
      }
    }
    expect(matchedComponents).toContain(ShellComponent);
    expect(matchedComponents).toContain(PageNotFoundComponent);
  });
});
