import { vi, describe, it, expect, beforeEach } from 'vitest';
import { provideTranslateService } from '@ngx-translate/core';
import { TestBed } from '@angular/core/testing';
import { ArgumentComponent } from './argument.component';
import { TopicArgumentService } from '../../../../../core/services/topic-argument.service';
import { UserStore } from '../../../../../core/state/user.store';
import { NotificationService } from '../../../../../core/services/notification.service';
import { DialogService } from '../../../../../shared/dialog/dialog.service';
import { DomSanitizer } from '@angular/platform-browser';
import { of } from 'rxjs';
import { Argument } from '../../../../../core/interfaces/discussion';
import { AuthDialogService } from '../../../../../core/services/auth-dialog.service';

const mockArgument: Argument = {
  id: 'arg-1',
  type: 'pro',
  subject: 'This is good',
  text: '<p>Body text</p>',
  creator: { id: 'u1', name: 'Alice' },
  votes: { up: { count: 2, selected: false }, down: { count: 0, selected: false }, count: 2 },
  replies: { rows: [], count: 0 },
  edits: { '0': { subject: 'This is good', text: '<p>Body text</p>', createdAt: '2024-01-01' } },
  createdAt: '2024-01-01',
  deletedAt: null,
};

const mockArgumentService = { vote: vi.fn(), save: vi.fn(), update: vi.fn(), delete: vi.fn() };
const mockUserStore = { isAuthenticated: vi.fn(() => true), user: vi.fn(() => ({ id: 'u1' })) };
const mockNotification = { success: vi.fn(), showRaw: vi.fn() };
const mockDialog = { open: vi.fn(() => ({ afterClosed: () => of(true) })) };
const mockSanitizer = { bypassSecurityTrustHtml: vi.fn(v => v) };
const mockAuthDialog = { openLogin: vi.fn(() => ({ afterClosed: () => of(true) })) };

