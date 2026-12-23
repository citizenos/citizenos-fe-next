import { vi, describe, it, expect, beforeEach } from 'vitest';
import { provideTranslateService } from '@ngx-translate/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter, ActivatedRoute, Router } from '@angular/router';
import { Component } from '@angular/core';
import { of } from 'rxjs';

@Component({ template: '', standalone: true })
class EmptyComponent {}

import { TopicService } from '../../../core/services/topic.service';
import { UploadService } from '../../../core/services/upload.service';
import { NotificationService } from '../../../core/services/notification.service';
import { TopicMemberUserService } from '../../../core/services/topic-member-user.service';
import { TopicInviteUserService } from '../../../core/services/topic-invite-user.service';
import { TopicDiscussionService } from '../../../core/services/topic-discussion.service';
import { TopicIdeationService } from '../../../core/services/topic-ideation.service';
import { TopicVoteService } from '../../../core/services/topic-vote.service';
import { DialogService } from '../../../shared/dialog';
import { TopicSettingsDisabledDialogComponent } from '../topic-view/components/topic-settings-disabled-dialog/topic-settings-disabled-dialog.component';
import { TopicSettingsLockedComponent } from '../topic-view/components/topic-settings-locked/topic-settings-locked.component';
import { TopicEditDisabledDialogComponent } from '../topic-view/components/topic-edit-disabled-dialog/topic-edit-disabled-dialog.component';
import { TopicEditComponent } from './topic-edit.component';
import { Topic } from '../../../core/interfaces/topic';

const mockTopic = { id: 'topic-1', title: 'Existing Topic', visibility: 'public', status: 'inProgress', categories: [], discussionId: 'disc-1' };
const mockTopicService = {
  get: vi.fn(),
  patch: vi.fn(),
  readDescription: vi.fn(),
  canEditDescription: vi.fn().mockReturnValue(true),
  canDelete: vi.fn().mockReturnValue(true),
  STATUSES: { draft: 'draft', inProgress: 'inProgress', ideation: 'ideation', voting: 'voting', followUp: 'followUp', closed: 'closed' }
};
const mockDialogRef = { afterClosed: () => of(undefined) };
const mockDialogService = { open: vi.fn().mockReturnValue(mockDialogRef) };
const mockUploadService = { upload: vi.fn() };
const mockNotificationService = { showRaw: vi.fn(), success: vi.fn(), error: vi.fn() };
const mockMemberUserService = { loadItems: vi.fn() };
const mockInviteUserService = { loadItems: vi.fn() };
const mockDiscussionService = { get: vi.fn(), create: vi.fn(), update: vi.fn() };
const mockIdeationService = { get: vi.fn(), save: vi.fn(), update: vi.fn() };
const mockVoteService = { get: vi.fn(), save: vi.fn(), update: vi.fn() };

