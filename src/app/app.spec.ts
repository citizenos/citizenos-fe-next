import { TestBed } from '@angular/core/testing';
import { App } from './app';
import { provideRouter } from '@angular/router';
import { describe, it, expect, beforeEach } from 'vitest';
import { MockIconComponent } from './shared/testing/mocks';
import { IconComponent } from './shared/components/icon/icon.component';
import { provideTranslateService } from '@ngx-translate/core';
import { UiStateService } from './core/services/ui-state.service';

describe('App', () => {
  beforeEach(async () => {
    document.body.classList.remove('large', 'extra_large', 'high_contrast');
    document.documentElement.classList.remove('large', 'extra_large', 'high_contrast');
    if (typeof localStorage !== 'undefined') {
      localStorage.removeItem('cos-accessibility');
    }
    await TestBed.configureTestingModule({
      imports: [App],
      providers: [
        provideTranslateService(),
        provideRouter([])
      ]
    })
    .overrideComponent(App, {
      remove: { imports: [IconComponent] },
      add: { imports: [MockIconComponent] }
    })
    .compileComponents();
  });

  it('should create the app', () => {
    const fixture = TestBed.createComponent(App);
    const app = fixture.componentInstance;
    expect(app).toBeTruthy();
  });

  it('should sync accessibility contrast and text size classes to html and body (#317, #318)', () => {
    const fixture = TestBed.createComponent(App);
    const uiState = TestBed.inject(UiStateService);

    uiState.accessibility.set({ contrast: 'high_contrast', text: 'extra_large' });
    TestBed.flushEffects();
    fixture.detectChanges();

    expect(document.documentElement.classList.contains('high_contrast')).toBe(true);
    expect(document.documentElement.classList.contains('extra_large')).toBe(true);
    expect(document.body.classList.contains('high_contrast')).toBe(true);
    expect(document.body.classList.contains('extra_large')).toBe(true);
  });

});