describe('ArgumentComponent', () => {
  let component: ArgumentComponent;
  let fixture: import('@angular/core/testing').ComponentFixture<ArgumentComponent>;

  beforeEach(() => {
    vi.clearAllMocks();
    mockArgumentService.vote.mockReturnValue(of({ up: { count: 3, selected: true }, down: { count: 0, selected: false } }));
    mockArgumentService.save.mockReturnValue(of({ id: 'reply-1' }));
    mockArgumentService.update.mockReturnValue(of({ ...mockArgument, subject: 'Updated' }));
    mockArgumentService.delete.mockReturnValue(of({}));

    TestBed.configureTestingModule({
      imports: [],
      providers: [
        provideTranslateService(),
        { provide: TopicArgumentService, useValue: mockArgumentService },
        { provide: UserStore, useValue: mockUserStore },
        { provide: NotificationService, useValue: mockNotification },
        { provide: DialogService, useValue: mockDialog },
        { provide: DomSanitizer, useValue: mockSanitizer },
        { provide: AuthDialogService, useValue: mockAuthDialog }]
    });

    fixture = TestBed.createComponent(ArgumentComponent);
    component = fixture.componentInstance;
    fixture.componentRef.setInput('argument', { ...mockArgument });
    fixture.componentRef.setInput('topicId', 'topic-1');
    fixture.componentRef.setInput('discussionId', 'disc-1');
    fixture.componentRef.setInput('root', null);
    fixture.detectChanges();
  });

  it('argumentId should combine id and version', () => {
    expect(component.argumentId()).toBe('arg-1_v0');
  });

  it('isEdited returns false for single-edit argument', () => {
    expect(component.isEdited()).toBe(false);
  });

  it('canEdit returns true when user is owner and not deleted', () => {
    expect(component.canEdit()).toBe(true);
  });

  it('canEdit returns false when user is not owner', () => {
    mockUserStore.user.mockReturnValue({ id: 'other-user' });
    expect(component.canEdit()).toBe(false);
  });

  it('vote should call argumentService.vote', () => {
    component.vote(1);
    expect(mockArgumentService.vote).toHaveBeenCalledWith(expect.objectContaining({ value: 1, commentId: 'arg-1' }));
  });

  it('vote should not call service when not authenticated', () => {
    mockUserStore.isAuthenticated.mockReturnValue(false);
    component.vote(1);
    expect(mockArgumentService.vote).not.toHaveBeenCalled();
  });

  it('doDelete should open confirm dialog and call delete on confirm', () => {
    const deletedEmit = vi.spyOn(component.deleted, 'emit');
    component.doDelete();
    expect(mockDialog.open).toHaveBeenCalled();
    expect(mockArgumentService.delete).toHaveBeenCalled();
    expect(deletedEmit).toHaveBeenCalled();
  });

  it('handleShowReply should open login dialog when unauthenticated and show reply form on login', () => {
    mockUserStore.isAuthenticated.mockReturnValue(false);
    component.handleShowReply();
    expect(mockAuthDialog.openLogin).toHaveBeenCalled();
    expect(component.showReplyForm()).toBe(true);
  });

  it('displays replies from replies.rows when clicking show replies even if children is empty array', () => {
    const reply: Argument = {
      id: 'reply-1',
      type: 'reply',
      text: 'First reply body',
      parent: { id: 'arg-1', version: 0 },
      creator: { id: 'u2', name: 'Bob' },
      votes: { up: { count: 0, selected: false }, down: { count: 0, selected: false }, count: 0 },
      replies: { rows: [], count: 0 },
      edits: { '0': { text: 'First reply body', createdAt: '2024-01-02' } },
      createdAt: '2024-01-02',
      deletedAt: null,
    };

    fixture.componentRef.setInput('argument', {
      ...mockArgument,
      children: [],
      replies: { count: 1, rows: [reply] },
    });
    fixture.detectChanges();

    expect(fixture.nativeElement.querySelector('.replies_wrap')).toBeNull();

    const showRepliesBtn = fixture.nativeElement.querySelector('.btn_ghost_reply_argument') as HTMLButtonElement;
    expect(showRepliesBtn).toBeTruthy();
    showRepliesBtn.click();
    fixture.detectChanges();

    const repliesWrap = fixture.nativeElement.querySelector('.replies_wrap');
    expect(repliesWrap).toBeTruthy();
    expect(repliesWrap.textContent).toContain('First reply body');
  });

  it('renders nested children on level-1 reply when showReplies is true and omits empty .replies_wrap on leaf reply', () => {
    const leafChild: Argument = {
      id: 'reply-2',
      type: 'reply',
      text: 'Nested leaf reply',
      parent: { id: 'reply-1', version: 0 },
      creator: { id: 'u3', name: 'Carol' },
      votes: { up: { count: 0, selected: false }, down: { count: 0, selected: false }, count: 0 },
      replies: { rows: [], count: 0 },
      edits: { '0': { text: 'Nested leaf reply', createdAt: '2024-01-03' } },
      createdAt: '2024-01-03',
      deletedAt: null,
    };

    const level1Reply: Argument = {
      id: 'reply-1',
      type: 'reply',
      text: 'Level 1 reply',
      parent: { id: 'arg-1', version: 0 },
      creator: { id: 'u2', name: 'Bob' },
      votes: { up: { count: 0, selected: false }, down: { count: 0, selected: false }, count: 0 },
      replies: { rows: [], count: 0 },
      children: [leafChild],
      edits: { '0': { text: 'Level 1 reply', createdAt: '2024-01-02' } },
      createdAt: '2024-01-02',
      deletedAt: null,
    };

    fixture.componentRef.setInput('argument', {
      ...mockArgument,
      replies: { count: 2, rows: [level1Reply] },
    });
    fixture.componentRef.setInput('showReplies', true);
    fixture.detectChanges();

    const wraps = fixture.nativeElement.querySelectorAll('.replies_wrap');
    // Outer wrap (arg-1 -> reply-1) + level-1 wrap (reply-1 -> reply-2); leaf reply-2 should NOT render an empty wrap
    expect(wraps.length).toBe(2);
    expect(fixture.nativeElement.textContent).toContain('Level 1 reply');
    expect(fixture.nativeElement.textContent).toContain('Nested leaf reply');
  });
});