describe('TopicEditComponent', () => {
  let component: TopicEditComponent;

  beforeEach(() => {
    vi.clearAllMocks();
    mockTopicService.get.mockReturnValue(of(mockTopic));
    mockTopicService.canEditDescription.mockReturnValue(true);
    mockTopicService.canDelete.mockReturnValue(true);
    mockDialogService.open.mockReturnValue(mockDialogRef);
    mockTopicService.patch.mockReturnValue(of(mockTopic));
    mockTopicService.readDescription.mockReturnValue(of({ description: '' }));
    mockUploadService.upload.mockReturnValue(of(null));
    mockMemberUserService.loadItems.mockReturnValue(of([]));
    mockInviteUserService.loadItems.mockReturnValue(of([]));
    mockDiscussionService.get.mockReturnValue(of({ id: 'disc-1', question: 'Q', deadline: null }));
    
    TestBed.configureTestingModule({
      imports: [],
      providers: [
        provideTranslateService(),
        provideRouter([
          { path: 'topics/edit/:topicId', component: EmptyComponent },
          { path: 'topics/create/:topicId', component: EmptyComponent },
          { path: 'topics/:topicId', component: EmptyComponent }
        ]),
        {
          provide: ActivatedRoute,
          useValue: {
            snapshot: { paramMap: { get: () => 'topic-1' } }
          }
        },
        { provide: TopicService, useValue: mockTopicService },
        { provide: UploadService, useValue: mockUploadService },
        { provide: NotificationService, useValue: mockNotificationService },
        { provide: TopicMemberUserService, useValue: mockMemberUserService },
        { provide: TopicInviteUserService, useValue: mockInviteUserService },
        { provide: TopicDiscussionService, useValue: mockDiscussionService },
        { provide: TopicIdeationService, useValue: mockIdeationService },
        { provide: TopicVoteService, useValue: mockVoteService },
        { provide: DialogService, useValue: mockDialogService }
      ]
    });

    component = TestBed.runInInjectionContext(() => new TopicEditComponent());
  });

  it('should create and load topic', () => {
    component.ngOnInit();
    expect(mockTopicService.get).toHaveBeenCalledWith('topic-1');
    expect(component.topic().id).toBe('topic-1');
  });

  it('should redirect to create if topic is draft', () => {
    const draftTopic = { ...mockTopic, status: 'draft' };
    mockTopicService.get.mockReturnValue(of(draftTopic));
    const router = TestBed.inject(Router);
    const navigateSpy = vi.spyOn(router, 'navigate');
    
    component.ngOnInit();
    expect(navigateSpy).toHaveBeenCalledWith(['/', 'en', 'topics', 'create', 'topic-1'], expect.any(Object));
  });

  it('should save topic on publish', () => {
    component.topic.set(mockTopic);
    component.publishTopic();
    expect(mockTopicService.patch).toHaveBeenCalled();
  });

  it('should load ideation data if topic has ideationId', () => {
    const ideationTopic = { ...mockTopic, status: 'ideation', ideationId: 'ideation-1' };
    mockTopicService.get.mockReturnValue(of(ideationTopic));
    mockIdeationService.get.mockReturnValue(of({ id: 'ideation-1', question: 'IQ' }));
    
    component.ngOnInit();
    expect(mockIdeationService.get).toHaveBeenCalled();
    expect(component.steps().some(s => s.key === 'ideation')).toBe(true);
  });

  it('should load vote data if topic has voteId', () => {
    const voteTopic = { ...mockTopic, status: 'voting', voteId: 'vote-1' };
    mockTopicService.get.mockReturnValue(of(voteTopic));
    mockVoteService.get.mockReturnValue(of({ id: 'vote-1', description: 'VQ' }));

    component.ngOnInit();
    expect(mockVoteService.get).toHaveBeenCalled();
    expect(component.steps().some(s => s.key === 'voting')).toBe(true);
  });

  it('should open TopicSettingsLockedComponent when navigating to discussion if canEditDescription is false', () => {
    mockTopicService.canEditDescription.mockReturnValue(false);
    component.topic.set(mockTopic as unknown as Topic);
    component.onStepChange('discussion');
    expect(mockDialogService.open).toHaveBeenCalledWith(TopicSettingsLockedComponent);
  });

  it('should open TopicEditDisabledDialogComponent when navigating to info if canEditDescription is false', () => {
    mockTopicService.canEditDescription.mockReturnValue(false);
    component.topic.set(mockTopic as unknown as Topic);
    component.onStepChange('info');
    expect(mockDialogService.open).toHaveBeenCalledWith(TopicEditDisabledDialogComponent);
  });

  it('should open TopicSettingsDisabledDialogComponent when navigating to settings if canDelete is false', () => {
    mockTopicService.canDelete.mockReturnValue(false);
    component.topic.set(mockTopic as unknown as Topic);
    component.onStepChange('settings');
    expect(mockDialogService.open).toHaveBeenCalledWith(TopicSettingsDisabledDialogComponent);
  });

  it('should not have unsaved changes initially, but set them when updated', () => {
    component.ngOnInit();
    expect(component.hasUnsavedChanges()).toBe(false);

    component.onTopicUpdate({ title: 'New Title' });
    expect(component.hasUnsavedChanges()).toBe(true);

    component.saveAsDraft();
    expect(component.hasUnsavedChanges()).toBe(false);
  });

  it('cancelEdit should navigate back to topic view', () => {
    const router = TestBed.inject(Router);
    const navigateSpy = vi.spyOn(router, 'navigate');

    component.topic.set({ id: 'topic-123' } as unknown as Topic);
    component.cancelEdit();
    expect(navigateSpy).toHaveBeenCalledWith(['/', 'en', 'topics', 'topic-123']);
  });

  it('should navigate to fragment step on init if fragment is present', () => {
    const route = TestBed.inject(ActivatedRoute);
    Object.assign(route.snapshot, { fragment: 'discussion' });
    component.ngOnInit();
    expect(component.currentStep()).toBe('discussion');
  });

  it('should map legacy ideation_system fragment to ideation step', () => {
    const route = TestBed.inject(ActivatedRoute);
    Object.assign(route.snapshot, { fragment: 'ideation_system' });
    component.ngOnInit();
    expect(component.currentStep()).toBe('ideation');
  });

  it('should fall back to parent topicId if route snapshot does not have topicId', () => {
    const route = TestBed.inject(ActivatedRoute);
    Object.defineProperty(route.snapshot, 'paramMap', {
      value: { get: () => null },
      configurable: true
    });
    Object.defineProperty(route, 'parent', {
      value: { snapshot: { paramMap: { get: (k: string) => k === 'topicId' ? 'topic-parent-1' : null } } },
      configurable: true
    });
    component.ngOnInit();
    expect(mockTopicService.get).toHaveBeenCalledWith('topic-parent-1');
  });

  it('saveIdeation normalizes demographicsConfig and template before updating', () => {
    component.topic.set({ ...mockTopic, id: 'topic-1', ideationId: 'ideation-1' } as unknown as Topic);
    component.ideation.set({
      id: 'ideation-1',
      allowAnonymous: true,
      demographicsConfig: { age: { required: true }, gender: { required: false }, education: { required: true } },
      template: null
    });
    mockIdeationService.update.mockReturnValue(of({}));

    component.saveIdeation();

    expect(mockIdeationService.update).toHaveBeenCalledWith(expect.objectContaining({
      topicId: 'topic-1',
      template: '',
      demographicsConfig: { age: { required: true } }
    }));
  });

  it('publishTopic sends normalized demographicsConfig when updating ideation', () => {
    const ideationTopic = { ...mockTopic, id: 'topic-1', status: 'ideation', ideationId: 'ideation-1', discussionId: undefined };
    mockTopicService.patch.mockReturnValue(of(ideationTopic));
    mockIdeationService.update.mockReturnValue(of({}));

    component.topic.set(ideationTopic as unknown as Topic);
    component.ideation.set({
      id: 'ideation-1',
      allowAnonymous: false,
      demographicsConfig: { age: { required: true } },
      template: null
    });

    component.publishTopic();

    expect(mockIdeationService.update).toHaveBeenCalledWith(expect.objectContaining({
      topicId: 'topic-1',
      template: '',
      demographicsConfig: {}
    }));
  });

  it('excludes discussion step for followUp topics and never overwrites status', () => {
    const followUpTopic = { ...mockTopic, id: 'topic-fu', status: 'followUp', discussionId: 'disc-1' };
    mockTopicService.get.mockReturnValue(of(followUpTopic));
    mockTopicService.canEditDescription.mockReturnValue(false);
    mockTopicService.canDelete.mockReturnValue(true);

    component.ngOnInit();

    expect(component.steps().some(s => s.key === 'discussion')).toBe(false);
    expect(component.currentStep()).toBe('settings');
  });

  it('transitionToPreview loads latest description via readDescription', () => {
    mockTopicService.readDescription.mockReturnValue(of({ description: '<p>Updated</p>' }));
    component.topic.set({ ...mockTopic, id: 'topic-1' } as unknown as Topic);
    component.discussion.set({ question: '', deadline: null });

    component.transitionToPreview();

    expect(mockTopicService.readDescription).toHaveBeenCalledWith('topic-1');
    expect(component.currentStep()).toBe('preview');
  });

  it('removeChanges only reverts when description was opened and revision is a non-negative integer (#111)', () => {
    const revertSpy = vi.fn().mockReturnValue(of({}));
    (mockTopicService as Record<string, unknown>)['revert'] = revertSpy;

    component.topic.set({ ...mockTopic, id: 'topic-1', revision: 2 } as unknown as Topic);
    component.removeChanges().subscribe();
    expect(revertSpy).not.toHaveBeenCalled();

    component.onDescriptionOpened();
    component.removeChanges().subscribe();
    expect(revertSpy).toHaveBeenCalledWith('topic-1', 2);

    revertSpy.mockClear();
    component.topic.set({ ...mockTopic, id: 'topic-1', revision: [] } as unknown as Topic);
    component.removeChanges().subscribe();
    expect(revertSpy).not.toHaveBeenCalled();
  });

  it('onPadRefreshed updates padUrl without marking hasChanges dirty (#316)', () => {
    component.topic.set({ ...mockTopic, id: 'topic-1', padUrl: 'https://old' } as unknown as Topic);
    component.hasChanges.set(false);
    component.onPadRefreshed('https://new');
    expect(component.topic().padUrl).toBe('https://new');
    expect(component.hasChanges()).toBe(false);
  });
});
