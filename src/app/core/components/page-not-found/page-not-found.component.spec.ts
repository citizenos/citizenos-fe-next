import { describe, it, expect, beforeEach, vi } from 'vitest';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { signal, WritableSignal } from '@angular/core';
import { provideTranslateService, TranslateService } from '@ngx-translate/core';
import { PageNotFoundComponent } from './page-not-found.component';
import { UserStore } from '../../state/user.store';
import { AuthDialogService } from '../../services/auth-dialog.service';

describe('PageNotFoundComponent', () => {
  let component: PageNotFoundComponent;
  let fixture: ComponentFixture<PageNotFoundComponent>;
  let isAuthenticatedSignal: WritableSignal<boolean>;
  let authDialogMock: { openLogin: ReturnType<typeof vi.fn> };

  beforeEach(async () => {
    isAuthenticatedSignal = signal(false);
    authDialogMock = {
      openLogin: vi.fn()
    };

    await TestBed.configureTestingModule({
      imports: [PageNotFoundComponent],
      providers: [
        provideTranslateService(),
        { provide: UserStore, useValue: { isAuthenticated: isAuthenticatedSignal } },
        { provide: AuthDialogService, useValue: authDialogMock }
      ]
    }).compileComponents();

    const translate = TestBed.inject(TranslateService);
    translate.use('en');

    fixture = TestBed.createComponent(PageNotFoundComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('should render .page_content, .no_engagements, illustration SVG, and error heading', () => {
    const el = fixture.nativeElement as HTMLElement;
    expect(el.querySelector('.page_content')).toBeTruthy();
    expect(el.querySelector('.no_engagements')).toBeTruthy();
    const svg = el.querySelector('.illustration svg');
    expect(svg).toBeTruthy();
    expect(svg?.getAttribute('width')).toBe('96');
    expect(svg?.getAttribute('height')).toBe('90');
    const heading = el.querySelector('.text_wrap .small_heading');
    expect(heading?.textContent).toContain('MSG_ERROR_40400');
  });

  it('should show login button when user is not logged in and open login dialog on click', () => {
    isAuthenticatedSignal.set(false);
    fixture.detectChanges();

    const el = fixture.nativeElement as HTMLElement;
    const loginBtn = el.querySelector('.button_wrap button.btn_big_submit') as HTMLButtonElement | null;
    expect(loginBtn).toBeTruthy();
    expect(loginBtn?.textContent).toContain('VIEWS.401.BTN_LOGIN');

    loginBtn?.click();
    expect(authDialogMock.openLogin).toHaveBeenCalledTimes(1);
  });

  it('should hide login button when user is logged in', () => {
    isAuthenticatedSignal.set(true);
    fixture.detectChanges();

    const el = fixture.nativeElement as HTMLElement;
    expect(el.querySelector('.button_wrap button.btn_big_submit')).toBeNull();
  });
});
