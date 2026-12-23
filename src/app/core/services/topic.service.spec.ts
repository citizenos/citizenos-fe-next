import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { provideRouter } from '@angular/router';
import { signal } from '@angular/core';
import { TopicService } from './topic.service';
import { ConfigStore } from '../state/config.store';
import { UserStore } from '../state/user.store';
import { DialogService } from '../../shared/dialog/dialog.service';
import { Topic } from '../interfaces/topic';

describe('TopicService', () => {
  let service: TopicService;
  let httpMock: HttpTestingController;
  let isAuthenticatedSignal: ReturnType<typeof signal<boolean>>;

  const baseTopic = (overrides: Partial<Topic> = {}): Topic =>
    ({
      id: 'topic-1',
      title: 'Test topic',
      intro: null,
      description: '',
      status: 'inProgress',
      visibility: 'public',
      hashtag: null,
      join: { token: '', level: 'read' },
      categories: [],
      endsAt: null,
      createdAt: '',
      updatedAt: '',
      sourcePartnerId: null,
      sourcePartnerObjectId: null,
      permission: { level: 'admin' },
      creator: { id: 'u1', name: 'Alice' },
      lastActivity: null,
      country: null,
      language: null,
      members: { users: { count: 1 }, groups: { count: 0 } },
      voteId: null,
      discussionId: null,
      comments: null,
      padUrl: null,
      imageUrl: null,
      authors: [],
      ...overrides,
    }) as Topic;

  beforeEach(() => {
    isAuthenticatedSignal = signal(true);

    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        provideRouter([]),
        TopicService,
        { provide: ConfigStore, useValue: { api: { baseUrl: signal('https://api.example.test') } } },
        { provide: UserStore, useValue: { isAuthenticated: isAuthenticatedSignal } },
        { provide: DialogService, useValue: { open: vi.fn(), closeAll: vi.fn() } },
      ],
    });

    service = TestBed.inject(TopicService);
    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    httpMock.verify();
  });

  it('should use authenticated prefix when user is logged in and public prefix otherwise', () => {
    service.get('t-1').subscribe();
    const authReq = httpMock.expectOne('https://api.example.test/api/users/self/topics/t-1');
    expect(authReq.request.method).toBe('GET');
    authReq.flush({ data: baseTopic({ id: 't-1' }) });

    isAuthenticatedSignal.set(false);
    service.get('t-2').subscribe();
    const publicReq = httpMock.expectOne('https://api.example.test/api/topics/t-2');
    expect(publicReq.request.method).toBe('GET');
    publicReq.flush({ data: baseTopic({ id: 't-2' }) });
  });

  it('should reload topic stream when reloadTopic is triggered and tear down on unsubscribe', () => {
    const received: string[] = [];
    const sub = service.loadTopic('t-1').subscribe(t => received.push(t.id));

    const req1 = httpMock.expectOne('https://api.example.test/api/users/self/topics/t-1');
    req1.flush({ data: baseTopic({ id: 't-1-v1' }) });

    service.reloadTopic();
    const req2 = httpMock.expectOne('https://api.example.test/api/users/self/topics/t-1');
    req2.flush({ data: baseTopic({ id: 't-1-v2' }) });

    expect(received).toEqual(['t-1-v1', 't-1-v2']);
    sub.unsubscribe();
  });

  it('should build download URL matching auth state', () => {
    expect(service.getDownloadUrl('t-9')).toBe('https://api.example.test/api/users/self/topics/t-9/download');
    isAuthenticatedSignal.set(false);
    expect(service.getDownloadUrl('t-9')).toBe('https://api.example.test/api/topics/t-9/download');
  });

  it('should evaluate permission and status helper methods accurately', () => {
    const adminOpen = baseTopic({ permission: { level: 'admin' }, status: 'inProgress', visibility: 'private' });
    const editorOpen = baseTopic({ permission: { level: 'edit' }, status: 'ideation', visibility: 'public' });
    const closedTopic = baseTopic({ permission: { level: 'admin' }, status: 'closed', voteId: 'v1' });
    const voteTopic = baseTopic({ permission: { level: 'admin' }, status: 'voting', voteId: 'v1' });

    expect(service.isPrivate(adminOpen)).toBe(true);
    expect(service.isPrivate(editorOpen)).toBe(false);

    expect(service.canUpdate(adminOpen)).toBe(true);
    expect(service.canUpdate(editorOpen)).toBe(false);
    expect(service.canUpdate(closedTopic)).toBe(false);

    expect(service.canEdit(editorOpen)).toBe(true);
    expect(service.canEdit(closedTopic)).toBe(false);

    expect(service.canEditDescription(editorOpen)).toBe(true);
    expect(service.canEditDescription(voteTopic)).toBe(false);

    expect(service.canDelete(closedTopic)).toBe(true);
    expect(service.canDelete(editorOpen)).toBe(false);

    expect(service.canSendToVote(adminOpen)).toBe(true);
    expect(service.canSendToVote(voteTopic)).toBe(false);

    expect(service.canSendToFollowUp(voteTopic)).toBe(true);
    expect(service.canSendToFollowUp(adminOpen)).toBe(false);

    expect(service.canShare(adminOpen)).toBe(true);
    expect(service.canShare(baseTopic({ visibility: 'private', permission: { level: 'read' } }))).toBe(false);

    expect(service.canLeave()).toBe(true);
    isAuthenticatedSignal.set(false);
    expect(service.canLeave()).toBe(false);
  });

  it('canReview requires edit permission and moderatedReasonType (#326)', () => {
    const moderatedEdit = baseTopic({
      permission: { level: 'edit' },
      report: { id: 'r1', moderatedReasonType: 'spam' } as unknown as Topic['report']
    });
    const moderatedRead = baseTopic({
      permission: { level: 'read' },
      report: { id: 'r2', moderatedReasonType: 'spam' } as unknown as Topic['report']
    });
    const unmoderatedEdit = baseTopic({
      permission: { level: 'edit' },
      report: { id: 'r3' } as unknown as Topic['report']
    });

    expect(service.canReview(moderatedEdit)).toBe(true);
    expect(service.canReview(moderatedRead)).toBe(false);
    expect(service.canReview(unmoderatedEdit)).toBe(false);
  });
});
