import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { TopicInviteUserService } from './topic-invite-user.service';
import { ConfigStore } from '../state/config.store';
import { UserStore } from '../state/user.store';
import { signal } from '@angular/core';

describe('TopicInviteUserService', () => {
  let service: TopicInviteUserService;
  let httpMock: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        TopicInviteUserService,
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: ConfigStore, useValue: { api: { baseUrl: () => 'http://localhost:3000' } } },
        { provide: UserStore, useValue: { isAuthenticated: signal(true) } },
      ],
    });
    service = TestBed.inject(TopicInviteUserService);
    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    httpMock.verify();
  });

  it('unwraps paginated { rows, countTotal } response from loadItems', () => {
    const invite = { id: 'inv-1', topicId: 't-1', level: 'read' };
    let result: unknown;
    service.loadItems('t-1').subscribe(res => { result = res; });

    const req = httpMock.expectOne('http://localhost:3000/api/users/self/topics/t-1/invites/users');
    expect(req.request.method).toBe('GET');
    req.flush({
      status: { code: 20000, message: 'OK' },
      data: { rows: [invite], countTotal: 1, count: 1 },
    });

    expect(result).toEqual([invite]);
  });

  it('handles array response from loadItems', () => {
    const invite = { id: 'inv-2', topicId: 't-1', level: 'edit' };
    let result: unknown;
    service.loadItems('t-1').subscribe(res => { result = res; });

    const req = httpMock.expectOne('http://localhost:3000/api/users/self/topics/t-1/invites/users');
    req.flush({
      status: { code: 20000, message: 'OK' },
      data: [invite],
    });

    expect(result).toEqual([invite]);
  });

  it('splits saves larger than 50 invites into sequential batches of 50', () => {
    const invites = Array.from({ length: 120 }, (_, i) => ({
      email: `user${i}@example.com`,
      level: 'read',
    }));
    let completed = false;
    service.save('t-1', invites).subscribe(() => { completed = true; });

    const req1 = httpMock.expectOne('http://localhost:3000/api/users/self/topics/t-1/invites/users');
    expect(req1.request.body.length).toBe(50);
    req1.flush({ status: { code: 20100, message: 'Created' }, data: { count: 50 } });

    const req2 = httpMock.expectOne('http://localhost:3000/api/users/self/topics/t-1/invites/users');
    expect(req2.request.body.length).toBe(50);
    req2.flush({ status: { code: 20100, message: 'Created' }, data: { count: 50 } });

    const req3 = httpMock.expectOne('http://localhost:3000/api/users/self/topics/t-1/invites/users');
    expect(req3.request.body.length).toBe(20);
    req3.flush({ status: { code: 20100, message: 'Created' }, data: { count: 20 } });

    expect(completed).toBe(true);
  });
});
