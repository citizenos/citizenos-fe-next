import { vi, describe, it, expect, beforeEach, afterEach, Mock } from 'vitest';

vi.mock('@web-eid/web-eid-library/web-eid', () => ({
  authenticate: vi.fn()
}));

import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ReactiveFormsModule } from '@angular/forms';
import { provideTranslateService } from '@ngx-translate/core';
import { provideRouter } from '@angular/router';
import { of, Subject } from 'rxjs';
import { authenticate } from '@web-eid/web-eid-library/web-eid';
import { EstEidComponent } from './esteid.component';
import { UserStore } from '../../../../core/state/user.store';
import { MockButtonComponent, MockInputComponent, MockIconComponent } from '../../../../shared/testing/mocks';
import { ButtonComponent } from '../../../../shared/components/button/button.component';
import { InputComponent } from '../../../../shared/components/input/input.component';
import { IconComponent } from '../../../../shared/components/icon/icon.component';

describe('EstEidComponent', () => {
  let component: EstEidComponent;
  let fixture: ComponentFixture<EstEidComponent>;
  let mockUserStore: unknown;

  beforeEach(async () => {
    mockUserStore = {
      isLoading: vi.fn(() => false),
      loginMobiilIdInit: vi.fn(),
      loginMobiilIdStatus: vi.fn(),
      loginIdCardInit: vi.fn(),
      loginIdCard: vi.fn(),
      checkStatus: vi.fn()
    };
    Object.defineProperty(window, 'isSecureContext', { value: true, configurable: true, writable: true });

    await TestBed.configureTestingModule({
      imports: [
        EstEidComponent,
        ReactiveFormsModule
      ],
      providers: [
        provideRouter([]),
        provideTranslateService(),
        { provide: UserStore, useValue: mockUserStore }
      ]
    })
    .overrideComponent(EstEidComponent, {
      remove: { imports: [ButtonComponent, InputComponent, IconComponent] },
      add: { imports: [MockButtonComponent, MockInputComponent, MockIconComponent] }
    })
    .compileComponents();

    fixture = TestBed.createComponent(EstEidComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  afterEach(() => {
    vi.clearAllMocks();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('should validate Mobile-ID form', () => {
    expect(component.mobileIdForm.valid).toBeFalsy();
    
    component.mobileIdForm.controls.pid.setValue('12345678901');
    component.mobileIdForm.controls.phoneNumber.setValue('+3725555555');
    expect(component.mobileIdForm.valid).toBeTruthy();
  });

  it('should call loginMobiilIdInit and start polling', async () => {
    vi.useFakeTimers();
    const initResponse = { challengeID: 1234, token: 'test-token' };
    (mockUserStore as { loginMobiilIdInit: Mock }).loginMobiilIdInit.mockResolvedValue(initResponse);
    (mockUserStore as { loginMobiilIdStatus: Mock }).loginMobiilIdStatus.mockReturnValue(of({ status: { code: 20001 } }));

    component.mobileIdForm.controls.pid.setValue('12345678901');
    component.mobileIdForm.controls.phoneNumber.setValue('+3725555555');
    await component.onMobileSubmit();
    
    expect((mockUserStore as { loginMobiilIdInit: Mock }).loginMobiilIdInit).toHaveBeenCalledWith('12345678901', '+3725555555');
    expect(component.challengeID()).toBe(1234);

    await vi.advanceTimersByTimeAsync(501);
    expect((mockUserStore as { loginMobiilIdStatus: Mock }).loginMobiilIdStatus).toHaveBeenCalledWith('test-token');
    vi.useRealTimers();
  });

  it('should not overlap pending Mobile-ID login status requests (exhaustMap)', async () => {
    vi.useFakeTimers();
    const pendingStatus$ = new Subject<{ status: { code: number } }>();
    const initResponse = { challengeID: 1234, token: 'test-token' };
    (mockUserStore as { loginMobiilIdInit: Mock }).loginMobiilIdInit.mockResolvedValue(initResponse);
    (mockUserStore as { loginMobiilIdStatus: Mock }).loginMobiilIdStatus.mockReturnValue(pendingStatus$.asObservable());

    component.mobileIdForm.controls.pid.setValue('12345678901');
    component.mobileIdForm.controls.phoneNumber.setValue('+3725555555');
    await component.onMobileSubmit();

    await vi.advanceTimersByTimeAsync(500);
    expect((mockUserStore as { loginMobiilIdStatus: Mock }).loginMobiilIdStatus).toHaveBeenCalledTimes(1);

    await vi.advanceTimersByTimeAsync(3000);
    expect((mockUserStore as { loginMobiilIdStatus: Mock }).loginMobiilIdStatus).toHaveBeenCalledTimes(1);
    vi.useRealTimers();
  });

  it('should call authIdCard', async () => {
    (mockUserStore as { loginIdCardInit: Mock }).loginIdCardInit.mockResolvedValue({ nonce: 'server-nonce-123' });
    (authenticate as Mock).mockResolvedValue({ response: 'test' });
    (mockUserStore as { loginIdCard: Mock }).loginIdCard.mockResolvedValue(undefined);

    await component.authIdCard();

    expect((mockUserStore as { loginIdCardInit: Mock }).loginIdCardInit).toHaveBeenCalled();
    expect(authenticate).toHaveBeenCalledWith('server-nonce-123', { lang: 'et' });
    expect((mockUserStore as { loginIdCard: Mock }).loginIdCard).toHaveBeenCalledWith({ response: 'test', nonce: 'server-nonce-123' });
  });

  it('should handle ID-card authentication error', async () => {
    (mockUserStore as { loginIdCardInit: Mock }).loginIdCardInit.mockResolvedValue({ nonce: 'server-nonce-123' });
    (authenticate as Mock).mockRejectedValue(new Error('Auth failed'));

    await component.authIdCard();

    expect(component.error()).toBe('Auth failed');
    expect(component.isLoadingIdCard()).toBeFalsy();
  });

  it('should handle ID-card API 400 error message', async () => {
    (mockUserStore as { loginIdCardInit: Mock }).loginIdCardInit.mockResolvedValue({ nonce: 'server-nonce-123' });
    (authenticate as Mock).mockResolvedValue({ response: 'test' });
    (mockUserStore as { loginIdCard: Mock }).loginIdCard.mockRejectedValue({
      error: { status: { message: 'Missing or expired Web-eID authentication challenge.' } }
    });

    await component.authIdCard();

    expect(component.error()).toBe('Missing or expired Web-eID authentication challenge.');
    expect(component.isLoadingIdCard()).toBeFalsy();
  });
});
