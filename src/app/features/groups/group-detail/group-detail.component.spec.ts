import { TestBed } from '@angular/core/testing';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { runInInjectionContext, EnvironmentInjector, CUSTOM_ELEMENTS_SCHEMA } from '@angular/core';
import { DatePipe, UpperCasePipe, NgTemplateOutlet } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { GroupDetailComponent } from './group-detail.component';
import { GroupDetailService } from '../../../core/services/group-detail.service';
import { GroupMemberTopicService } from '../../../core/services/group-member-topic.service';
import { GroupMemberUserService, GroupMember } from '../../../core/services/group-member-user.service';
import { UserStore } from '../../../core/state/user.store';
import { DialogService } from '../../../shared/dialog/dialog.service';
import { of, Subject, throwError } from 'rxjs';
import { provideRouter, RouterLink } from '@angular/router';
import { provideTranslateService, TranslatePipe } from '@ngx-translate/core';
import { ActivatedRoute, Params } from '@angular/router';

const mockGroup = {
  id: 'group1',
  name: 'Test Group',
  description: 'A test group',
  visibility: 'public',
  userLevel: null,
  favourite: false,
  rules: [],
  creator: { id: 'c1', name: 'Creator' },
  createdAt: '2024-01-01',
  members: { users: { count: 5 }, topics: { count: { inProgress: 2, ideation: 1, voting: 0, followUp: 0 } }, groups: { count: 0 } },
  permission: { level: 'read' },
  imageUrl: null,
  country: null,
  language: null,
  contact: null,
  categories: [],
  join: { token: '', level: 'read' },
  updatedAt: '2024-01-01',
  sourcePartnerId: null,
  sourcePartnerObjectId: null,
  lastActivity: null,
  inviteMessage: null,
};

const paramsSubject = new Subject<Params>();
const fragmentSubject = new Subject<string | null>();

const mockRoute = {
  params: paramsSubject.asObservable(),
  fragment: fragmentSubject.asObservable(),
};

const mockGroupDetailService = {
  loadGroup: vi.fn().mockReturnValue(of(mockGroup)),
  addFavourite: vi.fn().mockReturnValue(of({})),
  removeFavourite: vi.fn().mockReturnValue(of({})),
  joinPublic: vi.fn().mockReturnValue(of({ userLevel: 'read' })),
  leaveGroup: vi.fn().mockReturnValue(of({})),
  deleteGroup: vi.fn().mockReturnValue(of({})),
  canUpdate: vi.fn().mockReturnValue(false),
};

const mockTopicService = {
  loadTopics: vi.fn().mockReturnValue(of({ rows: [], count: 0 })),
  removeTopicFromGroup: vi.fn().mockReturnValue(of({})),
};

const mockMemberService = {
  loadMembers: vi.fn().mockReturnValue(of({ rows: [], count: 0 })),
  updateLevel: vi.fn().mockReturnValue(of({})),
  removeMember: vi.fn().mockReturnValue(of({})),
  LEVELS: ['read', 'admin'],
};

const mockUserStore = {
  isAuthenticated: vi.fn().mockReturnValue(false),
  user: vi.fn().mockReturnValue(null),
};

const mockDialogRef = { afterClosed: vi.fn().mockReturnValue(of(false)) };
const mockDialogService = { open: vi.fn().mockReturnValue(mockDialogRef) };

