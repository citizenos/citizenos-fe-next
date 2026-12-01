import { ComponentFixture, TestBed } from '@angular/core/testing';
import { PasswordResetComponent } from './password-reset.component';
import { ReactiveFormsModule } from '@angular/forms';
import { provideTranslateService } from '@ngx-translate/core';
import { UserStore } from '../../../core/state/user.store';
import { ActivatedRoute } from '@angular/router';
import { Component, signal, NO_ERRORS_SCHEMA } from '@angular/core';
import { describe, it, expect, beforeEach, vi, Mock } from 'vitest';
import { provideRouter, Router } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';

@Component({ standalone: true, template: '<div>Login</div>' })
class DummyLoginComponent {}

describe('PasswordResetComponent', () => {
  let component: PasswordResetComponent;
  let fixture: ComponentFixture<PasswordResetComponent>;
  let mockUserStore: unknown;
  let mockActivatedRoute: unknown;

  beforeEach(async () => {
    mockUserStore = {
      resetPassword: vi.fn(),
      isLoading: signal(false)
    };
    mockActivatedRoute = {
      snapshot: {
        params: { passwordResetCode: 'test-code' },
        queryParams: { email: 'user@example.com' }
      }
    };

    await TestBed.configureTestingModule({
      imports: [PasswordResetComponent, ReactiveFormsModule],
      providers: [
        provideTranslateService(),
        provideRouter([]),
        { provide: UserStore, useValue: mockUserStore },
        { provide: ActivatedRoute, useValue: mockActivatedRoute }
      ],
      schemas: [NO_ERRORS_SCHEMA]
    }).compileComponents();

    fixture = TestBed.createComponent(PasswordResetComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('should extract reset code and email from route', () => {
    expect(component.resetCode).toBe('test-code');
    expect(component.email).toBe('user@example.com');
  });

  it('should validate password length', () => {
    const password = component.resetForm.controls.password;
    password.setValue('short');
    expect(password.hasError('minlength')).toBeTruthy();
    
    password.setValue('longenoughpassword');
    expect(password.hasError('minlength')).toBeFalsy();
  });

  it('should validate password match', () => {
    component.resetForm.patchValue({
      password: 'password123',
      passwordConfirm: 'password456'
    });
    expect(component.resetForm.hasError('passwordMismatch')).toBeTruthy();
    
    component.resetForm.patchValue({
      password: 'password123',
      passwordConfirm: 'password123'
    });
    expect(component.resetForm.hasError('passwordMismatch')).toBeFalsy();
  });

  it('should call resetPassword on UserStore when form is submitted', async () => {
    component.resetForm.patchValue({
      password: 'newpassword123',
      passwordConfirm: 'newpassword123'
    });
    (mockUserStore as { resetPassword: Mock }).resetPassword.mockResolvedValue({});
    
    await component.onSubmit();
    
    expect((mockUserStore as { resetPassword: Mock }).resetPassword).toHaveBeenCalledWith('newpassword123', 'test-code', 'user@example.com');
    expect(component.success()).toBeTruthy();
  });

  it('should handle resetPassword error', async () => {
    component.resetForm.patchValue({
      password: 'newpassword123',
      passwordConfirm: 'newpassword123'
    });
    (mockUserStore as { resetPassword: Mock }).resetPassword.mockRejectedValue(new Error('Reset failed'));
    
    await component.onSubmit();
    
    expect(component.error()).toBe('Failed to reset password. The link may have expired.');
    expect(component.success()).toBeFalsy();
  });

  it('should show error if reset code is missing', () => {
    (mockActivatedRoute as { snapshot: { params: { passwordResetCode: string } } }).snapshot.params.passwordResetCode = '';
    fixture = TestBed.createComponent(PasswordResetComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
    
    expect(component.error()).toBe('Invalid or missing reset code.');
  });
});

describe('PasswordResetComponent routing regression', () => {
  it('should navigate to /:lang/account/login (not /account/password/login) after reset success', async () => {
    const mockUserStore = {
      resetPassword: vi.fn().mockResolvedValue({}),
      isLoading: signal(false)
    };

    TestBed.configureTestingModule({
      imports: [PasswordResetComponent],
      providers: [
        provideTranslateService(),
        provideRouter([
          {
            path: ':lang/account',
            children: [
              { path: 'login', component: DummyLoginComponent },
              { path: 'password/reset/:passwordResetCode', component: PasswordResetComponent }
            ]
          }
        ]),
        { provide: UserStore, useValue: mockUserStore }
      ]
    });

    const harness = await RouterTestingHarness.create();
    const component = await harness.navigateByUrl('/en/account/password/reset/test-code?email=user@example.com', PasswordResetComponent);
    component.resetForm.patchValue({
      password: 'newpassword123',
      passwordConfirm: 'newpassword123'
    });

    await component.onSubmit();
    harness.detectChanges();
    await harness.fixture.whenStable();

    const actionButton: HTMLButtonElement | null = harness.routeNativeElement?.querySelector('.form-actions cos-button') ?? null;
    expect(actionButton).toBeTruthy();
    expect(actionButton?.textContent?.trim()).toContain('VIEWS.PASSWORD_FORGOT.BTN_BACK');

    actionButton?.click();
    await harness.fixture.whenStable();

    const router = TestBed.inject(Router);
    expect(router.url).toBe('/en/account/login?email=user@example.com');
  });
});
