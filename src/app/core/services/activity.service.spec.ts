import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting, HttpTestingController } from '@angular/common/http/testing';
import { provideRouter } from '@angular/router';
import { provideTranslateService } from '@ngx-translate/core';
import { ActivityService, ActivityItem } from './activity.service';
import { ConfigStore } from '../state/config.store';
import { UserStore } from '../state/user.store';
import { describe, it, expect, beforeEach, afterEach } from 'vitest';

describe('ActivityService', () => {
  let service: ActivityService;
  let httpMock: HttpTestingController;
  const isAuthenticated = signal(false);

  beforeEach(() => {
    isAuthenticated.set(false);
    TestBed.configureTestingModule({
      imports: [],
      providers: [
        provideTranslateService(),
        ActivityService,
        ConfigStore,
        { provide: UserStore, useValue: { isAuthenticated } },
        provideRouter([]),
        provideHttpClient(),
        provideHttpClientTesting()
      ]
    });
    service = TestBed.inject(ActivityService);
    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    httpMock.verify();
  });

  it('should be created', () => {
    expect(service).toBeTruthy();
  });

  it('should filter out USER_VIEW_ACTIVITY and use it to determine isNew on other activities', () => {
    const mockActivities: ActivityItem[] = [
      {
        id: 'act-new-1',
        updatedAt: '2026-11-15T12:00:00.000Z',
        data: {
          type: 'Create',
          actor: { type: 'User', name: 'Alice' },
          object: { '@type': 'Topic', title: 'New Topic' }
        }
      },
      {
        id: 'view-act',
        updatedAt: '2026-11-15T10:00:00.000Z',
        data: {
          type: 'View',
          actor: { type: 'User' },
          object: { '@type': 'Activity' }
        }
      },
      {
        id: 'act-old-1',
        updatedAt: '2026-11-15T08:00:00.000Z',
        data: {
          type: 'Create',
          actor: { type: 'User', name: 'Bob' },
          object: { '@type': 'Topic', title: 'Old Topic' }
        }
      }
    ];

    let resultGroups: unknown[] = [];
    service.loadItems({ topicId: 't1' }).subscribe(groups => {
      resultGroups = groups;
    });

    const req = httpMock.expectOne(r => r.url.includes('/api/topics/t1/activities'));
    req.flush({ status: { code: 200, message: 'OK' }, data: mockActivities });

    // USER_VIEW_ACTIVITY must NOT be included in the displayed groups
    expect(resultGroups.length).toBe(2);

    const ids = (resultGroups as { values: ActivityItem[] }[]).map(g => g.values[0].id);
    expect(ids).not.toContain('view-act');
    expect(ids).toContain('act-new-1');
    expect(ids).toContain('act-old-1');

    // Newer than lastViewTime (10:00:00) should be isNew: true
    const newActGroup = (resultGroups as { values: ActivityItem[] }[]).find(g => g.values[0].id === 'act-new-1');
    expect(newActGroup?.values[0].isNew).toBe(true);

    // Older than lastViewTime (10:00:00) should be isNew: false
    const oldActGroup = (resultGroups as { values: ActivityItem[] }[]).find(g => g.values[0].id === 'act-old-1');
    expect(oldActGroup?.values[0].isNew).toBe(false);
  });

  it('should sort activity groups newest first (descending)', () => {
    const items: ActivityItem[] = [
      {
        id: 'act-older',
        updatedAt: '2026-11-15T08:00:00.000Z',
        data: { type: 'Create', object: { '@type': 'Topic' } }
      },
      {
        id: 'act-newer',
        updatedAt: '2026-11-15T12:00:00.000Z',
        data: { type: 'Create', object: { '@type': 'Topic' } }
      }
    ];

    const groups = service.activitiesToGroups(items);
    expect(groups[0].values[0].id).toBe('act-newer');
    expect(groups[1].values[0].id).toBe('act-older');
  });

  it('should deduplicate simultaneous unreadCount$ subscriptions and refresh cleanly on reloadUnreadItems()', () => {
    isAuthenticated.set(true);

    const resultsA: number[] = [];
    const resultsB: number[] = [];

    const subA = service.unreadCount$({ topicId: 't1' }).subscribe(v => resultsA.push(v));
    const subB = service.unreadCount$({ topicId: 't1' }).subscribe(v => resultsB.push(v));

    const firstReq = httpMock.expectOne(r => r.url.endsWith('/api/users/self/topics/t1/activities/unread'));
    firstReq.flush({ status: { code: 200, message: 'OK' }, data: { count: '4' } });

    expect(resultsA).toEqual([4]);
    expect(resultsB).toEqual([4]);

    service.reloadUnreadItems();
    const secondReq = httpMock.expectOne(r => r.url.endsWith('/api/users/self/topics/t1/activities/unread'));
    secondReq.flush({ status: { code: 200, message: 'OK' }, data: { count: '0' } });

    expect(resultsA).toEqual([4, 0]);
    expect(resultsB).toEqual([4, 0]);

    subA.unsubscribe();
    subB.unsubscribe();

    // After all subscribers detach, a new subscription creates a fresh stream
    const resultsC: number[] = [];
    const subC = service.unreadCount$({ topicId: 't1' }).subscribe(v => resultsC.push(v));
    const thirdReq = httpMock.expectOne(r => r.url.endsWith('/api/users/self/topics/t1/activities/unread'));
    thirdReq.flush({ status: { code: 200, message: 'OK' }, data: { count: 2 } });
    expect(resultsC).toEqual([2]);
    subC.unsubscribe();
  });

  it('should resolve private /api/users/self paths when authenticated and skip unauthenticated unread HTTP calls', () => {
    // Unauthenticated unread skips HTTP and emits 0
    isAuthenticated.set(false);
    let unauthCount = -1;
    service.getUnreadCount({ topicId: 't1' }).subscribe(v => (unauthCount = v));
    httpMock.expectNone(r => r.url.includes('/activities/unread'));
    expect(unauthCount).toBe(0);

    // Authenticated topic & group unread + feed use /api/users/self prefix
    isAuthenticated.set(true);

    let groupUnread = -1;
    service.getUnreadCount({ groupId: 'g1' }).subscribe(v => (groupUnread = v));
    const groupUnreadReq = httpMock.expectOne(r => r.url.endsWith('/api/users/self/groups/g1/activities/unread'));
    groupUnreadReq.flush({ status: { code: 200, message: 'OK' }, data: { count: 3 } });
    expect(groupUnread).toBe(3);

    const groupSub = service.loadItems({ groupId: 'g1' }).subscribe();
    const groupFeedReq = httpMock.expectOne(r => r.url.endsWith('/api/users/self/groups/g1/activities'));
    groupFeedReq.flush({ status: { code: 200, message: 'OK' }, data: [] });
    groupSub.unsubscribe();

    const topicSub = service.loadItems({ topicId: 't2' }).subscribe();
    const topicFeedReq = httpMock.expectOne(r => r.url.endsWith('/api/users/self/topics/t2/activities'));
    topicFeedReq.flush({ status: { code: 200, message: 'OK' }, data: [] });
    topicSub.unsubscribe();
  });

  it('should handle Update activity with invalid jsonpatch operation or empty result array without throwing', () => {
    isAuthenticated.set(true);
    let emittedGroups: unknown[] | undefined;

    const sub = service.loadItems().subscribe(groups => (emittedGroups = groups));
    const req = httpMock.expectOne(r => r.url.endsWith('/api/users/self/activities'));
    req.flush({
      status: { code: 200, message: 'OK' },
      data: [
        {
          id: 'u1',
          updatedAt: '2026-01-01T00:00:00.000Z',
          data: {
            type: 'Update',
            actor: { type: 'User', name: 'Alice' },
            object: { '@type': 'Topic', id: 't1', title: 'T' },
            origin: { '@type': 'Topic', id: 't1', title: 'T' },
            result: [{ op: 'replace', path: '/nonexistent/deep/path', value: 'x' }]
          }
        },
        {
          id: 'u2',
          updatedAt: '2026-01-01T00:00:01.000Z',
          data: {
            type: 'Update',
            actor: { type: 'User', name: 'Bob' },
            object: { '@type': 'Topic', id: 't2', title: 'T2' },
            origin: { '@type': 'Topic', id: 't2', title: 'T2' },
            result: []
          }
        }
      ]
    });

    expect(emittedGroups).toBeDefined();
    expect(emittedGroups!.length).toBe(1);
    sub.unsubscribe();
  });

  it('should prevent rapid loadMore() bursts while in-flight and track isLoading/hasMore even when < limit items returned', () => {
    isAuthenticated.set(true);
    const pages: unknown[][] = [];

    const sub = service.loadItems().subscribe(groups => pages.push(groups));
    expect(service.isLoading()).toBe(true);

    // 9 items (< limit 10, e.g. server filtered 1 draft) -> hasMore must still be true
    const page1Data = Array.from({ length: 9 }, (_, i) => ({
      id: `a${i}`,
      updatedAt: `2026-01-01T00:00:0${i}.000Z`,
      data: { type: 'Create', actor: { type: 'User', name: 'Alice' }, object: { '@type': 'Topic', title: `T${i}` } }
    }));
    const req1 = httpMock.expectOne(r => r.url.endsWith('/api/users/self/activities') && r.params.get('offset') === '0');
    req1.flush({ status: { code: 200, message: 'OK' }, data: page1Data });

    expect(service.isLoading()).toBe(false);
    expect(service.hasMore()).toBe(true);
    expect(pages.length).toBe(1);

    // Burst of loadMore() calls while page 2 is in flight must trigger only offset=10
    service.loadMore();
    expect(service.isLoading()).toBe(true);
    service.loadMore();
    service.loadMore();

    const req2 = httpMock.expectOne(r => r.url.endsWith('/api/users/self/activities') && r.params.get('offset') === '10');
    req2.flush({ status: { code: 200, message: 'OK' }, data: [] });

    expect(service.isLoading()).toBe(false);
    expect(service.hasMore()).toBe(false);
    expect(pages.length).toBe(2);
    sub.unsubscribe();
  });

  it('should set hasMore false when offset=0 returns only USER_VIEW_ACTIVITY', () => {
    isAuthenticated.set(true);

    const sub = service.loadItems().subscribe();
    const req = httpMock.expectOne(r => r.url.endsWith('/api/users/self/activities') && r.params.get('offset') === '0');
    req.flush({
      status: { code: 200, message: 'OK' },
      data: [{
        id: 'view-only',
        updatedAt: '2026-01-01T00:00:00.000Z',
        data: { type: 'View', actor: { type: 'User' }, object: { '@type': 'Activity' } }
      }]
    });

    expect(service.hasMore()).toBe(false);
    expect(service.isLoading()).toBe(false);
    sub.unsubscribe();
  });

  it('should emit _NONE suffix for Update with level=none and key for reply to idea reply', () => {
    const updateActivity = {
      id: 'upd-none',
      updatedAt: '2026-01-01T00:00:00.000Z',
      data: {
        type: 'Update',
        actor: { type: 'User', name: 'Alice' },
        object: { '@type': 'TopicMemberUser', id: 'u2', level: 'read' },
        origin: { '@type': 'TopicMemberUser', id: 'u2', level: 'read' },
        result: [{ op: 'replace', path: '/level', value: 'none' }]
      }
    };
    const replyToIdeaReply = {
      id: 'rep-1',
      updatedAt: '2026-01-01T00:00:01.000Z',
      data: {
        type: 'Create',
        actor: { type: 'User', name: 'Bob' },
        object: { '@type': 'Comment', id: 'c2' },
        target: { '@type': 'Idea', id: 'i1', topicId: 't1' },
        inReplyTo: { '@type': 'Comment', id: 'c1' }
      }
    };
    const svc = service as unknown as {
      buildActivityString: (a: typeof updateActivity | typeof replyToIdeaReply) => void;
    };
    svc.buildActivityString(updateActivity);
    svc.buildActivityString(replyToIdeaReply);
    expect((updateActivity as unknown as { string: string }).string).toBe(
      'ACTIVITY_FEED.ACTIVITY_USER_UPDATE_TOPICMEMBERUSER_NONE'
    );
    expect((replyToIdeaReply as unknown as { string: string }).string).toBe(
      'ACTIVITY_FEED.ACTIVITY_USER_CREATE_COMMENT_IDEA_IN_REPLY_TO_COMMENT'
    );
  });

  it('assigns non-discussion icon classes for Join Topic, Create Ideation, and Create Vote (#114)', () => {
    const svc = service as unknown as {
      getActivityClassName: (a: ActivityItem) => string;
    };
    expect(svc.getActivityClassName({
      id: '1', updatedAt: '2026-01-01',
      data: { type: 'Join', actor: { type: 'User' }, object: { '@type': 'Topic', id: 't1' } }
    })).toBe('invite');
    expect(svc.getActivityClassName({
      id: '2', updatedAt: '2026-01-01',
      data: { type: 'Create', actor: { type: 'User' }, object: { '@type': 'Ideation', id: 'i1' }, target: { '@type': 'Topic', id: 't1' } }
    })).toBe('ideation');
    expect(svc.getActivityClassName({
      id: '3', updatedAt: '2026-01-01',
      data: { type: 'Create', actor: { type: 'User' }, object: { '@type': 'Vote', id: 'v1' }, target: { '@type': 'Topic', id: 't1' } }
    })).toBe('vote');
    expect(svc.getActivityClassName({
      id: '4', updatedAt: '2026-01-01',
      data: { type: 'Create', actor: { type: 'User' }, object: { '@type': 'Comment', id: 'c1' }, target: { '@type': 'Topic', id: 't1' } }
    })).toBe('comment');
  });

  it('deep-links Idea activities and avoids /topics/undefined on Delete Idea (#226)', () => {
    const router = (service as unknown as { router: { navigate: (...args: unknown[]) => unknown } }).router;
    const navCalls: unknown[][] = [];
    const orig = router.navigate.bind(router);
    router.navigate = (...args: unknown[]) => {
      navCalls.push(args);
      return Promise.resolve(true);
    };
    try {
      service.handleActivityRedirect({
        id: '1', updatedAt: '2026-01-01',
        data: { type: 'Create', object: { '@type': 'Idea', id: 'idea-1', topicId: 't-1' } }
      });
      service.handleActivityRedirect({
        id: '2', updatedAt: '2026-01-01',
        topicIds: ['t-2'],
        data: { type: 'Delete', object: { '@type': 'Idea', id: 'idea-2' } }
      });
    } finally {
      router.navigate = orig;
    }
    expect(navCalls[0]).toEqual([['en', 'topics', 't-1'], { queryParams: { ideaId: 'idea-1' } }]);
    expect(navCalls[1]).toEqual([['en', 'topics', 't-2']]);
  });

  it('routes Invite activities to invite acceptance URL for the invited user and topic/group URL otherwise (#167)', () => {
    const router = (service as unknown as { router: { navigate: (...args: unknown[]) => unknown } }).router;
    const userStore = (service as unknown as { userStore: { isAuthenticated: () => boolean; user: () => { id: string } | null } }).userStore;
    const navCalls: unknown[][] = [];
    const origNav = router.navigate.bind(router);
    const origAuth = userStore.isAuthenticated;
    const origUser = userStore.user;
    router.navigate = (...args: unknown[]) => {
      navCalls.push(args);
      return Promise.resolve(true);
    };
    userStore.isAuthenticated = () => true;
    userStore.user = () => ({ id: 'invitee-1' });
    try {
      service.handleActivityRedirect({
        id: 'a1', updatedAt: '2026-01-01',
        data: { type: 'Invite', object: { '@type': 'Topic', id: 't-1' }, target: { '@type': 'User', id: 'invitee-1', inviteId: 'inv-1' } }
      });
      service.handleActivityRedirect({
        id: 'a2', updatedAt: '2026-01-01',
        data: { type: 'Invite', object: { '@type': 'Group', id: 'g-1' }, target: { '@type': 'User', id: 'invitee-1', inviteId: 'inv-2' } }
      });
      service.handleActivityRedirect({
        id: 'a3', updatedAt: '2026-01-01',
        data: { type: 'Invite', object: { '@type': 'Topic', id: 't-1' }, target: { '@type': 'User', id: 'other-user', inviteId: 'inv-3' } }
      });
    } finally {
      router.navigate = origNav;
      userStore.isAuthenticated = origAuth;
      userStore.user = origUser;
    }
    expect(navCalls[0]).toEqual([['en', 'topics', 't-1', 'invites', 'users', 'inv-1']]);
    expect(navCalls[1]).toEqual([['en', 'groups', 'g-1', 'invites', 'users', 'inv-2']]);
    expect(navCalls[2]).toEqual([['en', 'topics', 't-1']]);
  });
});
