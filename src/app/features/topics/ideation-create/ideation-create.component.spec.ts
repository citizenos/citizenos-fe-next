import { vi, describe, it, expect, beforeEach } from 'vitest';
import { provideTranslateService } from '@ngx-translate/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter, ActivatedRoute, Router } from '@angular/router';
import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { IdeationCreateComponent } from './ideation-create.component';
import { TopicService } from '../../../core/services/topic.service';
import { Topic } from '../../../core/interfaces/topic';
import { TopicIdeationService } from '../../../core/services/topic-ideation.service';
import { UploadService } from '../../../core/services/upload.service';
import { NotificationService } from '../../../core/services/notification.service';
import { TopicAttachmentService } from '../../../core/services/topic-attachment.service';
import { TopicMemberGroupService } from '../../../core/services/topic-member-group.service';
import { TopicMemberUserService } from '../../../core/services/topic-member-user.service';
import { TopicInviteUserService } from '../../../core/services/topic-invite-user.service';
import { GroupMemberTopicService } from '../../../core/services/group-member-topic.service';
import { DialogService } from '../../../shared/dialog';
import { of, Subject, throwError } from 'rxjs';

const mockTopic = { id: 'topic-1', title: 'Test', visibility: 'private', status: 'draft', categories: [] };
const mockIdeation = { id: 'ideation-1', question: '', allowAnonymous: false, disableReplies: false };
const mockTopicService = {
  save: vi.fn(),
  patch: vi.fn(),
  loadTopic: vi.fn(),
  reloadTopic: vi.fn(),
  readDescription: vi.fn(),
  delete: vi.fn().mockReturnValue(of({})),
  getDownloadUrl: vi.fn().mockReturnValue(''),
  canDelete: vi.fn().mockReturnValue(true),
  canEdit: vi.fn().mockReturnValue(true),
  canUpdate: vi.fn().mockReturnValue(true),
  STATUSES: { inProgress: 'inProgress', voting: 'voting', followUp: 'followUp', closed: 'closed', draft: 'draft' },
  LEVELS: { admin: 'admin', edit: 'edit', read: 'read' }
};
const mockIdeationService = { save: vi.fn(), update: vi.fn(), get: vi.fn() };
const mockUploadService = { upload: vi.fn() };
const mockNotificationService = { success: vi.fn(), showRaw: vi.fn(), error: vi.fn(), show: vi.fn() };
const mockTopicAttachmentService = { getItems: vi.fn() };
const mockTopicMemberGroupService = { loadItems: vi.fn() };
const mockTopicMemberUserService = { loadItems: vi.fn() };
const mockTopicInviteUserService = { loadItems: vi.fn() };
const mockGroupMemberTopicService = { addTopic: vi.fn(), removeTopicFromGroup: vi.fn() };
const mockDialogService = { open: vi.fn().mockReturnValue({ afterClosed: () => of(false) }) };

