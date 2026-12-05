import { describe, it, expect, beforeEach, vi } from 'vitest';
import { TestBed } from '@angular/core/testing';
import { ActivatedRouteSnapshot, Router, RouterStateSnapshot, convertToParamMap } from '@angular/router';
import { languageResolver, SUPPORTED_LANGUAGES } from './language.resolver';
import { ConfigStore } from '../state/config.store';

describe('languageResolver', () => {
  let mockConfigStore: { setLanguage: ReturnType<typeof vi.fn> };
  let mockRouter: { navigate: ReturnType<typeof vi.fn> };

  beforeEach(() => {
    mockConfigStore = { setLanguage: vi.fn() };
    mockRouter = { navigate: vi.fn() };

    TestBed.configureTestingModule({
      providers: [
        { provide: ConfigStore, useValue: mockConfigStore },
        { provide: Router, useValue: mockRouter },
      ],
    });
  });

  const makeRoute = (lang: string | null): ActivatedRouteSnapshot =>
    ({
      paramMap: convertToParamMap(lang ? { lang } : {}),
    }) as unknown as ActivatedRouteSnapshot;

  const mockState = {} as RouterStateSnapshot;

  it('should set language in ConfigStore and return lang when supported', () => {
    for (const lang of SUPPORTED_LANGUAGES) {
      vi.clearAllMocks();
      const result = TestBed.runInInjectionContext(() => languageResolver(makeRoute(lang), mockState));
      expect(result).toBe(lang);
      expect(mockConfigStore.setLanguage).toHaveBeenCalledWith(lang);
      expect(mockRouter.navigate).not.toHaveBeenCalled();
    }
  });

  it('should navigate to /en/404 and fallback to en when lang is unsupported', () => {
    const result = TestBed.runInInjectionContext(() => languageResolver(makeRoute('xx'), mockState));

    expect(result).toBe('en');
    expect(mockConfigStore.setLanguage).not.toHaveBeenCalled();
    expect(mockRouter.navigate).toHaveBeenCalledWith(['/en/404'], { skipLocationChange: true });
  });

  it('should fallback to en when lang param is missing', () => {
    const result = TestBed.runInInjectionContext(() => languageResolver(makeRoute(null), mockState));

    expect(result).toBe('en');
    expect(mockRouter.navigate).toHaveBeenCalledWith(['/en/404'], { skipLocationChange: true });
  });
});
