import { vi, describe, it, expect, beforeEach } from 'vitest';
import { TestBed } from '@angular/core/testing';
import { signal } from '@angular/core';
import { provideTranslateService } from '@ngx-translate/core';
import { of, Subject, throwError } from 'rxjs';
import { ActivityFeedComponent } from './activity-feed.component';
import { ActivityFeedState } from '../../state/activity-feed.state';
import { ActivityService } from '../../services/activity.service';

const mockFeedState = {
  isOpen: signal(false),
  groupId: signal<string | undefined>(undefined),
  topicId: signal<string | undefined>(undefined),
  close: vi.fn(),
};
const mockActivityService = {
  hasMore: signal(false),
  isLoading: signal(false),
  filter: signal('all'),
  filters: ['all', 'userTopics', 'userGroups', 'user', 'self'],
  reset: vi.fn(),
  reloadUnreadItems: vi.fn(),
  loadItems: vi.fn().mockReturnValue(of([])),
  loadMore: vi.fn(),
  showActivityUpdateVersions: vi.fn(() => false),
  showActivityDescription: vi.fn(() => false),
  handleActivityRedirect: vi.fn(),
};

describe('ActivityFeedComponent', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockFeedState.isOpen.set(false);
    mockFeedState.groupId.set(undefined);
    mockFeedState.topicId.set(undefined);
    mockActivityService.hasMore.set(false);
    mockActivityService.isLoading.set(false);
    mockActivityService.filter.set('all');
    mockActivityService.loadItems.mockReturnValue(of([]));
    TestBed.configureTestingModule({
      imports: [],
      providers: [
        provideTranslateService(),
        { provide: ActivityFeedState, useValue: mockFeedState },
        { provide: ActivityService, useValue: mockActivityService }],
    });
  });

  it('should create', () => {
    const component = TestBed.runInInjectionContext(() => new ActivityFeedComponent());
    expect(component).toBeTruthy();
  });

  it('should expose feedState', () => {
    const component = TestBed.runInInjectionContext(() => new ActivityFeedComponent());
    expect(component.feedState).toBe(mockFeedState);
  });

  it('feedType should return "global" when no groupId or topicId', () => {
    mockFeedState.groupId.set(undefined);
    mockFeedState.topicId.set(undefined);
    const component = TestBed.runInInjectionContext(() => new ActivityFeedComponent());
    expect(component.feedType).toBe('global');
  });

  it('feedType should return "group" when groupId is set', () => {
    mockFeedState.groupId.set('g1');
    mockFeedState.topicId.set(undefined);
    const component = TestBed.runInInjectionContext(() => new ActivityFeedComponent());
    expect(component.feedType).toBe('group');
  });

  it('feedType should return "topic" when topicId is set', () => {
    mockFeedState.groupId.set(undefined);
    mockFeedState.topicId.set('t1');
    const component = TestBed.runInInjectionContext(() => new ActivityFeedComponent());
    expect(component.feedType).toBe('topic');
  });

  it('close() should reset activity service and close feed', () => {
    const component = TestBed.runInInjectionContext(() => new ActivityFeedComponent());
    component.close();
    expect(mockActivityService.reset).toHaveBeenCalled();
    expect(mockActivityService.reloadUnreadItems).toHaveBeenCalled();
    expect(mockFeedState.close).toHaveBeenCalled();
  });

  it('should render #activity_feed with .open when feedState.isOpen() is true and remove it when false', () => {
    mockFeedState.isOpen.set(false);
    const fixture = TestBed.createComponent(ActivityFeedComponent);
    fixture.detectChanges();
    TestBed.flushEffects();
    fixture.detectChanges();

    const feedEl = fixture.nativeElement.querySelector('#activity_feed') as HTMLElement;
    expect(feedEl).toBeTruthy();
    expect(feedEl.classList).not.toContain('open');

    mockFeedState.isOpen.set(true);
    fixture.detectChanges();
    TestBed.flushEffects();
    fixture.detectChanges();
    expect(feedEl.classList).toContain('open');

    mockFeedState.isOpen.set(false);
    fixture.detectChanges();
    TestBed.flushEffects();
    fixture.detectChanges();
    expect(feedEl.classList).not.toContain('open');
  });

  it('should recover and load activities on reopen after loadItems() errors', () => {
    const sampleGroups = [{
      referer: 'ACTIVITY_FEED.ACTIVITY_USER_CREATE_TOPIC:1',
      values: [{ id: 'a1', updatedAt: '2026-01-01T00:00:00.000Z', data: { type: 'Create' }, values: { className: 'discussion' } }]
    }];
    mockFeedState.isOpen.set(false);
    mockActivityService.loadItems
      .mockReturnValueOnce(throwError(() => new Error('API failure')))
      .mockReturnValueOnce(of(sampleGroups));

    const fixture = TestBed.createComponent(ActivityFeedComponent);
    fixture.detectChanges();
    TestBed.flushEffects();

    mockFeedState.isOpen.set(true);
    fixture.detectChanges();
    TestBed.flushEffects();
    expect(fixture.componentInstance.activities()).toEqual([]);

    mockFeedState.isOpen.set(false);
    fixture.detectChanges();
    TestBed.flushEffects();

    mockFeedState.isOpen.set(true);
    fixture.detectChanges();
    TestBed.flushEffects();
    expect(mockActivityService.loadItems).toHaveBeenCalledTimes(2);
    expect(fixture.componentInstance.activities()).toEqual(sampleGroups);
  });

  it('onScroll() triggers loadMore() only when hasMore() is true and isLoading() is false', () => {
    const fixture = TestBed.createComponent(ActivityFeedComponent);
    mockFeedState.isOpen.set(true);
    fixture.detectChanges();
    TestBed.flushEffects();

    const scrollEl = { scrollTop: 900, clientHeight: 500, scrollHeight: 1500 } as unknown as HTMLElement;
    const event = { target: scrollEl } as unknown as Event;

    // hasMore=false -> does not call loadMore
    mockActivityService.hasMore.set(false);
    mockActivityService.isLoading.set(false);
    fixture.componentInstance.onScroll(event);
    expect(mockActivityService.loadMore).not.toHaveBeenCalled();

    // hasMore=true, isLoading=true -> does not call loadMore
    mockActivityService.hasMore.set(true);
    mockActivityService.isLoading.set(true);
    fixture.componentInstance.onScroll(event);
    expect(mockActivityService.loadMore).not.toHaveBeenCalled();

    // hasMore=true, isLoading=false -> calls loadMore
    mockActivityService.isLoading.set(false);
    fixture.componentInstance.onScroll(event);
    expect(mockActivityService.loadMore).toHaveBeenCalledTimes(1);
  });

  it('deduplicates duplicate referer groups across pages', () => {
    const pageSubject = new Subject<{ referer: string; values: { id: string; updatedAt: string; data: { type: string }; values: { className: string } }[] }[]>();
    mockActivityService.loadItems.mockReturnValue(pageSubject.asObservable());

    const fixture = TestBed.createComponent(ActivityFeedComponent);
    mockFeedState.isOpen.set(true);
    fixture.detectChanges();
    TestBed.flushEffects();

    const g1 = { referer: 'ref-1', values: [{ id: 'a1', updatedAt: '2026-01-01T00:00:01.000Z', data: { type: 'Create' }, values: { className: 'discussion' } }] };
    const g2 = { referer: 'ref-2', values: [{ id: 'a2', updatedAt: '2026-01-01T00:00:00.000Z', data: { type: 'Create' }, values: { className: 'discussion' } }] };
    pageSubject.next([g1]);
    pageSubject.next([g1, g2]);
    fixture.detectChanges();

    expect(fixture.componentInstance.activities().map(g => g.referer)).toEqual(['ref-1', 'ref-2']);
  });

  it('closes on Escape key only when open', () => {
    const fixture = TestBed.createComponent(ActivityFeedComponent);
    mockFeedState.isOpen.set(false);
    fixture.detectChanges();

    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
    expect(mockFeedState.close).not.toHaveBeenCalled();

    mockFeedState.isOpen.set(true);
    fixture.detectChanges();
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
    expect(mockFeedState.close).toHaveBeenCalledTimes(1);
  });

  it('does not leak global filter into topic or group feeds', () => {
    mockActivityService.filter.set('userTopics');
    mockFeedState.topicId.set('topic-42');
    mockFeedState.isOpen.set(true);

    const fixture = TestBed.createComponent(ActivityFeedComponent);
    fixture.detectChanges();
    TestBed.flushEffects();

    expect(mockActivityService.loadItems).toHaveBeenCalledWith({
      groupId: undefined,
      topicId: 'topic-42',
      include: null,
    });
  });

  it('renders .loading_state while isLoading() is true and hides .empty_state', () => {
    mockFeedState.isOpen.set(true);
    mockActivityService.isLoading.set(true);
    const fixture = TestBed.createComponent(ActivityFeedComponent);
    fixture.detectChanges();
    TestBed.flushEffects();
    fixture.detectChanges();

    expect(fixture.nativeElement.querySelector('.loading_state')).toBeTruthy();
    expect(fixture.nativeElement.querySelector('.empty_state')).toBeNull();

    mockActivityService.isLoading.set(false);
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('.loading_state')).toBeNull();
    expect(fixture.nativeElement.querySelector('.empty_state')).toBeTruthy();
  });
});
