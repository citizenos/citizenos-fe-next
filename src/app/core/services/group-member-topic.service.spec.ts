import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { signal } from '@angular/core';
import { GroupMemberTopicService } from './group-member-topic.service';
import { ConfigStore } from '../state/config.store';
import { UserStore } from '../state/user.store';

describe('GroupMemberTopicService', () => {
  let service: GroupMemberTopicService;
  let httpMock: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        GroupMemberTopicService,
        { provide: ConfigStore, useValue: { api: { baseUrl: signal('https://api.example.test') } } },
        { provide: UserStore, useValue: { isAuthenticated: signal(true) } },
      ],
    });
    service = TestBed.inject(GroupMemberTopicService);
    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    httpMock.verify();
  });

  it('appends include=vote and include=event when include is not supplied', () => {
    service.loadTopics('g1', { limit: 8, offset: 0 }).subscribe();

    const req = httpMock.expectOne((r) => r.url === 'https://api.example.test/api/users/self/groups/g1/members/topics');
    expect(req.request.params.getAll('include')).toEqual(['vote', 'event']);
    req.flush({ status: { code: 20000, message: 'OK' }, data: { rows: [], count: 0 } });
  });

  it('preserves explicit include param when supplied', () => {
    service.loadTopics('g1', { limit: 8, offset: 0, include: ['vote'] }).subscribe();

    const req = httpMock.expectOne((r) => r.url === 'https://api.example.test/api/users/self/groups/g1/members/topics');
    expect(req.request.params.getAll('include')).toEqual(['vote']);
    req.flush({ status: { code: 20000, message: 'OK' }, data: { rows: [], count: 0 } });
  });
});
