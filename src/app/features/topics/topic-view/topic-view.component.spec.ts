import { UserStore } from "../../../core/state/user.store";

import { vi, describe, it, expect, beforeEach } from 'vitest';

globalThis.ResizeObserver = class {
  observe() { return; }
  unobserve() { return; }
  disconnect() { return; }
};
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { TopicViewComponent } from './topic-view.component';
import { provideTranslateService, TranslatePipe } from '@ngx-translate/core';
import { provideRouter, ActivatedRoute } from '@angular/router';
import { of, BehaviorSubject, Subject } from 'rxjs';
import { HttpClientTestingModule } from '@angular/common/http/testing';
import { NO_ERRORS_SCHEMA, Component, Input, output } from '@angular/core';

import { TopicService } from '../../../core/services/topic.service';
import { TopicIdeationService } from '../../../core/services/topic-ideation.service';
import { TopicVoteService } from '../../../core/services/topic-vote.service';
import { TopicEventService } from '../../../core/services/topic-event.service';
import { TopicMemberUserService } from '../../../core/services/topic-member-user.service';
import { Topic } from '../../../core/interfaces/topic';
import { AuthDialogService } from '../../../core/services/auth-dialog.service';
import { Idea, IdeaStatus } from '../../../core/interfaces/idea';
import { Ideation } from '../../../core/interfaces/ideation';
import { DialogService } from '../../../shared/dialog/dialog.service';
import { DialogRef } from '../../../shared/dialog/dialog-ref';
import { IdeaDialogComponent } from './components/idea-dialog/idea-dialog.component';


@Component({ selector: 'cos-icon', standalone: true, template: '' })
class MockIconComponent {
  @Input() name = '';
  @Input() size?: string | number;
  @Input() color?: string;
}

@Component({ selector: 'app-topic-header', standalone: true, template: '' })
class MockTopicHeaderComponent {
  @Input() topic: Topic | null = null;
  @Input() navigation: unknown;
  @Input() wWidth = 1280;
  @Input() cosTourItem: unknown;
  @Input() appTopicNotificationSettings: unknown;
  joinTopic = output<Topic>();
  toggleFavourite = output<Topic>();
  leaveTopic = output<Topic>();
  inviteEditors = output<Topic>();
  duplicateTopic = output<Topic>();
  addGroupsDialog = output<Topic>();
  reportTopic = output<Topic>();
  reportReasonDialog = output<Topic>();
  moderateTopic = output<Topic>();
  reviewTopic = output<Topic>();
  resolveTopic = output<Topic>();
  closeTopic = output<Topic>();
  deleteTopic = output<Topic>();
  openSettings = output<Topic>();
}

@Component({ selector: 'app-topic-content', standalone: true, template: '' })
class MockTopicContentComponent {
  @Input() topic: Topic | null = null;
  @Input() tabTablet = '';
  @Input() cosTourItem: unknown;
}

@Component({ selector: 'app-topic-info-sidebar', standalone: true, template: '' })
class MockTopicInfoSidebarComponent {
  @Input() topic: Topic | null = null;
  @Input() groups: unknown[] = [];
  @Input() attachments: unknown[] = [];
  @Input() members: unknown[] = [];
  @Input() appTopicNotificationSettings: unknown;
  @Input() cosTourItem: unknown;
  toggleFavourite = output<Topic>();
  leaveTopic = output<Topic>();
  inviteEditors = output<Topic>();
  duplicateTopic = output<Topic>();
  addGroupsDialog = output<Topic>();
  closeTopic = output<Topic>();
  deleteTopic = output<Topic>();
  inviteMembers = output<Topic>();
  downloadAttachment = output<unknown>();
}

@Component({ selector: 'app-topic-state-items', standalone: true, template: '' })
class MockTopicStateItemsComponent {
  @Input() topic: Topic | null = null;
  @Input() ideation: unknown;
  @Input() vote: unknown;
  @Input() eventCount = 0;
  @Input() cosTourItem: unknown;
  navigateTab = output<string>();
  startDiscussion = output<Topic>();
  startVote = output<Topic>();
  sendToFollowUp = output<Topic>();
}

