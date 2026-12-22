import { provideRouter } from '@angular/router';
import { Component, signal } from '@angular/core';
@Component({ template: '' }) class EmptyComponent {}
import { vi, describe, it, expect, beforeEach } from 'vitest';
import { TestBed, ComponentFixture } from '@angular/core/testing';
import { NO_ERRORS_SCHEMA } from '@angular/core';
import { By } from '@angular/platform-browser';
import { Location } from '@angular/common';
import { provideTranslateService, TranslateService } from '@ngx-translate/core';
import { of } from 'rxjs';
import { IdeaDialogComponent, IdeaCommentWithParent } from './idea-dialog.component';
import { DIALOG_DATA } from '../../../../../shared/dialog/dialog-tokens';
import { DialogRef } from '../../../../../shared/dialog/dialog-ref';
import { TopicIdeationService } from '../../../../../core/services/topic-ideation.service';
import { TopicService } from '../../../../../core/services/topic.service';
import { UserStore } from '../../../../../core/state/user.store';
import { DialogService } from '../../../../../shared/dialog/dialog.service';
import { IdeaAttachmentService } from '../../../../../core/services/idea-attachment.service';
import { NotificationService } from '../../../../../core/services/notification.service';
import { AuthDialogService } from '../../../../../core/services/auth-dialog.service';
import { Idea, IdeaStatus } from '../../../../../core/interfaces/idea';
import { Topic } from '../../../../../core/interfaces/topic';
import { Ideation, IdeaComment } from '../../../../../core/interfaces/ideation';

const mockIdea: Idea = {
  id: 'idea-1',
  ideationId: 'ideation-1',
  authorId: 'user-1',
  statement: 'Test statement',
  description: 'Test description',
  imageUrl: null,
  demographics: null,
  createdAt: '2024-01-01T12:00:00Z',
  status: IdeaStatus.published,
  updatedAt: '2024-01-01T12:00:00Z',
  deletedAt: null,
  deletedBy: undefined,
  deletedReasonText: null,
  deletedReasonType: null,
  author: { id: 'user-1', name: 'Alice', company: null, email: null, imageUrl: null },
  votes: { up: { count: 3, selected: false }, down: { count: 0, selected: false }, count: 3 },
  favourite: false,
};

const mockTopic = { id: 'topic-1', status: 'ideation', country: 'EE' } as unknown as Topic;
const mockIdeation = { id: 'ideation-1', disableReplies: false, allowAnonymous: false } as Ideation;

const mockReplyRow: IdeaCommentWithParent = {
  id: 'reply-root-1',
  ideaId: 'idea-1',
  ideationId: 'ideation-1',
  authorId: 'user-1',
  text: 'Root reply text',
  createdAt: '2026-01-01',
  updatedAt: '2026-01-01',
  creator: { id: 'user-1', name: 'Alice' },
  parent: { id: 'reply-root-1' },
  replies: { count: 0, rows: [] }
};

const ideationServiceMock = {
  getIdeaFolders: vi.fn().mockReturnValue(of({ rows: [] })),
  getIdeaComments: vi.fn().mockReturnValue(of({ count: 0, rows: [] })),
  getIdeas: vi.fn().mockReturnValue(of({ rows: [mockIdea] })),
  getIdea: vi.fn().mockReturnValue(of(mockIdea)),
  voteIdea: vi.fn().mockReturnValue(of({})),
  addIdeaToFavourites: vi.fn().mockReturnValue(of({})),
  removeIdeaFromFavourites: vi.fn().mockReturnValue(of({})),
  deleteIdea: vi.fn().mockReturnValue(of({})),
};

const attachmentServiceMock = {
  getItems: vi.fn().mockReturnValue(of({ rows: [] })),
};

const topicServiceMock = {
  canEdit: vi.fn().mockReturnValue(false),
  STATUSES: { draft: 'draft', ideation: 'ideation', followUp: 'followUp', voting: 'voting', closed: 'closed', inProgress: 'inProgress' },
};

const dialogRefMock = { close: vi.fn(), afterClosed: () => of(null) };
const dialogServiceMock = { open: vi.fn().mockReturnValue({ afterClosed: () => of(null) }) };

const unauthUserStore = { isAuthenticated: () => false, user: () => null };
const authUserStore = { isAuthenticated: () => true, user: () => ({ id: 'user-1', name: 'Alice' }) };

