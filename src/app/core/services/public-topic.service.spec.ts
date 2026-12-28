import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { signal } from '@angular/core';
import { PublicTopicService } from './public-topic.service';
import { ConfigStore } from '../state/config.store';
import { UserStore } from '../state/user.store';

describe('PublicTopicService', () => {
  let service: PublicTopicService;
  let httpMock: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        PublicTopicService,
        { provide: ConfigStore, useValue: { api: { baseUrl: signal('https://api.example.test') } } },
        { provide: UserStore, useValue: { isAuthenticated: signal(false) } },
      ],
    });
    service = TestBed.inject(PublicTopicService);
    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    httpMock.verify();
  });

  it('includes vote and event query params on getItems', () => {
    service.getItems({ page: 1, limit: 10, offset: 0 }).subscribe();

    const req = httpMock.expectOne((r) => r.url === 'https://api.example.test/api/topics');
    expect(req.request.params.getAll('include')).toEqual(['vote', 'event']);
    req.flush({ status: { code: 20000, message: 'OK' }, data: { rows: [], count: 0, countTotal: 0 } });
  });

  it('includes vote and event query params on getPreview', () => {
    service.getPreview(8).subscribe();

    const req = httpMock.expectOne((r) => r.url === 'https://api.example.test/api/topics');
    expect(req.request.params.get('limit')).toBe('8');
    expect(req.request.params.getAll('include')).toEqual(['vote', 'event']);
    req.flush({ status: { code: 20000, message: 'OK' }, data: { rows: [] } });
  });
});
