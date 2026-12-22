import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { firstValueFrom, isEmpty } from 'rxjs';
import { TopicVoteService } from './topic-vote.service';
import { ConfigStore } from '../state/config.store';
import { UserStore } from '../state/user.store';
import { signal } from '@angular/core';

describe('TopicVoteService (#276 voteId guards)', () => {
  let service: TopicVoteService;
  let httpMock: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        TopicVoteService,
        { provide: ConfigStore, useValue: { api: { baseUrl: () => 'http://localhost:3000' } } },
        { provide: UserStore, useValue: { isAuthenticated: signal(true) } },
      ],
    });
    service = TestBed.inject(TopicVoteService);
    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    httpMock.verify();
  });

  it('get() completes empty without issuing HTTP request for missing or "undefined" voteId', async () => {
    for (const badVoteId of [undefined, '', 'undefined', 'null']) {
      const wasEmpty = await firstValueFrom(service.get({ topicId: 't1', voteId: badVoteId }).pipe(isEmpty()));
      expect(wasEmpty).toBe(true);
    }
  });

  it('mutations reject without issuing HTTP request for missing or "undefined" voteId', async () => {
    await expect(firstValueFrom(service.update({ topicId: 't1', voteId: 'undefined' }))).rejects.toThrow();
    await expect(firstValueFrom(service.delete({ topicId: 't1', voteId: '' }))).rejects.toThrow();
    await expect(firstValueFrom(service.cast({ topicId: 't1', voteId: undefined }))).rejects.toThrow();
    await expect(firstValueFrom(service.status({ topicId: 't1', voteId: 'null', token: 'tok' }))).rejects.toThrow();
    await expect(firstValueFrom(service.sign({ topicId: 't1', voteId: undefined }))).rejects.toThrow();
  });
});