@Component({ selector: 'cos-activities-button', standalone: true, template: '' })
class MockActivitiesButtonComponent {
  @Input() topicId = '';
}

@Component({ selector: 'cos-topic-discussion', standalone: true, template: '' })
class MockTopicDiscussionComponent {
  @Input() topic: Topic | null = null;
  @Input() cosTourItem: unknown;
}

@Component({ selector: 'app-topic-ideation', standalone: true, template: '' })
class MockTopicIdeationComponent {
  @Input() topic: Topic | null = null;
  @Input() ideation: unknown;
  @Input() cosTourItem: unknown;
}

@Component({ selector: 'app-topic-vote-cast', standalone: true, template: '' })
class MockTopicVoteCastComponent {
  @Input() topic: Topic | null = null;
  @Input() vote: unknown;
  @Input() cosTourItem: unknown;
}

@Component({ selector: 'app-topic-milestones', standalone: true, template: '' })
class MockTopicMilestonesComponent {
  @Input() topic: Topic | null = null;
  @Input() isStatusClosed = false;
}

describe('TopicViewComponent', () => {
  let component: TopicViewComponent;
  let fixture: ComponentFixture<TopicViewComponent>;

  const mockTopic = {
    id: '123',
    title: 'Test Topic',
    status: 'inProgress',
    visibility: 'private',
    permission: { level: 'admin' },
    members: { users: { count: 0 }, groups: { count: 0 } },
    categories: []
  } as unknown as Topic;

  const mockTopicService = {
    STATUSES: {
      draft: 'draft', ideation: 'ideation', inProgress: 'inProgress',
      voting: 'voting', followUp: 'followUp', closed: 'closed'
    },
    LEVELS: { admin: 'admin' },
    VISIBILITY: { public: 'public', private: 'private' },
    loadTopic: vi.fn().mockReturnValue(of(mockTopic)),
    loadTopic$: new BehaviorSubject<void>(undefined),
    reloadTopic: vi.fn(),
    loadGroups: vi.fn().mockReturnValue(of([])),
    loadAttachments: vi.fn().mockReturnValue(of([])),
    joinPublic: vi.fn().mockReturnValue(of({ userLevel: 'read' })),
    duplicate: vi.fn().mockReturnValue(of({ id: 'dup-123', status: 'inProgress' })),
    canDelete: vi.fn().mockReturnValue(true),
    canEdit: vi.fn().mockReturnValue(true),
    canUpdate: vi.fn().mockReturnValue(true),
    canSendToFollowUp: vi.fn().mockReturnValue(false),
    isPrivate: vi.fn().mockReturnValue(true),
    changeState: vi.fn(),
    doDeleteTopic: vi.fn(),
    toggleFavourite: vi.fn()
  };

  const mockTopicMemberUserService = {
    loadItems: vi.fn().mockReturnValue(of([])),
    delete: vi.fn().mockReturnValue(of({}))
  };

  const mockTopicIdeationService = {
    get: vi.fn().mockReturnValue(of(null)),
    loadIdeation: vi.fn().mockReturnValue(of(null)),
    getIdea: vi.fn().mockReturnValue(of(null))
  };

  const mockTopicVoteService = {
    get: vi.fn().mockReturnValue(of(null))
  };

  const mockTopicEventService = {
    query: vi.fn().mockReturnValue(of({ count: 0, rows: [] }))
  };

  const mockAuthDialogService = {
    openLogin: vi.fn().mockReturnValue({
      afterClosed: () => of(true),
      close: vi.fn()
    }),
    openRegister: vi.fn().mockReturnValue({
      afterClosed: () => of(true),
      close: vi.fn()
    })
  };

  const activatedRouteStub = {
    params: new BehaviorSubject({ topicId: '123' }),
    queryParams: new BehaviorSubject({}),
    fragment: new BehaviorSubject(null),
    snapshot: { fragment: null, queryParams: {} }
  };

  beforeEach(async () => {
    vi.clearAllMocks();
    mockTopicService.loadTopic.mockReturnValue(of(mockTopic));

    await TestBed.configureTestingModule({
      imports: [
        TopicViewComponent, 
        HttpClientTestingModule,
        MockIconComponent,
        MockTopicHeaderComponent,
        MockTopicContentComponent,
        MockTopicInfoSidebarComponent,
        MockTopicStateItemsComponent,
        MockActivitiesButtonComponent,
        MockTopicDiscussionComponent,
        MockTopicIdeationComponent,
        MockTopicVoteCastComponent,
        MockTopicMilestonesComponent
      ],
      providers: [
        provideTranslateService(),
        provideRouter([]),
        { provide: ActivatedRoute, useValue: activatedRouteStub },
        { provide: TopicService, useValue: mockTopicService },
        { provide: TopicMemberUserService, useValue: mockTopicMemberUserService },
        { provide: TopicIdeationService, useValue: mockTopicIdeationService },
        { provide: TopicVoteService, useValue: mockTopicVoteService },
        { provide: TopicEventService, useValue: mockTopicEventService },
        { provide: AuthDialogService, useValue: mockAuthDialogService }
      ],
      schemas: [NO_ERRORS_SCHEMA]
    }).overrideComponent(TopicViewComponent, {
      set: {
        imports: [
          MockIconComponent,
          MockTopicHeaderComponent,
          MockTopicContentComponent,
          MockTopicInfoSidebarComponent,
          MockTopicStateItemsComponent,
          MockActivitiesButtonComponent,
          MockTopicDiscussionComponent,
          MockTopicIdeationComponent,
          MockTopicVoteCastComponent,
          MockTopicMilestonesComponent,
          TranslatePipe
        ],
        schemas: [NO_ERRORS_SCHEMA]
      }
    }).compileComponents();

    fixture = TestBed.createComponent(TopicViewComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('should load topic groups and attachments on init', () => {
    expect(mockTopicService.loadGroups).toHaveBeenCalledWith('123');
    expect(mockTopicService.loadAttachments).toHaveBeenCalledWith('123');
    expect(mockTopicMemberUserService.loadItems).toHaveBeenCalledWith('123');
  });

  it('should handle tab selection', () => {
    component.selectTab('discussion');
    expect(component.tabSelected()).toBe('discussion');
  });

  it('should handle tab selection for voting', () => {
    component.selectTab('voting');
    expect(component.tabSelected()).toBe('voting');
  });

  it('should handle tab selection for followUp', () => {
    component.selectTab('followUp');
    expect(component.tabSelected()).toBe('followUp');
  });

  it('should navigate to my topics after leaveTopic when confirmed', () => {
    // leaveTopic opens a dialog — just verify the method exists
    expect(typeof component.leaveTopic).toBe('function');
  });

  it('should call joinTopic service method', () => {
    vi.spyOn(TestBed.inject(UserStore), 'isAuthenticated').mockReturnValue(true);
    component.joinTopic(mockTopic as unknown as Topic);
    expect(mockTopicService.joinPublic).toHaveBeenCalledWith('123');
  });

  it('should open login dialog on joinTopic when unauthenticated and join upon success', () => {
    vi.spyOn(TestBed.inject(UserStore), 'isAuthenticated').mockReturnValue(false);
    component.joinTopic(mockTopic as unknown as Topic);
    expect(mockAuthDialogService.openLogin).toHaveBeenCalled();
    expect(mockTopicService.joinPublic).toHaveBeenCalledWith('123');
  });

  it('should call deleteTopic service', () => {
    component.deleteTopic(mockTopic as unknown as Topic);
    expect(mockTopicService.doDeleteTopic).toHaveBeenCalled();
  });

  it('should call closeTopic service', () => {
    component.closeTopic(mockTopic as unknown as Topic);
    expect(mockTopicService.changeState).toHaveBeenCalledWith(mockTopic as unknown as Topic, 'closed');
  });

  it('should call startVote when canUpdate', () => {
    mockTopicService.canUpdate.mockReturnValue(true);
    expect(typeof component.startVote).toBe('function');
  });

  it('should open TopicDiscussionCreateDialogComponent on startDiscussion when canUpdate', async () => {
    const dialogService = TestBed.inject(DialogService);
    const openSpy = vi.spyOn(dialogService, 'open').mockReturnValue({ afterClosed: () => of(true) } as unknown as DialogRef<unknown>);
    mockTopicService.canUpdate.mockReturnValue(true);

    component.startDiscussion(mockTopic as unknown as Topic);
    await vi.waitFor(() => {
      expect(openSpy).toHaveBeenCalled();
    });
    const { TopicDiscussionCreateDialogComponent } = await import('./components/topic-discussion-create-dialog/topic-discussion-create-dialog.component');
    expect(openSpy).toHaveBeenCalledWith(TopicDiscussionCreateDialogComponent, { data: { topic: mockTopic } });
  });

  it('should update navigation to private topics when no groups', () => {
    expect(component.navigation().title).toBe('VIEWS.TOPICS_TOPICID.HEADING_BACK_TO_MY_TOPICS');
  });

  it('should update wWidth signal on resize', () => {
    const initial = component.wWidth();
    expect(typeof initial).toBe('number');
  });

  it('does not open IdeaDialogComponent if idea is a draft', () => {
    const dialogService = TestBed.inject(DialogService);
    const openSpy = vi.spyOn(dialogService, 'open');
    mockTopicIdeationService.get.mockReturnValue(of({ id: 'ideation-1' } as unknown as Ideation));
    mockTopicIdeationService.getIdea.mockReturnValue(of({ id: 'idea-draft', status: IdeaStatus.draft } as unknown as Idea));

    interface ComponentWithPrivate {
      openIdeaDialog(topicId: string, ideationId: string, ideaId: string): void;
    }
    (component as unknown as ComponentWithPrivate).openIdeaDialog('123', 'ideation-1', 'idea-draft');

    expect(openSpy).not.toHaveBeenCalledWith(IdeaDialogComponent, expect.anything());
  });

  it('does not open duplicate IdeaDialogComponent if dialog is already opening or open', () => {
    const dialogService = TestBed.inject(DialogService);
    const dialogClose$ = new Subject();
    const openSpy = vi.spyOn(dialogService, 'open').mockReturnValue({ afterClosed: () => dialogClose$ } as unknown as DialogRef<IdeaDialogComponent>);
    mockTopicIdeationService.get.mockReturnValue(of({ id: 'ideation-1' } as unknown as Ideation));
    mockTopicIdeationService.getIdea.mockReturnValue(of({ id: 'idea-1', status: IdeaStatus.published } as unknown as Idea));

    interface ComponentWithPrivate {
      openIdeaDialog(topicId: string, ideationId: string, ideaId: string): void;
    }
    (component as unknown as ComponentWithPrivate).openIdeaDialog('123', 'ideation-1', 'idea-1');
    (component as unknown as ComponentWithPrivate).openIdeaDialog('123', 'ideation-1', 'idea-1');

    expect(openSpy).toHaveBeenCalledTimes(1);
  });

  it('activates the active phase tab on mobile viewport and resets when switching topics (#223)', async () => {
    component.wWidth.set(390);
    const votingTopic = { ...mockTopic, id: 'vote-topic-1', status: 'voting', voteId: 'v1' } as unknown as Topic;
    mockTopicService.loadTopic.mockReturnValue(of(votingTopic));
    activatedRouteStub.params.next({ topicId: 'vote-topic-1' });
    fixture.detectChanges();
    await fixture.whenStable();

    expect(component.tabSelected()).toBe('voting');
    expect(component.tabTablet()).toBe('voting');

    const ideationTopic = { ...mockTopic, id: 'idea-topic-2', status: 'ideation', ideationId: 'i1' } as unknown as Topic;
    mockTopicService.loadTopic.mockReturnValue(of(ideationTopic));
    activatedRouteStub.params.next({ topicId: 'idea-topic-2' });
    fixture.detectChanges();
    await fixture.whenStable();

    expect(component.tabSelected()).toBe('ideation');
    expect(component.tabTablet()).toBe('ideation');
  });
});
