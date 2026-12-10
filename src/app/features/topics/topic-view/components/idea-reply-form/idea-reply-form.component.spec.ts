import { signal } from '@angular/core';
import { Location } from '@angular/common';
import { TestBed } from '@angular/core/testing';
import { provideTranslateService, TranslateService } from '@ngx-translate/core';
import { Router } from '@angular/router';
import { of, throwError } from 'rxjs';
import { vi, describe, it, expect, beforeEach } from 'vitest';
import { IdeaReplyFormComponent } from './idea-reply-form.component';
import { TopicIdeationService } from '../../../../../core/services/topic-ideation.service';
import { NotificationService } from '../../../../../core/services/notification.service';
import { UserStore } from '../../../../../core/state/user.store';
import { DialogService } from '../../../../../shared/dialog/dialog.service';
import { IdeaComment } from '../../../../../core/interfaces/ideation';

describe('IdeaReplyFormComponent', () => {
  let mockIdeationService: {
    COMMENT_TYPES_MAXLENGTH: { reply: number };
    saveIdeaComment: ReturnType<typeof vi.fn>;
    updateIdeaComment: ReturnType<typeof vi.fn>;
  };
  let mockNotification: {
    success: ReturnType<typeof vi.fn>;
    error: ReturnType<typeof vi.fn>;
    showRaw: ReturnType<typeof vi.fn>;
  };
  let mockUserStore: { isAuthenticated: ReturnType<typeof vi.fn>; user: ReturnType<typeof vi.fn> };
  let mockRouter: {
    url: string;
    navigate: ReturnType<typeof vi.fn>;
    createUrlTree: ReturnType<typeof vi.fn>;
    serializeUrl: ReturnType<typeof vi.fn>;
  };
  let mockLocation: { replaceState: ReturnType<typeof vi.fn> };
  let mockDialogService: { open: ReturnType<typeof vi.fn> };

  beforeEach(async () => {
    mockIdeationService = {
      COMMENT_TYPES_MAXLENGTH: { reply: 2048 },
      saveIdeaComment: vi.fn().mockReturnValue(of({ id: 'new-comment' })),
      updateIdeaComment: vi.fn().mockReturnValue(of(undefined))
    };
    mockNotification = { success: vi.fn(), error: vi.fn(), showRaw: vi.fn() };
    mockUserStore = { isAuthenticated: vi.fn().mockReturnValue(true), user: vi.fn().mockReturnValue({ id: 'user1' }) };
    mockRouter = {
      url: '/en/topics/topic1',
      navigate: vi.fn(),
      createUrlTree: vi.fn().mockReturnValue({}),
      serializeUrl: vi.fn().mockReturnValue('/en/topics/topic1/ideation/ideation1/ideas/idea1?replyId=new-comment_v0')
    };
    mockLocation = { replaceState: vi.fn() };
    mockDialogService = { open: vi.fn().mockReturnValue({ afterClosed: () => of(null) }) };

    await TestBed.configureTestingModule({
      imports: [IdeaReplyFormComponent],
      providers: [
        provideTranslateService(),
        { provide: TopicIdeationService, useValue: mockIdeationService },
        { provide: NotificationService, useValue: mockNotification },
        { provide: UserStore, useValue: mockUserStore },
        { provide: Router, useValue: mockRouter },
        { provide: Location, useValue: mockLocation },
        { provide: DialogService, useValue: mockDialogService }
      ]
    }).compileComponents();

    Object.defineProperty(TestBed.inject(TranslateService), 'currentLang', {
      value: signal('en'),
      configurable: true
    });
  });

  const createComponent = async (inputs: {
    topicId?: string;
    ideationId?: string;
    ideaId?: string;
    editMode?: boolean;
    argument?: Partial<IdeaComment>;
  } = {}) => {
    const fixture = TestBed.createComponent(IdeaReplyFormComponent);
    const component = fixture.componentInstance;

    component.topicId.set(inputs.topicId || 'topic1');
    component.ideationId.set(inputs.ideationId || 'ideation1');
    component.ideaId.set(inputs.ideaId || 'idea1');

    if (inputs.editMode !== undefined) component.editMode.set(inputs.editMode);
    if (inputs.argument) component.argument.set(inputs.argument as IdeaComment);

    fixture.detectChanges();
    await fixture.whenStable();
    return { fixture, component };
  };

  it('should create with cosMarkdown textarea, legacy close/submit buttons, and no .heading', async () => {
    const { component, fixture } = await createComponent();
    expect(component).toBeTruthy();

    const compiled = fixture.nativeElement as HTMLElement;
    expect(compiled.querySelector('.heading')).toBeNull();

    const textarea = compiled.querySelector('textarea#argument_reply_text[cosMarkdown]');
    expect(textarea).toBeTruthy();

    const closeBtn = compiled.querySelector('button.close_button.btn_medium_submit_ghost') as HTMLButtonElement;
    expect(closeBtn).toBeTruthy();

    const submitBtn = compiled.querySelector('button.btn_submit_reply.btn_medium_submit') as HTMLButtonElement;
    expect(submitBtn).toBeTruthy();
  });

  it('should enable submit button on textarea input or onTextChange and stay disabled for whitespace-only text', async () => {
    const { component, fixture } = await createComponent();
    const compiled = fixture.nativeElement as HTMLElement;
    const textarea = compiled.querySelector('#argument_reply_text') as HTMLTextAreaElement;
    const submitBtn = compiled.querySelector('button.btn_submit_reply') as HTMLButtonElement;

    expect(submitBtn.disabled).toBe(true);

    textarea.value = '   ';
    textarea.dispatchEvent(new Event('input'));
    fixture.detectChanges();
    expect(component.isValid()).toBe(false);
    expect(submitBtn.disabled).toBe(true);

    textarea.value = 'Valid typed reply';
    textarea.dispatchEvent(new Event('input'));
    fixture.detectChanges();
    expect(component.isValid()).toBe(true);
    expect(submitBtn.disabled).toBe(false);

    component.onTextChange('');
    fixture.detectChanges();
    expect(component.isValid()).toBe(false);
    expect(submitBtn.disabled).toBe(true);

    component.onTextChange('Markdown directive update');
    fixture.detectChanges();
    expect(component.isValid()).toBe(true);
    expect(submitBtn.disabled).toBe(false);
  });

  it('should emit showReplyChange(false) when close button is clicked', async () => {
    const { component, fixture } = await createComponent();
    const emitSpy = vi.spyOn(component.showReplyChange, 'emit');

    const closeBtn = (fixture.nativeElement as HTMLElement).querySelector('button.close_button') as HTMLButtonElement;
    closeBtn.click();
    expect(emitSpy).toHaveBeenCalledWith(false);
  });

  it('should post top-level reply with parentId undefined and parentVersion 0 without calling router.navigate', async () => {
    const { component } = await createComponent();
    const repliesSpy = vi.spyOn(component.showRepliesChange, 'emit');
    const closeSpy = vi.spyOn(component.showReplyChange, 'emit');

    component.onTextChange('Top level reply');
    component.save();

    expect(mockIdeationService.saveIdeaComment).toHaveBeenCalledWith({
      topicId: 'topic1',
      ideationId: 'ideation1',
      ideaId: 'idea1',
      type: 'reply',
      text: 'Top level reply',
      parentId: undefined,
      parentVersion: 0
    });
    expect(mockNotification.success).toHaveBeenCalledWith('COMPONENTS.IDEA_REPLY_FORM.MSG_SUCCESS');
    expect(repliesSpy).toHaveBeenCalledWith(true);
    expect(closeSpy).toHaveBeenCalledWith(false);
    expect(mockRouter.navigate).not.toHaveBeenCalled();
    expect(mockLocation.replaceState).not.toHaveBeenCalled();
  });

  it('should update URL via location.replaceState only when already on /ideas/ route', async () => {
    mockRouter.url = '/en/topics/topic1/ideation/ideation1/ideas/idea1';
    const { component } = await createComponent();

    component.onTextChange('Reply on direct idea route');
    component.save();

    expect(mockRouter.navigate).not.toHaveBeenCalled();
    expect(mockLocation.replaceState).toHaveBeenCalledWith(
      '/en/topics/topic1/ideation/ideation1/ideas/idea1?replyId=new-comment_v0'
    );
  });

  it('should compute parentVersion as edits.length - 1 when posting nested replies', async () => {
    const { component, fixture } = await createComponent({
      argument: {
        id: 'parent-1',
        edits: [{ text: 'v0', createdAt: '2026-01-01' }]
      }
    });

    component.onTextChange('Reply to single-version comment');
    component.save();

    expect(mockIdeationService.saveIdeaComment).toHaveBeenCalledWith(
      expect.objectContaining({
        parentId: 'parent-1',
        parentVersion: 0,
        type: 'reply'
      })
    );

    vi.clearAllMocks();
    component.argument.set({
      id: 'parent-2',
      edits: [
        { text: 'v0', createdAt: '2026-01-01' },
        { text: 'v1', createdAt: '2026-01-02' },
        { text: 'v2', createdAt: '2026-01-03' }
      ]
    } as unknown as IdeaComment);
    fixture.detectChanges();

    component.onTextChange('Reply to multi-version comment');
    component.save();

    expect(mockIdeationService.saveIdeaComment).toHaveBeenCalledWith(
      expect.objectContaining({
        parentId: 'parent-2',
        parentVersion: 2
      })
    );
  });

  it('should edit reply and handle undefined API response without crashing', async () => {
    mockRouter.url = '/en/topics/topic1/ideation/ideation1/ideas/idea1';
    mockIdeationService.updateIdeaComment.mockReturnValue(of(undefined));
    const { component, fixture } = await createComponent({
      editMode: true,
      argument: { id: 'arg1', type: 'reply', text: 'Old text' }
    });
    const repliesSpy = vi.spyOn(component.showRepliesChange, 'emit');
    const closeSpy = vi.spyOn(component.showReplyChange, 'emit');

    TestBed.flushEffects();
    fixture.detectChanges();
    expect(component.replyText()).toBe('Old text');

    component.onTextChange('Updated text');
    component.save();

    expect(mockIdeationService.updateIdeaComment).toHaveBeenCalledWith({
      topicId: 'topic1',
      ideationId: 'ideation1',
      ideaId: 'idea1',
      commentId: 'arg1',
      type: 'reply',
      text: 'Updated text'
    });
    expect(mockNotification.success).toHaveBeenCalledWith('COMPONENTS.IDEA_REPLY_FORM.MSG_SUCCESS');
    expect(repliesSpy).toHaveBeenCalledWith(true);
    expect(closeSpy).toHaveBeenCalledWith(false);
    expect(mockRouter.navigate).not.toHaveBeenCalled();
    expect(mockLocation.replaceState).toHaveBeenCalled();
  });

  it('should normalize HttpErrorResponse field errors without crashing and display error label', async () => {
    const { component, fixture } = await createComponent();
    mockIdeationService.saveIdeaComment.mockReturnValue(
      throwError(() => ({ error: { data: { errors: { text: 'Too long' } } } }))
    );

    component.onTextChange('Test reply');
    component.save();
    fixture.detectChanges();

    expect(component.errors()).toEqual({ text: ['Too long'] });
    const errorLabel = (fixture.nativeElement as HTMLElement).querySelector('.error_label');
    expect(errorLabel).toBeTruthy();
    expect(errorLabel?.textContent).toContain('Too long');
  });

  it('should show error notification when server fails without field errors', async () => {
    const { component } = await createComponent();
    mockIdeationService.saveIdeaComment.mockReturnValue(
      throwError(() => ({ status: 403, error: { status: { message: 'Replies disabled' } } }))
    );

    component.onTextChange('Test reply');
    component.save();

    expect(component.errors()).toEqual({});
    expect(mockNotification.showRaw).toHaveBeenCalledWith('error', 'Replies disabled');

    vi.clearAllMocks();
    mockIdeationService.saveIdeaComment.mockReturnValue(throwError(() => ({ status: 500 })));
    component.save();
    expect(component.errors()).toEqual({});
    expect(mockNotification.error).toHaveBeenCalledWith('MSG_ERROR_POST');
  });
});