describe('IdeationCreateComponent (business logic)', () => {
  let component: IdeationCreateComponent;

  beforeEach(() => {
    vi.clearAllMocks();
    mockTopicService.save.mockReturnValue(of(mockTopic));
    mockTopicService.patch.mockReturnValue(of(mockTopic));
    mockTopicService.loadTopic.mockReturnValue(of(mockTopic));
    mockTopicService.readDescription.mockReturnValue(of({ description: '' }));
    mockIdeationService.save.mockReturnValue(of(mockIdeation));
    mockIdeationService.update.mockReturnValue(of(mockIdeation));
    mockIdeationService.get.mockReturnValue(of(mockIdeation));
    mockTopicAttachmentService.getItems.mockReturnValue(of({ rows: [], countTotal: 0 }));
    mockTopicMemberGroupService.loadItems.mockReturnValue(of([]));
    mockTopicMemberUserService.loadItems.mockReturnValue(of([]));
    mockTopicInviteUserService.loadItems.mockReturnValue(of([]));
    mockUploadService.upload.mockReturnValue(of({ link: 'https://example.com/image.png' }));

    TestBed.configureTestingModule({
      imports: [],
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        provideTranslateService(),
        provideRouter([
          { path: ':lang/topics/:id', component: class { } },
          { path: ':lang/my/topics', component: class { } },
          { path: '**', component: class { } }
        ]),
        { provide: TopicService, useValue: mockTopicService },
        { provide: TopicIdeationService, useValue: mockIdeationService },
        { provide: UploadService, useValue: mockUploadService },
        { provide: NotificationService, useValue: mockNotificationService },
        { provide: TopicAttachmentService, useValue: mockTopicAttachmentService },
        { provide: TopicMemberGroupService, useValue: mockTopicMemberGroupService },
        { provide: TopicMemberUserService, useValue: mockTopicMemberUserService },
        { provide: TopicInviteUserService, useValue: mockTopicInviteUserService },
        { provide: GroupMemberTopicService, useValue: mockGroupMemberTopicService },
        { provide: DialogService, useValue: mockDialogService },
        { provide: ActivatedRoute, useValue: { snapshot: { params: {} } } }
      ]
    });
    component = TestBed.runInInjectionContext(() => new IdeationCreateComponent());
  });

  it('should start at info step', () => {
    expect(component.currentStep()).toBe('info');
  });

  it('saveToSettings should save topic and ideation if no id', () => {
    component.saveToSettings();
    expect(mockTopicService.save).toHaveBeenCalled();
  });

  it('saveToSettings should skip save if topic has id', () => {
    component.topicModel.set({ id: 'existing-id', title: 'Test' });
    component.saveToSettings();
    expect(mockTopicService.save).not.toHaveBeenCalled();
    expect(component.currentStep()).toBe('settings');
  });

  it('onTopicUpdate merges updates', () => {
    component.onTopicUpdate({ title: 'New Title' });
    expect(component.topicModel().title).toBe('New Title');
  });

  it('onIdeationUpdate merges updates', () => {
    component.onIdeationUpdate({ question: 'What do you think?' });
    expect(component.ideationModel().question).toBe('What do you think?');
  });

  it('onPublish updates ideation FIRST while draft, normalizes empty intro to null, reloads topic, and navigates immediately before opening invite dialog', async () => {
    const callOrder: string[] = [];
    const afterClosed$ = new Subject<boolean>();
    mockDialogService.open.mockReturnValue({ afterClosed: () => afterClosed$.asObservable() });
    mockIdeationService.update.mockImplementation(() => {
      callOrder.push('ideation.update');
      return of(mockIdeation);
    });
    mockTopicService.patch.mockImplementation(() => {
      callOrder.push('topic.patch');
      return of({ ...mockTopic, status: 'ideation' });
    });
    const router = TestBed.inject(Router);
    const navSpy = vi.spyOn(router, 'navigate').mockResolvedValue(true);

    component.topicModel.set({ ...mockTopic, intro: '   ' });
    component.hasChanges.set(true);
    component.ideationModel.set({
      id: 'ideation-1',
      question: ' A question ',
      allowAnonymous: true,
      disableReplies: true,
      template: 'Idea template',
      demographicsConfig: {
        age: { required: true },
        gender: { required: false },
        education: { required: true }
      }
    });

    component.onPublish();

    expect(callOrder).toEqual(['ideation.update', 'topic.patch']);
    expect(mockIdeationService.update).toHaveBeenCalledWith(expect.objectContaining({
      id: 'ideation-1',
      topicId: 'topic-1',
      question: 'A question',
      allowAnonymous: true,
      template: 'Idea template',
      demographicsConfig: { age: { required: true } }
    }));
    expect(mockTopicService.patch).toHaveBeenCalledWith(expect.objectContaining({ status: 'ideation', intro: null }));
    expect(mockTopicService.reloadTopic).toHaveBeenCalled();
    expect(component.hasChanges()).toBe(false);
    expect(mockNotificationService.success).toHaveBeenCalledWith(
      'VIEWS.TOPIC_CREATE.NOTIFICATION_SUCCESS_MESSAGE',
      'VIEWS.TOPIC_CREATE.NOTIFICATION_SUCCESS_TITLE'
    );
    expect(navSpy).toHaveBeenCalledWith(['/', 'en', 'topics', 'topic-1']);
    await Promise.resolve();
    expect(mockDialogService.open).toHaveBeenCalled();
  });

  it('onPublish handles API errors by stopping loader, showing error notification, and not navigating', () => {
    const router = TestBed.inject(Router);
    const navSpy = vi.spyOn(router, 'navigate').mockResolvedValue(true);
    mockTopicService.patch.mockReturnValue(throwError(() => ({ error: { status: { message: 'Validation failed' } } })));

    component.topicModel.set({ ...mockTopic });
    component.ideationModel.set({ id: 'ideation-1', question: 'Valid question' });

    component.onPublish();

    expect(component.isLoading()).toBe(false);
    expect(mockNotificationService.showRaw).toHaveBeenCalledWith('error', 'Validation failed');
    expect(navSpy).not.toHaveBeenCalled();
  });

  it('saveAsDraft waits for ideation update and normalizes demographicsConfig and template', () => {
    const ideationSubject = new Subject<typeof mockIdeation>();
    mockIdeationService.update.mockReturnValue(ideationSubject.asObservable());

    component.topicModel.set({ ...mockTopic });
    component.ideationModel.set({
      id: 'ideation-1',
      question: 'Draft Q',
      allowAnonymous: false,
      demographicsConfig: { age: { required: true } },
      template: null
    });
    component.hasChanges.set(true);

    component.saveAsDraft();

    expect(mockTopicService.patch).toHaveBeenCalled();
    expect(mockIdeationService.update).toHaveBeenCalledWith(expect.objectContaining({
      template: '',
      demographicsConfig: {}
    }));
    expect(component.hasChanges()).toBe(true);

    ideationSubject.next(mockIdeation);
    ideationSubject.complete();

    expect(component.hasChanges()).toBe(false);
    expect(component.isLoading()).toBe(false);
  });

  it('loadExistingTopic trims ideation question', () => {
    mockTopicService.loadTopic.mockReturnValue(of({ ...mockTopic, ideationId: 'ideation-1' }));
    (mockTopicService as unknown as { get: ReturnType<typeof vi.fn> }).get = vi.fn().mockReturnValue(
      of({ ...mockTopic, ideationId: 'ideation-1' })
    );
    mockIdeationService.get.mockReturnValue(of({ ...mockIdeation, question: '  Trimmed Question  ' }));

    (component as unknown as { loadExistingTopic: (id: string) => void }).loadExistingTopic('topic-1');

    expect(component.ideationModel().question).toBe('Trimmed Question');
  });

  it('removeChanges deletes topic only if isEagerlyCreated is true', () => {
    component.topicModel.set({ id: 'topic-eager' } as unknown as Topic);
    component.isEagerlyCreated.set(true);
    component.removeChanges();
    expect(mockTopicService.delete).toHaveBeenCalledWith({ id: 'topic-eager' });

    vi.clearAllMocks();
    component.isEagerlyCreated.set(false);
    component.removeChanges();
    expect(mockTopicService.delete).not.toHaveBeenCalled();
  });

  it('canNavigateTo("preview") requires non-whitespace question', () => {
    component.topicModel.set({ id: 'topic-1', title: 'Test title', visibility: 'private' } as Topic);
    component.ideationModel.set({ id: 'ideation-1', question: '   ' });
    expect(component.canNavigateTo('preview')).toBe(false);

    component.ideationModel.set({ id: 'ideation-1', question: 'What should we do?' });
    expect(component.canNavigateTo('preview')).toBe(true);
  });

  it('onStepChange("preview") reloads description, attachments, and groups', () => {
    component.topicModel.set({ id: 'topic-1', title: 'Test title', visibility: 'private' } as Topic);
    component.ideationModel.set({ id: 'ideation-1', question: 'Question?' });
    TestBed.flushEffects();
    vi.clearAllMocks();
    mockTopicService.readDescription.mockReturnValue(of({ description: 'Updated description' }));
    mockTopicAttachmentService.getItems.mockReturnValue(of({ rows: [], countTotal: 0 }));
    mockTopicMemberGroupService.loadItems.mockReturnValue(of([]));

    component.onStepChange('preview');
    TestBed.flushEffects();

    expect(mockTopicService.readDescription).toHaveBeenCalledWith('topic-1');
    expect(mockTopicAttachmentService.getItems).toHaveBeenCalledWith({ topicId: 'topic-1', page: 1, limit: 100, offset: 0 });
    expect(mockTopicMemberGroupService.loadItems).toHaveBeenCalledWith('topic-1');
    expect(component.topicModel().description).toBe('Updated description');
  });

  it('onImageFileUpdate stores file and saveToSettings uploads it and sets topic imageUrl', () => {
    const file = new File(['img'], 'cover.png', { type: 'image/png' });
    component.topicModel.set({ id: 'topic-1', title: 'Test title', visibility: 'private' } as Topic);
    component.onImageFileUpdate(file);

    expect(component.imageFile()).toBe(file);

    component.saveToSettings();

    expect(mockUploadService.upload).toHaveBeenCalledWith('/api/users/self/topics/topic-1/upload', file);
    expect(component.topicModel().imageUrl).toBe('https://example.com/image.png');
    expect(component.imageFile()).toBeNull();
  });
});