const notificationServiceMock = { show: vi.fn(), success: vi.fn(), error: vi.fn() };
const authDialogMock = {
  openLogin: vi.fn().mockReturnValue({ afterClosed: () => of(null) }),
};

function createFixture(
  overrides: {
    idea?: Partial<Idea>;
    topic?: Partial<Topic>;
    ideation?: Partial<Ideation>;
    userStore?: object;
    showReplies?: boolean;
  } = {}
): ComponentFixture<IdeaDialogComponent> {
  const idea = overrides.idea ? { ...mockIdea, ...overrides.idea } : mockIdea;
  const topic = overrides.topic ? ({ ...mockTopic, ...overrides.topic } as unknown as Topic) : mockTopic;
  const ideation = overrides.ideation ? { ...mockIdeation, ...overrides.ideation } : mockIdeation;

  TestBed.configureTestingModule({
    imports: [IdeaDialogComponent],
    providers: [
      provideTranslateService(),
      { provide: DIALOG_DATA, useValue: { idea, topic, ideation, showReplies: overrides.showReplies } },
      { provide: DialogRef, useValue: dialogRefMock },
      { provide: TopicIdeationService, useValue: ideationServiceMock },
      { provide: TopicService, useValue: topicServiceMock },
      { provide: IdeaAttachmentService, useValue: attachmentServiceMock },
      { provide: DialogService, useValue: dialogServiceMock },
      { provide: NotificationService, useValue: notificationServiceMock },
      { provide: AuthDialogService, useValue: authDialogMock },
      { provide: UserStore, useValue: overrides.userStore ?? unauthUserStore },
      provideRouter([{ path: '**', component: EmptyComponent }])
    ],
    schemas: [NO_ERRORS_SCHEMA],
  }).compileComponents();

  const fixture = TestBed.createComponent(IdeaDialogComponent);
  fixture.detectChanges();
  Object.defineProperty(TestBed.inject(TranslateService), 'currentLang', { value: signal('en'), configurable: true });
  return fixture;
}