describe('GroupDetailComponent', () => {
  let injector: EnvironmentInjector;

  beforeEach(() => {
    vi.clearAllMocks();
    TestBed.configureTestingModule({
      imports: [],
      providers: [
        provideTranslateService(),
        provideRouter([]),
        { provide: ActivatedRoute, useValue: mockRoute },
        { provide: GroupDetailService, useValue: mockGroupDetailService },
        { provide: GroupMemberTopicService, useValue: mockTopicService },
        { provide: GroupMemberUserService, useValue: mockMemberService },
        { provide: UserStore, useValue: mockUserStore },
        { provide: DialogService, useValue: mockDialogService }],
    });
    injector = TestBed.inject(EnvironmentInjector);
  });

  function makeComp(): GroupDetailComponent {
    return runInInjectionContext(injector, () => new GroupDetailComponent());
  }

  it('should instantiate', () => {
    expect(makeComp()).toBeTruthy();
  });

  it('defaults to topics tab', () => {
    const comp = makeComp();
    expect(comp.tabSelected()).toBe('topics');
  });

  it('selectTab navigates to fragment', () => {
    const comp = makeComp();
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const router = (comp as any).router;
    const spy = vi.spyOn(router, 'navigate');
    comp.selectTab('members');
    expect(spy).toHaveBeenCalledWith([], { fragment: 'members' });
  });

  it('setVisibility updates filter signal', () => {
    const comp = makeComp();
    comp.setVisibility('favourite');
    expect(comp.topicVisibilityFilter()).toBe('favourite');
  });

  it('setStatus updates filter signal', () => {
    const comp = makeComp();
    comp.setStatus('inProgress');
    expect(comp.topicStatusFilter()).toBe('inProgress');
  });

  it('setOrderBy updates filter signal', () => {
    const comp = makeComp();
    comp.setOrderBy('lastActivity');
    expect(comp.topicOrderFilter()).toBe('lastActivity');
  });

  it('moreInfo defaults to false', () => {
    const comp = makeComp();
    expect(comp.moreInfo()).toBe(false);
  });

  it('toggleFavourite calls addFavourite when not favourited', () => {
    const comp = makeComp();
    comp.group.set({ ...mockGroup, favourite: false });
    comp.toggleFavourite();
    expect(mockGroupDetailService.addFavourite).toHaveBeenCalledWith('group1');
  });

  it('toggleFavourite calls removeFavourite when favourited', () => {
    const comp = makeComp();
    comp.group.set({ ...mockGroup, favourite: true });
    comp.toggleFavourite();
    expect(mockGroupDetailService.removeFavourite).toHaveBeenCalledWith('group1');
  });

  it('isAdmin is false when canUpdate returns false', () => {
    mockGroupDetailService.canUpdate.mockReturnValue(false);
    const comp = makeComp();
    comp.group.set(mockGroup);
    expect(comp.isAdmin()).toBe(false);
  });

  it('isAdmin is true when canUpdate returns true', () => {
    mockGroupDetailService.canUpdate.mockReturnValue(true);
    const comp = makeComp();
    comp.group.set({ ...mockGroup, permission: { level: 'admin' }, userLevel: 'admin' });
    expect(comp.isAdmin()).toBe(true);
  });

  it('totalTopicPages calculated correctly', () => {
    const comp = makeComp();
    comp.topicsCount.set(25);
    expect(comp.totalTopicPages()).toBe(3);
  });

  it('group loads when route params emitted', () => {
    makeComp();
    paramsSubject.next({ groupId: 'group1' });
    expect(mockGroupDetailService.loadGroup).toHaveBeenCalledWith('group1');
  });

  it('updateMemberLevel optimistically updates member level', () => {
    const member: GroupMember = { id: 'u1', name: 'Alice', level: 'read' };
    const comp = makeComp();
    comp.groupId.set('group1');
    comp.members.set([member]);
    comp.updateMemberLevel(member, 'admin');
    expect(comp.members()[0].level).toBe('admin');
    expect(mockMemberService.updateLevel).toHaveBeenCalledWith('group1', 'u1', 'admin');
  });

  it('updateMemberLevel reverts on error', () => {
    mockMemberService.updateLevel.mockReturnValueOnce(throwError(() => new Error('fail')));
    const member: GroupMember = { id: 'u1', name: 'Alice', level: 'read' };
    const comp = makeComp();
    comp.groupId.set('group1');
    comp.members.set([member]);
    comp.updateMemberLevel(member, 'admin');
    expect(comp.members()[0].level).toBe('read');
  });

  it('updateMemberLevel is a no-op when level unchanged', () => {
    const member: GroupMember = { id: 'u1', name: 'Alice', level: 'admin' };
    const comp = makeComp();
    comp.groupId.set('group1');
    comp.members.set([member]);
    comp.updateMemberLevel(member, 'admin');
    expect(mockMemberService.updateLevel).not.toHaveBeenCalled();
  });

  it('confirmRemoveMember opens confirm dialog', () => {
    const member: GroupMember = { id: 'u1', name: 'Alice', level: 'read' };
    const comp = makeComp();
    comp.confirmRemoveMember(member);
    expect(mockDialogService.open).toHaveBeenCalled();
  });

  it('confirmRemoveMember calls removeMember when confirmed', () => {
    mockDialogRef.afterClosed.mockReturnValueOnce(of(true));
    const member: GroupMember = { id: 'u1', name: 'Alice', level: 'read' };
    const comp = makeComp();
    comp.groupId.set('group1');
    comp.confirmRemoveMember(member);
    expect(mockMemberService.removeMember).toHaveBeenCalledWith('group1', 'u1');
  });

  it('confirmRemoveMember uses userId when present', () => {
    mockDialogRef.afterClosed.mockReturnValueOnce(of(true));
    const member: GroupMember = { id: 'u1', userId: 'user-guid', name: 'Alice', level: 'read' };
    const comp = makeComp();
    comp.groupId.set('group1');
    comp.confirmRemoveMember(member);
    expect(mockMemberService.removeMember).toHaveBeenCalledWith('group1', 'user-guid');
  });
});

