import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { TestBed } from '@angular/core/testing';
import { signal } from '@angular/core';
import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting, HttpTestingController } from '@angular/common/http/testing';
import { SearchService } from './search.service';
import { ConfigStore } from '../state/config.store';
import { UserStore } from '../state/user.store';

describe('SearchService', () => {
  let service: SearchService;
  let httpMock: HttpTestingController;
  let isAuthenticated: ReturnType<typeof signal<boolean>>;

  beforeEach(() => {
    isAuthenticated = signal(false);
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: ConfigStore, useValue: { api: { baseUrl: () => 'https://api.test' } } },
        { provide: UserStore, useValue: { isAuthenticated } }
      ]
    });
    service = TestBed.inject(SearchService);
    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    httpMock.verify();
  });

  it('always calls /api/search even when authenticated and appends array include params (#367)', () => {
    isAuthenticated.set(true);
    let response: unknown;
    service.search('climate change', {
      include: ['my.topic', 'public.topic'],
      limit: 2
    }).subscribe(res => (response = res));

    const req = httpMock.expectOne(r => r.url === 'https://api.test/api/search');
    expect(req.request.method).toBe('GET');
    expect(req.request.withCredentials).toBe(true);
    expect(req.request.params.get('str')).toBe('climate change');
    expect(req.request.params.getAll('include')).toEqual(['my.topic', 'public.topic']);
    expect(req.request.params.get('limit')).toBe('2');

    req.flush({ status: { code: 20000, message: 'OK' }, data: { results: { public: { topics: { count: 0, rows: [] } } } } });
    expect(response).toEqual({ results: { public: { topics: { count: 0, rows: [] } } } });
  });

  it('calls /api/search when unauthenticated', () => {
    isAuthenticated.set(false);
    service.search('test', { include: ['public.topic'] }).subscribe();

    const req = httpMock.expectOne(r => r.url === 'https://api.test/api/search');
    expect(req.request.params.getAll('include')).toEqual(['public.topic']);
    req.flush({ status: { code: 20000, message: 'OK' }, data: { results: {} } });
  });

  it('calls /api/users/self/search/users for searchUsers when authenticated', () => {
    isAuthenticated.set(true);
    service.searchUsers('alice').subscribe();

    const req = httpMock.expectOne(r => r.url === 'https://api.test/api/users/self/search/users');
    expect(req.request.params.get('str')).toBe('alice');
    req.flush({ status: { code: 20000, message: 'OK' }, data: { results: { public: { users: { count: 0, rows: [] } } } } });
  });
});
