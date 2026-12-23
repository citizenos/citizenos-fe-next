import { describe, it, expect, beforeEach, vi } from 'vitest';
import { TestBed } from '@angular/core/testing';
import { TranslateService } from '@ngx-translate/core';
import { ConfigStore } from './config.store';

describe('ConfigStore', () => {
  let store: InstanceType<typeof ConfigStore>;
  let mockTranslate: { use: ReturnType<typeof vi.fn> };

  beforeEach(() => {
    mockTranslate = { use: vi.fn() };

    TestBed.configureTestingModule({
      providers: [{ provide: TranslateService, useValue: mockTranslate }],
    });

    store = TestBed.inject(ConfigStore);
  });

  it('should initialize with default config state', () => {
    expect(store.language()).toBe('en');
    expect(store.theme()).toBe('light');
    expect(store.isDarkTheme()).toBe(false);
    expect(store.fontSize()).toBe('medium');
    expect(store.showIssueNotification()).toBe(false);
    expect(store.api.baseUrl()).toBe('https://dev.api.citizenos.com:3003');
  });

  it('should update language and invoke TranslateService.use', () => {
    store.setLanguage('et');

    expect(store.language()).toBe('et');
    expect(mockTranslate.use).toHaveBeenCalledWith('et');
  });

  it('should toggle theme and update isDarkTheme computed signal', () => {
    expect(store.isDarkTheme()).toBe(false);

    store.toggleTheme();
    expect(store.theme()).toBe('dark');
    expect(store.isDarkTheme()).toBe(true);

    store.toggleTheme();
    expect(store.theme()).toBe('light');
    expect(store.isDarkTheme()).toBe(false);
  });

  it('should update fontSize via setFontSize', () => {
    store.setFontSize('extra_large');
    expect(store.fontSize()).toBe('extra_large');
  });

  it('should patch configuration via loadConfig', () => {
    store.loadConfig({
      api: { baseUrl: 'https://api.citizenos.com' },
      showIssueNotification: true,
    });

    expect(store.api.baseUrl()).toBe('https://api.citizenos.com');
    expect(store.showIssueNotification()).toBe(true);
  });

  it('should not overwrite language string with config.json language object', () => {
    store.setLanguage('et');
    store.loadConfig({
      language: { default: 'en', list: { en: 'English', et: 'Eesti' } } as unknown as string,
    });
    expect(store.language()).toBe('et');
  });

  it('should default attachments.limit to 25 and preserve it on partial attachments patch (#121)', () => {
    expect(store.attachments.limit()).toBe(25);
    store.loadConfig({
      attachments: { dropbox: { appKey: 'abc' } } as unknown as {
        limit: number;
        dropbox: { appKey: string };
        oneDrive: { clientId: string };
        googleDrive: { developerKey: string; clientId: string; appId: string };
      }
    });
    expect(store.attachments.limit()).toBe(25);
    expect(store.attachments.dropbox().appKey).toBe('abc');
  });

  it('should coerce showIssueNotification string values to boolean (#126)', () => {
    store.loadConfig({ showIssueNotification: 'false' as unknown as boolean });
    expect(store.showIssueNotification()).toBe(false);
    store.loadConfig({ showIssueNotification: 'true' as unknown as boolean });
    expect(store.showIssueNotification()).toBe(true);
  });
});