describe('GroupDetailComponent template', () => {
  beforeEach(async () => {
    vi.clearAllMocks();
    await TestBed.configureTestingModule({
      imports: [GroupDetailComponent],
      providers: [
        provideTranslateService(),
        provideRouter([]),
        { provide: ActivatedRoute, useValue: mockRoute },
        { provide: GroupDetailService, useValue: mockGroupDetailService },
        { provide: GroupMemberTopicService, useValue: mockTopicService },
        { provide: GroupMemberUserService, useValue: mockMemberService },
        { provide: UserStore, useValue: mockUserStore },
        { provide: DialogService, useValue: mockDialogService },
      ],
    })
      .overrideComponent(GroupDetailComponent, {
        set: {
          imports: [RouterLink, TranslatePipe, DatePipe, UpperCasePipe, NgTemplateOutlet, FormsModule],
          schemas: [CUSTOM_ELEMENTS_SCHEMA],
        },
      })
      .compileComponents();
  });

  it('renders tabs, topics area, and members table inside .page_content', () => {
    const fixture = TestBed.createComponent(GroupDetailComponent);
    fixture.componentInstance.group.set(mockGroup);
    fixture.detectChanges();

    const el = fixture.nativeElement as HTMLElement;
    const pageContent = el.querySelector('.page_content');
    expect(pageContent).toBeTruthy();
    expect(pageContent?.querySelector('cos-tabs')).toBeTruthy();
    expect(pageContent?.querySelector('#topics_area')).toBeTruthy();

    fixture.componentInstance.tabSelected.set('members');
    fixture.detectChanges();

    expect(pageContent?.querySelector('.container')).toBeTruthy();
  });

  it('toggles expanded info classes and closes via #close_info button', () => {
    const fixture = TestBed.createComponent(GroupDetailComponent);
    fixture.componentInstance.group.set(mockGroup);
    fixture.componentInstance.moreInfo.set(true);
    fixture.detectChanges();

    const el = fixture.nativeElement as HTMLElement;
    const infoArea = el.querySelector('#group_info_area');
    const collapse = el.querySelector('.extra-info-collapse');
    const closeBtn = infoArea?.querySelector('#close_info') as HTMLButtonElement | null;

    expect(infoArea?.classList.contains('open')).toBe(true);
    expect(collapse?.classList.contains('open')).toBe(true);
    expect(closeBtn).toBeTruthy();

    closeBtn?.click();
    fixture.detectChanges();

    expect(fixture.componentInstance.moreInfo()).toBe(false);
    expect(infoArea?.classList.contains('open')).toBe(false);
    expect(collapse?.classList.contains('open')).toBe(false);
  });

  it('expands via #view_more, updates aria attributes, animates descriptionMaxHeight, and unlocks on transitionend', () => {
    vi.useFakeTimers();
    const rafSpy = vi.spyOn(globalThis, 'requestAnimationFrame').mockImplementation((cb) => {
      return setTimeout(() => cb(performance.now()), 0) as unknown as number;
    });
    const fixture = TestBed.createComponent(GroupDetailComponent);
    fixture.componentInstance.group.set(mockGroup);
    fixture.detectChanges();

    const el = fixture.nativeElement as HTMLElement;
    const descEl = el.querySelector('#group_description') as HTMLElement;
    const viewMoreBtn = el.querySelector('#view_more') as HTMLButtonElement;
    const collapse = el.querySelector('.extra-info-collapse') as HTMLElement;
    Object.defineProperty(descEl, 'scrollHeight', { configurable: true, value: 240 });
    Object.defineProperty(descEl, 'offsetHeight', { configurable: true, value: 60 });
    descEl.getBoundingClientRect = () => ({ height: 60 } as DOMRect);

    try {
      expect(viewMoreBtn.getAttribute('aria-expanded')).toBe('false');
      expect(collapse.getAttribute('aria-hidden')).toBe('true');

      viewMoreBtn.click();
      fixture.detectChanges();
      vi.advanceTimersByTime(1);
      fixture.detectChanges();

      expect(fixture.componentInstance.moreInfo()).toBe(true);
      expect(collapse.classList.contains('open')).toBe(true);
      expect(collapse.getAttribute('aria-hidden')).toBe('false');
      expect(fixture.componentInstance.descriptionMaxHeight()).toBe('240px');

      fixture.componentInstance.onDescriptionTransitionEnd({
        target: descEl,
        propertyName: 'max-height',
      } as unknown as TransitionEvent);
      fixture.detectChanges();
      expect(fixture.componentInstance.descriptionMaxHeight()).toBeNull();
    } finally {
      rafSpy.mockRestore();
      vi.useRealTimers();
    }
  });

  it('collapses via #close_info and clears inline descriptionMaxHeight after animation frame', () => {
    vi.useFakeTimers();
    const rafSpy = vi.spyOn(globalThis, 'requestAnimationFrame').mockImplementation((cb) => {
      return setTimeout(() => cb(performance.now()), 0) as unknown as number;
    });
    const fixture = TestBed.createComponent(GroupDetailComponent);
    fixture.componentInstance.group.set(mockGroup);
    fixture.componentInstance.moreInfo.set(true);
    fixture.detectChanges();

    const el = fixture.nativeElement as HTMLElement;
    const descEl = el.querySelector('#group_description') as HTMLElement;
    const closeBtn = el.querySelector('#close_info') as HTMLButtonElement;
    const collapse = el.querySelector('.extra-info-collapse') as HTMLElement;
    Object.defineProperty(descEl, 'scrollHeight', { configurable: true, value: 240 });
    descEl.getBoundingClientRect = () => ({ height: 240 } as DOMRect);

    try {
      closeBtn.click();
      expect(fixture.componentInstance.moreInfo()).toBe(false);
      expect(fixture.componentInstance.descriptionMaxHeight()).toBe('240px');

      fixture.detectChanges();
      vi.advanceTimersByTime(1);
      fixture.detectChanges();

      expect(collapse.classList.contains('open')).toBe(false);
      expect(collapse.getAttribute('aria-hidden')).toBe('true');
      expect(fixture.componentInstance.descriptionMaxHeight()).toBeNull();
    } finally {
      rafSpy.mockRestore();
      vi.useRealTimers();
    }
  });

  it('toggles moreInfo immediately without inline descriptionMaxHeight when prefers-reduced-motion is enabled', () => {
    const originalMatchMedia = window.matchMedia;
    window.matchMedia = vi.fn().mockReturnValue({
      matches: true,
      media: '(prefers-reduced-motion: reduce)',
      onchange: null,
      addListener: vi.fn(),
      removeListener: vi.fn(),
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
      dispatchEvent: vi.fn(),
    });
    const fixture = TestBed.createComponent(GroupDetailComponent);
    fixture.componentInstance.group.set(mockGroup);
    fixture.detectChanges();

    try {
      fixture.componentInstance.toggleMoreInfo(true);
      expect(fixture.componentInstance.moreInfo()).toBe(true);
      expect(fixture.componentInstance.descriptionMaxHeight()).toBeNull();

      fixture.componentInstance.toggleMoreInfo(false);
      expect(fixture.componentInstance.moreInfo()).toBe(false);
      expect(fixture.componentInstance.descriptionMaxHeight()).toBeNull();
    } finally {
      window.matchMedia = originalMatchMedia;
    }
  });

  it('renders consistent 16px icons and status colors in #info_items_wrap', () => {
    const fixture = TestBed.createComponent(GroupDetailComponent);
    fixture.componentInstance.group.set(mockGroup);
    fixture.detectChanges();

    const icons = Array.from(
      (fixture.nativeElement as HTMLElement).querySelectorAll('#info_items_wrap .info_item cos-icon')
    );
    expect(icons.length).toBe(6);

    const expected: { name: string; color: string | null }[] = [
      { name: 'users-filled', color: null },
      { name: 'topic', color: null },
      { name: 'status-in-progress', color: '#1168A8' },
      { name: 'status-ideation', color: '#E4B722' },
      { name: 'status-voting', color: '#5AB467' },
      { name: 'status-follow-up', color: '#DA7AB1' },
    ];

    expected.forEach((spec, idx) => {
      const icon = icons[idx] as HTMLElement & { size?: number };
      expect(icon.getAttribute('name')).toBe(spec.name);
      expect(icon.getAttribute('color')).toBe(spec.color);
      expect(icon.size).toBe(16);
    });
  });
});
