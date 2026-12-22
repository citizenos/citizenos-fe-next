import { ComponentFixture, TestBed } from '@angular/core/testing';
import { RegisterComponent } from './register.component';
import { ReactiveFormsModule } from '@angular/forms';
import { Router, ActivatedRoute, provideRouter } from '@angular/router';
import { provideTranslateService } from '@ngx-translate/core';
import { UserStore } from '../../../core/state/user.store';
import { UserService } from '../../../core/services/user.service';
import { DialogService } from '../../../shared/dialog';
import { VerifyEmailDialogComponent } from '../components/verify-email-dialog/verify-email-dialog.component';
import { signal, NO_ERRORS_SCHEMA } from '@angular/core';
import { of } from 'rxjs';
import { describe, it, expect, beforeEach, vi } from 'vitest';

describe('RegisterComponent', () => {
  let component: RegisterComponent;
  let fixture: ComponentFixture<RegisterComponent>;
  let mockUserStore: { signup: ReturnType<typeof vi.fn>; isLoading: ReturnType<typeof signal<boolean>>; isAuthenticated: ReturnType<typeof signal<boolean>> };
  let mockUserService: { getPartnerLoginUrl: ReturnType<typeof vi.fn> };
  let mockDialogService: { open: ReturnType<typeof vi.fn> };

  beforeEach(async () => {
    mockUserStore = {
      signup: vi.fn(),
      isLoading: signal(false),
      isAuthenticated: signal(false)
    };
    mockUserService = {
      getPartnerLoginUrl: vi.fn().mockReturnValue('http://partner-login.url')
    };
    mockDialogService = {
      open: vi.fn().mockReturnValue({ afterClosed: () => of(undefined) })
    };

    await TestBed.configureTestingModule({
      imports: [RegisterComponent, ReactiveFormsModule],
      providers: [
        provideTranslateService(),
        provideRouter([]),
        { provide: UserStore, useValue: mockUserStore },
        { provide: UserService, useValue: mockUserService },
        { provide: DialogService, useValue: mockDialogService }
      ],
      schemas: [NO_ERRORS_SCHEMA]
    }).compileComponents();

    fixture = TestBed.createComponent(RegisterComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('should have an invalid form when empty', () => {
    // Both name, email, password are required
    expect(component.registerForm().invalid()).toBeTruthy();
  });

  it('should validate email format', () => {
    component.registerModel.update(m => ({ ...m, email: 'invalid-email' }));
    fixture.detectChanges();
    TestBed.flushEffects();
    expect(component.registerForm.email().errors().some(e => e.kind === 'email')).toBeTruthy();

    component.registerModel.update(m => ({ ...m, email: 'test@example.com' }));
    fixture.detectChanges();
    TestBed.flushEffects();
    expect(component.registerForm.email().errors().some(e => e.kind === 'email')).toBeFalsy();
  });

  it('should validate password length', () => {
    component.registerModel.update(m => ({ ...m, password: 'short' }));
    fixture.detectChanges();
    TestBed.flushEffects();
    expect(component.registerForm.password().errors().some(e => e.kind === 'minLength')).toBeTruthy();

    component.registerModel.update(m => ({ ...m, password: 'longenoughpassword' }));
    fixture.detectChanges();
    TestBed.flushEffects();
    expect(component.registerForm.password().errors().some(e => e.kind === 'minLength')).toBeFalsy();
  });

  it('should validate password match', () => {
    component.registerModel.update(m => ({
      ...m,
      password: 'password123',
      passwordConfirm: 'password456'
    }));
    fixture.detectChanges();
    TestBed.flushEffects();
    expect(component.registerForm().errors().some(e => e.kind === 'passwordMismatch')).toBeTruthy();

    component.registerModel.update(m => ({
      ...m,
      password: 'password123',
      passwordConfirm: 'password123'
    }));
    fixture.detectChanges();
    TestBed.flushEffects();
    expect(component.registerForm().errors().some(e => e.kind === 'passwordMismatch')).toBeFalsy();
  });

  it('should call signup on UserStore when form is submitted', async () => {
    const router = TestBed.inject(Router);
    const navigateSpy = vi.spyOn(router, 'navigate');

    component.registerModel.set({
      name: 'Test User',
      email: 'test@example.com',
      company: '',
      password: 'password123',
      passwordConfirm: 'password123',
      agreeToTerms: true,
      showInSearch: true
    });
    fixture.detectChanges();
    TestBed.flushEffects();

    mockUserStore.signup.mockResolvedValue({});

    await component.save(component.registerModel());

    expect(mockUserStore.signup).toHaveBeenCalled();
    expect(mockDialogService.open).toHaveBeenCalledWith(VerifyEmailDialogComponent, {
      data: { email: 'test@example.com' }
    });
    expect(navigateSpy).toHaveBeenCalledWith(['/']);
  });

  it('should handle signup error', async () => {
    component.registerModel.set({
      name: 'Test User',
      email: 'test@example.com',
      company: '',
      password: 'password123',
      passwordConfirm: 'password123',
      agreeToTerms: true,
      showInSearch: true
    });
    fixture.detectChanges();
    TestBed.flushEffects();

    mockUserStore.signup.mockRejectedValue(new Error('Signup failed'));

    await component.save(component.registerModel());

    expect(component.error()).toBe('Registration failed. Please try again.');
  });

  it('should switch registration method', () => {
    expect(component.selectedMethod()).toBe('default');
    component.selectedMethod.set('smartid');
    fixture.detectChanges();
    expect(component.selectedMethod()).toBe('smartid');
  });

  it('should navigate to partner login URL with query param redirectSuccess if available', () => {
    const route = TestBed.inject(ActivatedRoute);
    vi.spyOn(route.snapshot.queryParamMap, 'get').mockReturnValue('/en/topics/vote/create');

    const originalLocation = window.location;
    vi.stubGlobal('location', { ...originalLocation, href: '' });

    component.doLoginPartner('google');

    expect(mockUserService.getPartnerLoginUrl).toHaveBeenCalledWith('google', '/en/topics/vote/create');
    expect(window.location.href).toBe('http://partner-login.url');

    vi.unstubAllGlobals();
  });

  it('should navigate to partner login URL with fallback to undefined when on signup route without redirectSuccess', () => {
    const originalLocation = window.location;
    vi.stubGlobal('location', {
      ...originalLocation,
      href: 'http://localhost/en/account/signup',
      pathname: '/en/account/signup'
    });

    component.doLoginPartner('google');

    expect(mockUserService.getPartnerLoginUrl).toHaveBeenCalledWith('google', undefined);
    expect(window.location.href).toBe('http://partner-login.url');

    vi.unstubAllGlobals();
  });
});