describe('IdeationCreateComponent (template preview sidebar & help)', () => {
  beforeEach(async () => {
    vi.clearAllMocks();
    mockTopicService.save.mockReturnValue(of(mockTopic));
    mockTopicService.patch.mockReturnValue(of(mockTopic));
    mockTopicService.loadTopic.mockReturnValue(of(mockTopic));
    mockTopicService.readDescription.mockReturnValue(of({ description: '' }));
    mockIdeationService.save.mockReturnValue(of(mockIdeation));
    mockIdeationService.update.mockReturnValue(of(mockIdeation));
    mockIdeationService.get.mockReturnValue(of(mockIdeation));
    mockTopicAttachmentService.getItems.mockReturnValue(of({ rows: [], countTotal: 0 }));
    mockTopicMemberGroupService.loadItems.mockReturnValue(of([]));
    mockTopicMemberUserService.loadItems.mockReturnValue(of([]));
    mockTopicInviteUserService.loadItems.mockReturnValue(of([]));

    await TestBed.configureTestingModule({
      imports: [IdeationCreateComponent],
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        provideTranslateService(),
        provideRouter([
          { path: ':lang/topics/:id', component: class { } },
          { path: ':lang/my/topics', component: class { } },
          { path: '**', component: class { } }
        ]),
        { provide: TopicService, useValue: mockTopicService },
        { provide: TopicIdeationService, useValue: mockIdeationService },
        { provide: UploadService, useValue: mockUploadService },
        { provide: NotificationService, useValue: mockNotificationService },
        { provide: TopicAttachmentService, useValue: mockTopicAttachmentService },
        { provide: TopicMemberGroupService, useValue: mockTopicMemberGroupService },
        { provide: TopicMemberUserService, useValue: mockTopicMemberUserService },
        { provide: TopicInviteUserService, useValue: mockTopicInviteUserService },
        { provide: GroupMemberTopicService, useValue: mockGroupMemberTopicService },
        { provide: DialogService, useValue: mockDialogService },
        { provide: ActivatedRoute, useValue: { snapshot: { params: {} } } }
      ]
    }).compileComponents();
  });

  it('renders app-topic-info-sidebar and ideation help items on preview step', () => {
    const fixture = TestBed.createComponent(IdeationCreateComponent);
    const comp = fixture.componentInstance;
    comp.topicModel.set({
      id: 'topic-1',
      title: 'Test title',
      visibility: 'private',
      status: 'draft',
      categories: []
    } as unknown as Topic);
    comp.ideationModel.set({ id: 'ideation-1', question: 'How to improve?' });
    comp.currentStep.set('preview');
    fixture.detectChanges();

    const el: HTMLElement = fixture.nativeElement;
    expect(el.querySelector('app-topic-info-sidebar')).not.toBeNull();
    expect(el.querySelector('cos-member-editors-panel')).toBeNull();
    expect(el.textContent).toContain('VIEWS.IDEATION_CREATE.HELP_ITEM_START_GATHERING_IDEAS');
    expect(el.textContent).not.toContain('VIEWS.TOPIC_CREATE.HELP_ITEM_ENGAGE_IN_DISCUSSION');
  });

  it('invokes onPublish when shell emits footerPublish in edit mode on preview step', () => {
    mockIdeationService.save.mockReturnValue(of({ ...mockIdeation, question: 'How to improve?' }));
    const fixture = TestBed.createComponent(IdeationCreateComponent);
    const comp = fixture.componentInstance;
    const publishSpy = vi.spyOn(comp, 'onPublish').mockImplementation(() => undefined);

    comp.topicModel.set({
      id: 'topic-1',
      title: 'Test title',
      visibility: 'private',
      status: 'ideation',
      categories: []
    } as unknown as Topic);
    comp.ideationModel.set({ id: 'ideation-1', question: 'How to improve?' });
    comp.currentStep.set('preview');
    fixture.detectChanges();

    const el: HTMLElement = fixture.nativeElement;
    const footerButtons = el.querySelectorAll<HTMLButtonElement>('.footer-right .btn_medium_submit');
    const publishBtn = footerButtons[footerButtons.length - 1];
    expect(publishBtn).toBeTruthy();
    publishBtn.click();

    expect(publishSpy).toHaveBeenCalled();
  });

  it('disables publish on preview step when ideation question is blank', () => {
    const fixture = TestBed.createComponent(IdeationCreateComponent);
    const comp = fixture.componentInstance;
    comp.topicModel.set({
      id: 'topic-1',
      title: 'Test title',
      visibility: 'private',
      status: 'draft',
      categories: []
    } as unknown as Topic);
    comp.ideationModel.set({ id: 'ideation-1', question: '   ' });
    comp.currentStep.set('preview');
    expect(comp.isFooterNextDisabled()).toBe(true);
    comp.onPublish();
    expect(mockIdeationService.update).not.toHaveBeenCalled();
  });
});
