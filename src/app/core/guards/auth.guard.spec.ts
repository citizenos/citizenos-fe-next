import { describe, it, expect, beforeEach, vi } from 'vitest';
import { TestBed } from '@angular/core/testing';
import { ActivatedRouteSnapshot, Router, RouterStateSnapshot, UrlTree, convertToParamMap } from '@angular/router';
import { signal } from '@angular/core';
import { authGuard } from './auth.guard';
import { UserStore } from '../state/user.store';

describe('authGuard', () => {
  let isAuthenticatedSignal: ReturnType<typeof signal<boolean>>;
  let mockRouter: { createUrlTree: ReturnType<typeof vi.fn> };

  beforeEach(() => {
    isAuthenticatedSignal = signal(false);
    mockRouter = {
      createUrlTree: vi.fn((commands: string[], extras?: unknown) => ({ commands, extras }) as unknown as UrlTree),
    };

    TestBed.configureTestingModule({
      providers: [
        { provide: UserStore, useValue: { isAuthenticated: isAuthenticatedSignal } },
        { provide: Router, useValue: mockRouter },
      ],
    });
  });

  const makeRoute = (lang?: string): ActivatedRouteSnapshot =>
    ({
      parent: lang ? { paramMap: convertToParamMap({ lang }) } : null,
    }) as unknown as ActivatedRouteSnapshot;

  const makeState = (url: string): RouterStateSnapshot =>
    ({ url }) as unknown as RouterStateSnapshot;

  it('should return true when user is authenticated', () => {
    isAuthenticatedSignal.set(true);

    const result = TestBed.runInInjectionContext(() => authGuard(makeRoute('et'), makeState('/et/dashboard')));

    expect(result).toBe(true);
    expect(mockRouter.createUrlTree).not.toHaveBeenCalled();
  });

  it('should redirect to /:lang/401 with returnUrl when unauthenticated', () => {
    isAuthenticatedSignal.set(false);

    TestBed.runInInjectionContext(() => authGuard(makeRoute('et'), makeState('/et/my/topics')));

    expect(mockRouter.createUrlTree).toHaveBeenCalledWith(['/et/401'], {
      queryParams: { returnUrl: '/et/my/topics' },
    });
  });

  it('should default lang to en when parent lang param is absent', () => {
    isAuthenticatedSignal.set(false);

    TestBed.runInInjectionContext(() => authGuard(makeRoute(), makeState('/secret')));

    expect(mockRouter.createUrlTree).toHaveBeenCalledWith(['/en/401'], {
      queryParams: { returnUrl: '/secret' },
    });
  });
});
