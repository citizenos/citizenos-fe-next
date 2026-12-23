import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting, HttpTestingController } from '@angular/common/http/testing';
import { provideTranslateService } from '@ngx-translate/core';
import { UserStore } from './user.store';
import { ConfigStore } from './config.store';
import { UserService } from '../services/user.service';
import { describe, it, expect, beforeEach, afterEach } from 'vitest';

describe('UserStore', () => {
  let store: InstanceType<typeof UserStore>;
  let httpMock: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      imports: [],
      providers: [
        provideTranslateService(),
        UserStore,
        ConfigStore,
        UserService,
        provideHttpClient(),
        provideHttpClientTesting()
      ]
    });
    
    httpMock = TestBed.inject(HttpTestingController);
    store = TestBed.inject(UserStore);

    // Call initial checkStatus() manually as we removed onInit hook
    store.checkStatus();
    const req = httpMock.expectOne('https://dev.api.citizenos.com:3003/api/auth/status');
    req.flush({ data: null });
  });

  afterEach(() => {
    httpMock.verify();
  });

  it('should initialize with default state', () => {
    expect(store.user()).toBeNull();
    expect(store.isAuthenticated()).toBeFalsy();
    expect(store.isLoading()).toBeFalsy();
  });

  it('should call loginSmartIdInit and update loading state', async () => {
    const promise = store.loginSmartIdInit('12345678901');
    
    const req = httpMock.expectOne('https://dev.api.citizenos.com:3003/api/auth/smartid/init');
    expect(store.isLoading()).toBeTruthy();
    
    req.flush({ data: { challengeID: 1234, token: 'tok' } });
    const res = await promise as { challengeID: number };
    
    expect(res.challengeID).toBe(1234);
    expect(store.isLoading()).toBeFalsy();
  });

  it('should call loginSmartIdStatus', async () => {
    const promise = store.loginSmartIdStatus('tok');
    
    const req = httpMock.expectOne((r) => r.url.endsWith('/api/auth/smartid/status') && r.params.get('token') === 'tok');
    req.flush({ status: { code: 20001 } });
    
    const res = await promise as { status: { code: number } };
    expect(res.status.code).toBe(20001);
  });

  it('should call loginMobiilIdInit and update loading state', async () => {
    const promise = store.loginMobiilIdInit('12345678901', '+372555');
    
    const req = httpMock.expectOne((r) => r.url.endsWith('/api/auth/mobile/init'));
    expect(store.isLoading()).toBeTruthy();
    
    req.flush({ data: { challengeID: 1234, token: 'tok' } });
    const res = await promise as { challengeID: number };
    
    expect(res.challengeID).toBe(1234);
    expect(store.isLoading()).toBeFalsy();
  });

  it('should call loginMobiilIdStatus', async () => {
    const promise = store.loginMobiilIdStatus('tok');
    
    const req = httpMock.expectOne((r) => r.url.endsWith('/api/auth/mobile/status') && r.params.get('token') === 'tok');
    req.flush({ status: { code: 20001 } });
    
    const res = await promise as { status: { code: number } };
    expect(res.status.code).toBe(20001);
  });

  it('should call loginIdCardInit', async () => {
    const promise = store.loginIdCardInit();

    const req = httpMock.expectOne((r) => r.url.endsWith('/api/auth/id/init'));
    expect(req.request.method).toBe('GET');
    expect(req.request.withCredentials).toBe(true);
    req.flush({ data: { nonce: 'server-nonce' } });

    const res = await promise;
    expect(res).toEqual({ nonce: 'server-nonce' });
  });

  it('should call loginIdCard', async () => {
    const authResponse = { response: 'test' };
    const promise = store.loginIdCard(authResponse);
    
    const req = httpMock.expectOne((r) => r.url.endsWith('/api/auth/id'));
    expect(req.request.method).toBe('POST');
    expect(req.request.body).toEqual(authResponse);
    
    req.flush({ status: { code: 200 } });
    
    await new Promise(resolve => setTimeout(resolve, 0)); // Wait for second request to be triggered
    
    const statusReq = httpMock.expectOne((r) => r.url.includes('/api/auth/status'));
    statusReq.flush({ data: null });
    
    await promise;
  });

  it('should clear auth state on logout even when API returns 401 (#85)', async () => {
    const loginPromise = store.login('u@example.com', 'pw');
    const loginReq = httpMock.expectOne((r) => r.url.endsWith('/api/auth/login'));
    loginReq.flush({ data: { id: 'u-1', name: 'Test User' } });
    await new Promise(resolve => setTimeout(resolve, 0));
    const statusReq = httpMock.expectOne((r) => r.url.includes('/api/auth/status'));
    statusReq.flush({ data: { id: 'u-1', name: 'Test User' } });
    await loginPromise;
    expect(store.isAuthenticated()).toBe(true);

    const logoutPromise = store.logout();
    const logoutReq = httpMock.expectOne((r) => r.url.endsWith('/api/auth/logout'));
    logoutReq.flush({ status: { code: 40100, message: 'Expired' } }, { status: 401, statusText: 'Unauthorized' });
    await logoutPromise;

    expect(store.isAuthenticated()).toBe(false);
    expect(store.user()).toBeNull();
    expect(store.isLoading()).toBe(false);
  });
});