describe('IdeaDialogComponent', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    ideationServiceMock.getIdeaFolders.mockReturnValue(of({ rows: [] }));
    ideationServiceMock.getIdeaComments.mockReturnValue(of({ count: 0, rows: [] }));
    ideationServiceMock.getIdeas.mockReturnValue(of({ rows: [mockIdea] }));
    ideationServiceMock.getIdea.mockReturnValue(of(mockIdea));
    attachmentServiceMock.getItems.mockReturnValue(of({ rows: [] }));
    TestBed.resetTestingModule();
  });

  it('renders without error', () => {
    const fixture = createFixture();
    expect(fixture.componentInstance).toBeTruthy();
  });

  it('sets idea signal from DIALOG_DATA on init', () => {
    const fixture = createFixture();
    expect(fixture.componentInstance.idea()).toEqual({ ...mockIdea, replies: { count: 0 } });
  });

  it('isLoading is false after init', () => {
    const fixture = createFixture();
    expect(fixture.componentInstance.isLoading()).toBe(false);
  });

  it('hasError is false on successful init', () => {
    const fixture = createFixture();
    expect(fixture.componentInstance.hasError()).toBe(false);
  });

  it('loads idea folders on init', () => {
    createFixture();
    expect(ideationServiceMock.getIdeaFolders).toHaveBeenCalledWith(
      expect.objectContaining({ topicId: 'topic-1', ideationId: 'ideation-1', ideaId: 'idea-1' })
    );
  });

  it('loads idea attachments on init', () => {
    createFixture();
    expect(attachmentServiceMock.getItems).toHaveBeenCalledWith(
      expect.objectContaining({ topicId: 'topic-1', ideationId: 'ideation-1', ideaId: 'idea-1' })
    );
  });

  it('loads replies on init and sets replyCount and replies signal', () => {
    ideationServiceMock.getIdeaComments.mockReturnValue(of({ count: 1, rows: [mockReplyRow] }));
    const fixture = createFixture();
    fixture.detectChanges();
    expect(fixture.componentInstance.replyCount()).toBe(1);
    expect(fixture.componentInstance.replies().length).toBe(1);
  });

  it('loads ideas list and sets currentIndex', () => {
    const fixture = createFixture();
    expect(ideationServiceMock.getIdeas).toHaveBeenCalled();
    expect(fixture.componentInstance.hasMoreIdeas()).toBe(false);
  });

  it('shows close button', () => {
    const fixture = createFixture();
    const closeBtn = fixture.nativeElement.querySelector('#close_button');
    expect(closeBtn).toBeTruthy();
  });

  it('shows statement in content', () => {
    const fixture = createFixture();
    const statement = fixture.nativeElement.querySelector('.statement');
    expect(statement).toBeTruthy();
  });

  it('shows author name when author is present', () => {
    const fixture = createFixture();
    const name = fixture.nativeElement.querySelector('.name');
    expect(name?.innerHTML).toContain('Alice');
  });

  it('shows ideaNumber when author is absent', () => {
    const fixture = createFixture({ idea: { author: undefined, authorId: '' } });
    const name = fixture.nativeElement.querySelector('.name');
    expect(name).toBeTruthy();
  });

  it('showReply and showReplies are false initially', () => {
    const fixture = createFixture();
    expect(fixture.componentInstance.showReply()).toBe(false);
    expect(fixture.componentInstance.showReplies()).toBe(false);
  });

  it('when showReplies data flag is true: expands showReplies, and sets showReply only when canReply() is true', () => {
    const unauthFixture = createFixture({ showReplies: true, userStore: unauthUserStore });
    expect(unauthFixture.componentInstance.showReplies()).toBe(true);
    expect(unauthFixture.componentInstance.showReply()).toBe(false);

    TestBed.resetTestingModule();
    const authFixture = createFixture({ showReplies: true, userStore: authUserStore });
    expect(authFixture.componentInstance.showReplies()).toBe(true);
    expect(authFixture.componentInstance.showReply()).toBe(true);
  });

  it('canReply() returns true for authenticated users regardless of topic status', () => {
    for (const status of ['ideation', 'inProgress', 'voting', 'followUp']) {
      TestBed.resetTestingModule();
      const fixture = createFixture({ topic: { status } as Partial<Topic>, userStore: authUserStore });
      expect(fixture.componentInstance.canReply()).toBe(true);
    }
  });

  it('canReply() returns false when disableReplies, allowAnonymous, deletedAt, or unauthenticated', () => {
    const disabledFixture = createFixture({ ideation: { disableReplies: true }, userStore: authUserStore });
    expect(disabledFixture.componentInstance.canReply()).toBe(false);

    TestBed.resetTestingModule();
    const anonFixture = createFixture({ ideation: { allowAnonymous: true }, userStore: authUserStore });
    expect(anonFixture.componentInstance.canReply()).toBe(false);

    TestBed.resetTestingModule();
    const deletedFixture = createFixture({ idea: { deletedAt: '2024-02-01' }, userStore: authUserStore });
    expect(deletedFixture.componentInstance.canReply()).toBe(false);

    TestBed.resetTestingModule();
    const unauthFixture = createFixture({ userStore: unauthUserStore });
    expect(unauthFixture.componentInstance.canReply()).toBe(false);
  });

  it('renders disabled Reply tooltip when ideation.disableReplies or ideation.allowAnonymous is true', () => {
    const fixture = createFixture({ ideation: { disableReplies: true }, userStore: authUserStore });
    const tooltip = fixture.nativeElement.querySelector('.idea_footer .buttons_wrap cos-tooltip');
    expect(tooltip).toBeTruthy();
    const disabledReplyBtn = fixture.nativeElement.querySelector('.idea_footer .buttons_wrap .btn_reply.disabled');
    expect(disabledReplyBtn).toBeTruthy();

    TestBed.resetTestingModule();
    const anonFixture = createFixture({ ideation: { allowAnonymous: true }, userStore: authUserStore });
    expect(anonFixture.nativeElement.querySelector('.idea_footer .buttons_wrap cos-tooltip')).toBeTruthy();
  });

  it('hasPrev returns false when currentIndex is 0 and only one idea', () => {
    ideationServiceMock.getIdeas.mockReturnValue(of({ rows: [mockIdea] }));
    const fixture = createFixture();
    fixture.detectChanges();
    expect(fixture.componentInstance.hasPrev()).toBe(false);
  });

  it('hasPrev and hasNext return true when multiple ideas', () => {
    ideationServiceMock.getIdeas.mockReturnValue(of({
      rows: [{ ...mockIdea, id: 'idea-0' }, mockIdea, { ...mockIdea, id: 'idea-2' }]
    }));
    const fixture = createFixture();
    fixture.detectChanges();
    expect(fixture.componentInstance.hasPrev()).toBe(true);
    expect(fixture.componentInstance.hasNext()).toBe(true);
  });

  it('prevIdea decrements currentIndex and loads new idea data using location.replaceState', () => {
    ideationServiceMock.getIdeas.mockReturnValue(of({
      rows: [{ ...mockIdea, id: 'idea-0' }, mockIdea]
    }));
    const fixture = createFixture();
    const location = TestBed.inject(Location);
    const replaceStateSpy = vi.spyOn(location, 'replaceState');
    fixture.detectChanges();
    fixture.componentInstance.prevIdea();
    expect(fixture.componentInstance.idea().id).toBe('idea-0');
    expect(replaceStateSpy).toHaveBeenCalledWith(expect.stringContaining('idea-0'));
  });

  it('nextIdea increments currentIndex and loads new idea data using location.replaceState', () => {
    ideationServiceMock.getIdeas.mockReturnValue(of({
      rows: [mockIdea, { ...mockIdea, id: 'idea-2' }]
    }));
    const fixture = createFixture();
    const location = TestBed.inject(Location);
    const replaceStateSpy = vi.spyOn(location, 'replaceState');
    fixture.detectChanges();
    fixture.componentInstance.nextIdea();
    expect(fixture.componentInstance.idea().id).toBe('idea-2');
    expect(replaceStateSpy).toHaveBeenCalledWith(expect.stringContaining('idea-2'));
  });

  it('filters out draft and deleted ideas from ideas list', () => {
    const draftIdea = { ...mockIdea, id: 'draft-1', status: IdeaStatus.draft };
    const deletedIdea = { ...mockIdea, id: 'deleted-1', deletedAt: '2024-01-02' };
    const validIdea = { ...mockIdea, id: 'valid-1' };
    ideationServiceMock.getIdeas.mockReturnValue(of({
      rows: [mockIdea, draftIdea, deletedIdea, validIdea]
    }));
    const fixture = createFixture();
    fixture.detectChanges();
    const ids = fixture.componentInstance.ideas().map(i => i.id);
    expect(ids).toContain('idea-1');
    expect(ids).toContain('valid-1');
    expect(ids).not.toContain('draft-1');
    expect(ids).not.toContain('deleted-1');
  });

  it('closes dialog immediately if opened with draft idea', () => {
    const draftIdea = { ...mockIdea, id: 'draft-1', status: IdeaStatus.draft };
    createFixture({ idea: draftIdea });
    expect(dialogRefMock.close).toHaveBeenCalled();
  });

  it('toggleFavourite calls removeIdeaFromFavourites when idea is already favourite', () => {
    const fixture = createFixture({ idea: { favourite: true }, userStore: authUserStore });
    fixture.componentInstance.toggleFavourite();
    expect(ideationServiceMock.removeIdeaFromFavourites).toHaveBeenCalled();
  });

  it('toggleFavourite calls addIdeaToFavourites when idea is not favourite', () => {
    const fixture = createFixture({ userStore: authUserStore });
    fixture.componentInstance.toggleFavourite();
    expect(ideationServiceMock.addIdeaToFavourites).toHaveBeenCalled();
  });

  it('voteIdea does nothing when not authenticated', () => {
    const fixture = createFixture();
    fixture.componentInstance.voteIdea(1);
    expect(ideationServiceMock.voteIdea).not.toHaveBeenCalled();
  });

  it('voteIdea calls service when authenticated and voting is allowed', () => {
    const fixture = createFixture({ userStore: authUserStore });
    fixture.componentInstance.voteIdea(1);
    expect(ideationServiceMock.voteIdea).toHaveBeenCalledWith(
      expect.objectContaining({ topicId: 'topic-1', ideationId: 'ideation-1', ideaId: 'idea-1', value: 1 })
    );
  });

  it('canVote returns true when topic status is ideation', () => {
    const fixture = createFixture();
    expect(fixture.componentInstance.canVote()).toBe(true);
  });

  it('canEditIdea returns false when user is not the author', () => {
    const fixture = createFixture({ userStore: { isAuthenticated: () => true, user: () => ({ id: 'other-user' }) } });
    expect(fixture.componentInstance.canEditIdea()).toBe(false);
  });

  it('canEditIdea returns true when user is the author and idea is not deleted', () => {
    const fixture = createFixture({ userStore: authUserStore });
    expect(fixture.componentInstance.canEditIdea()).toBe(true);
  });

  it('isImageViewed returns false before toggling', () => {
    const fixture = createFixture();
    expect(fixture.componentInstance.isImageViewed('img-1')).toBe(false);
  });

  it('toggleImageView adds then removes image from viewed set', () => {
    const fixture = createFixture();
    fixture.componentInstance.toggleImageView('img-1');
    expect(fixture.componentInstance.isImageViewed('img-1')).toBe(true);
    fixture.componentInstance.toggleImageView('img-1');
    expect(fixture.componentInstance.isImageViewed('img-1')).toBe(false);
  });

  it('onReplyAdded reloads replies, updates replyCount and expands showReplies', () => {
    const fixture = createFixture({ userStore: authUserStore });
    vi.clearAllMocks();
    ideationServiceMock.getIdeaComments.mockReturnValue(of({ count: 2, rows: [mockReplyRow] }));
    fixture.componentInstance.onReplyAdded();
    expect(ideationServiceMock.getIdeaComments).toHaveBeenCalled();
    expect(fixture.componentInstance.showReplies()).toBe(true);
    expect(fixture.componentInstance.replyCount()).toBe(2);
    expect(fixture.componentInstance.replies().length).toBe(1);
  });

  it('copyIdeaLink writes url to clipboard and shows notification', () => {
    const fixture = createFixture();
    const writeTextSpy = vi.fn();
    Object.defineProperty(navigator, 'clipboard', {
      value: { writeText: writeTextSpy },
      configurable: true,
    });
    fixture.componentInstance.copyIdeaLink();
    expect(writeTextSpy).toHaveBeenCalled();
    expect(notificationServiceMock.show).toHaveBeenCalledWith('info', 'VIEWS.TOPICS_TOPICID.ARGUMENT_LNK_COPIED');
  });

  it('replyIdea(true) sets showReply to true when user is authenticated and hides footer Reply button', () => {
    const fixture = createFixture({ userStore: authUserStore });
    expect(fixture.componentInstance.showReply()).toBe(false);
    expect(fixture.nativeElement.querySelector('.idea_footer .buttons_wrap .btn_reply')).toBeTruthy();

    fixture.componentInstance.replyIdea(true);
    fixture.detectChanges();

    expect(fixture.componentInstance.showReply()).toBe(true);
    expect(fixture.nativeElement.querySelector('.idea_footer .buttons_wrap .btn_reply')).toBeNull();
    expect(fixture.nativeElement.querySelector('.replies_header .form_wrap app-idea-reply-form')).toBeTruthy();
  });

  it('replyIdea(false) sets showReply to false', () => {
    const fixture = createFixture({ userStore: authUserStore });
    fixture.componentInstance.replyIdea(true);
    expect(fixture.componentInstance.showReply()).toBe(true);

    fixture.componentInstance.replyIdea(false);
    expect(fixture.componentInstance.showReply()).toBe(false);
  });

  it('replyIdea() opens login dialog when user is unauthenticated and opens form on success', () => {
    authDialogMock.openLogin.mockReturnValueOnce({ afterClosed: () => of(true) });
    const fixture = createFixture({ userStore: unauthUserStore });
    fixture.componentInstance.replyIdea(true);
    expect(authDialogMock.openLogin).toHaveBeenCalled();
    expect(fixture.componentInstance.showReply()).toBe(true);
  });

  it('renders .buttons_wrap visibly without mobile_show and toggles .idea_content_replies on Show/Hide replies', () => {
    ideationServiceMock.getIdeaComments.mockReturnValue(of({ count: 2, rows: [mockReplyRow] }));
    const fixture = createFixture({ userStore: authUserStore });
    fixture.detectChanges();

    const buttonsWrap = fixture.nativeElement.querySelector('.idea_footer .buttons_wrap') as HTMLElement;
    expect(buttonsWrap).toBeTruthy();
    expect(buttonsWrap.classList.contains('mobile_show')).toBe(false);

    const toggleBtn = fixture.nativeElement.querySelector('button.btn_replies_toggle') as HTMLButtonElement;
    expect(toggleBtn).toBeTruthy();
    expect(toggleBtn.textContent).toContain('COMPONENTS.ARGUMENT.LNK_SHOW_REPLIES');
    expect(fixture.nativeElement.querySelector('.idea_content_replies')).toBeNull();

    toggleBtn.click();
    fixture.detectChanges();
    expect(fixture.componentInstance.showReplies()).toBe(true);
    expect(fixture.nativeElement.querySelector('.idea_content_replies')).toBeTruthy();
    expect(fixture.nativeElement.querySelector('button.btn_replies_toggle')?.textContent).toContain('COMPONENTS.ARGUMENT.LNK_HIDE_REPLIES');

    (fixture.nativeElement.querySelector('button.btn_replies_toggle') as HTMLButtonElement).click();
    fixture.detectChanges();
    expect(fixture.componentInstance.showReplies()).toBe(false);
    expect(fixture.nativeElement.querySelector('.idea_content_replies')).toBeNull();
  });

  it('reloads comments when <app-idea-reply-form> emits showRepliesChange or <app-idea-reply> emits repliesChanged', () => {
    const replyTwo: IdeaComment = { ...mockReplyRow, id: 'reply-root-2', text: 'Second reply' };
    ideationServiceMock.getIdeaComments.mockReturnValue(of({ count: 1, rows: [mockReplyRow] }));
    const fixture = createFixture({ userStore: authUserStore });

    fixture.componentInstance.replyIdea(true);
    fixture.detectChanges();

    vi.clearAllMocks();
    ideationServiceMock.getIdeaComments.mockReturnValue(of({ count: 2, rows: [mockReplyRow, replyTwo] }));
    const formDe = fixture.debugElement.query(By.css('#reply_form'));
    formDe.triggerEventHandler('showRepliesChange', true);
    fixture.detectChanges();

    expect(ideationServiceMock.getIdeaComments).toHaveBeenCalledTimes(1);
    expect(fixture.componentInstance.replyCount()).toBe(2);
    expect(fixture.componentInstance.replies().length).toBe(2);

    const containers = fixture.nativeElement.querySelectorAll('.replies_content_wrap .reply_container');
    expect(containers.length).toBe(2);
    expect(containers[0].querySelector('.reply_referer')).toBeTruthy();
    expect(containers[0].querySelector('.reply_more')).toBeTruthy();
    expect(containers[1].querySelector('.reply_referer')).toBeTruthy();
    expect(containers[1].querySelector('.reply_more')).toBeNull();

    vi.clearAllMocks();
    ideationServiceMock.getIdeaComments.mockReturnValue(of({ count: 3, rows: [mockReplyRow, replyTwo] }));
    const replyDe = fixture.debugElement.query(By.css('app-idea-reply'));
    replyDe.triggerEventHandler('repliesChanged', undefined);
    fixture.detectChanges();

    expect(ideationServiceMock.getIdeaComments).toHaveBeenCalledTimes(1);
    expect(fixture.componentInstance.replyCount()).toBe(3);
  });

  it('does not render show replies toggle button when replyCount is 0', () => {
    ideationServiceMock.getIdeaComments.mockReturnValue(of({ count: 0, rows: [] }));
    const fixture = createFixture({ userStore: authUserStore });
    fixture.detectChanges();

    const toggleBtn = fixture.nativeElement.querySelector('.btn_replies_toggle');
    expect(toggleBtn).toBeFalsy();
    const replyBtn = fixture.nativeElement.querySelector('.btn_reply');
    expect(replyBtn).toBeTruthy();
  });

  it('renders author info with name and date stacked in header without duplicate footer date', () => {
    const fixture = createFixture();
    const authorInfo = fixture.nativeElement.querySelector('.author_info');
    expect(authorInfo).toBeTruthy();
    expect(authorInfo.querySelector('.name')).toBeTruthy();
    expect(authorInfo.querySelector('.date')).toBeTruthy();
    expect(fixture.nativeElement.querySelector('.footer_date')).toBeNull();
  });

  it('nested reply flattening: flattens recursive descendants into root children with replies reset', () => {
    const fixture = createFixture();
    const component = fixture.componentInstance;

    const mockRows: IdeaCommentWithParent[] = [
      {
        id: 'root-1',
        ideaId: 'idea-1',
        ideationId: 'ideation-1',
        authorId: 'user-1',
        text: 'Root comment',
        createdAt: '2026-01-01',
        updatedAt: '2026-01-01',
        creator: { id: 'user-1', name: 'Root Creator' },
        parent: { id: 'root-1' },
        replies: {
          count: 2,
          rows: [
            {
              id: 'reply-1',
              ideaId: 'idea-1',
              ideationId: 'ideation-1',
              authorId: 'user-2',
              text: 'Direct reply',
              createdAt: '2026-01-02',
              updatedAt: '2026-01-02',
              creator: { id: 'user-2', name: 'Reply Creator' },
              parent: { id: 'root-1' },
              replies: {
                count: 1,
                rows: [
                  {
                    id: 'reply-2',
                    ideaId: 'idea-1',
                    ideationId: 'ideation-1',
                    authorId: 'user-3',
                    text: 'Nested descendant reply',
                    createdAt: '2026-01-03',
                    updatedAt: '2026-01-03',
                    creator: { id: 'user-3', name: 'Nested Creator' },
                    parent: { id: 'reply-1' },
                    replies: { count: 0, rows: [] }
                  }
                ]
              }
            }
          ]
        }
      }
    ];

    const result = component.buildReplyTree(mockRows);
    expect(result.length).toBe(1);
    const root = result[0];
    expect(root.children).toBeDefined();
    expect(root.children?.length).toBe(2);
    expect(root.children?.map(c => c.id)).toEqual(['reply-1', 'reply-2']);

    expect(root.children?.[0].replies).toEqual({ count: 0, rows: [] });
    expect(root.children?.[1].replies).toEqual({ count: 0, rows: [] });
  });

  it('parent population: populates parent creator information from argArray lookup for mentions', () => {
    const fixture = createFixture();
    const component = fixture.componentInstance;

    const mockRows: IdeaCommentWithParent[] = [
      {
        id: 'root-1',
        ideaId: 'idea-1',
        ideationId: 'ideation-1',
        authorId: 'user-1',
        text: 'Root comment',
        createdAt: '2026-01-01',
        updatedAt: '2026-01-01',
        creator: { id: 'user-1', name: 'Root Creator' },
        parent: { id: 'root-1' },
        replies: {
          count: 2,
          rows: [
            {
              id: 'reply-1',
              ideaId: 'idea-1',
              ideationId: 'ideation-1',
              authorId: 'user-2',
              text: 'Direct reply',
              createdAt: '2026-01-02',
              updatedAt: '2026-01-02',
              creator: { id: 'user-2', name: 'Reply Creator' },
              parent: { id: 'root-1' },
              replies: {
                count: 1,
                rows: [
                  {
                    id: 'reply-2',
                    ideaId: 'idea-1',
                    ideationId: 'ideation-1',
                    authorId: 'user-3',
                    text: 'Nested reply',
                    createdAt: '2026-01-03',
                    updatedAt: '2026-01-03',
                    creator: { id: 'user-3', name: 'Nested Creator' },
                    parent: { id: 'reply-1' },
                    replies: { count: 0, rows: [] }
                  }
                ]
              }
            }
          ]
        }
      }
    ];

    const result = component.buildReplyTree(mockRows);
    const root = result[0];
    const reply1 = root.children?.[0] as IdeaCommentWithParent;
    const reply2 = root.children?.[1] as IdeaCommentWithParent;

    expect(reply1.parent?.creator?.name).toBe('Root Creator');
    expect(reply2.parent?.creator?.name).toBe('Reply Creator');
  });

  it('replyCount from object: sets replyCount correctly from total ?? reply ?? 0 object responses', () => {
    ideationServiceMock.getIdeaComments.mockReturnValue(of({
      count: { total: 7, reply: 3, pro: 2, con: 2 } as unknown as number,
      rows: []
    }));
    const fixture = createFixture();
    fixture.componentInstance.loadReplies();
    expect(fixture.componentInstance.replyCount()).toBe(7);

    ideationServiceMock.getIdeaComments.mockReturnValue(of({
      count: { reply: 4 } as unknown as number,
      rows: []
    }));
    fixture.componentInstance.loadReplies();
    expect(fixture.componentInstance.replyCount()).toBe(4);

    ideationServiceMock.getIdeaComments.mockReturnValue(of({
      count: {} as unknown as number,
      rows: []
    }));
    fixture.componentInstance.loadReplies();
    expect(fixture.componentInstance.replyCount()).toBe(0);

    ideationServiceMock.getIdeaComments.mockReturnValue(of({
      count: 9,
      rows: []
    }));
    fixture.componentInstance.loadReplies();
    expect(fixture.componentInstance.replyCount()).toBe(9);
  });
});
