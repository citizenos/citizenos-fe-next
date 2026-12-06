import { vi, describe, it, expect, beforeEach } from 'vitest';
import { provideTranslateService } from '@ngx-translate/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter, ActivatedRoute } from '@angular/router';
import { IdeationCreateComponent } from './ideation-create.component';
import { TopicService } from '../../../core/services/topic.service';
import { Topic } from '../../../core/interfaces/topic';
import { TopicIdeationService } from '../../../core/services/topic-ideation.service';
import { UploadService } from '../../../core/services/upload.service';
import { NotificationService } from '../../../core/services/notification.service';
import { of, Subject } from 'rxjs';

const mockTopic = { id: 'topic-1', title: 'Test', visibility: 'private', status: 'draft', categories: [] };
const mockIdeation = { id: 'ideation-1', question: '', allowAnonymous: false, disableReplies: false };
const mockTopicService = { save: vi.fn(), patch: vi.fn(), loadTopic: vi.fn(), readDescription: vi.fn(), delete: vi.fn().mockReturnValue(of({})), LEVELS: { admin: 'admin', edit: 'edit', read: 'read' } };
const mockIdeationService = { save: vi.fn(), update: vi.fn(), get: vi.fn() };
const mockUploadService = { upload: vi.fn() };
const mockNotificationService = { success: vi.fn(), showRaw: vi.fn() };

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

    TestBed.configureTestingModule({
      imports: [],
      providers: [
        provideTranslateService(),
        provideRouter([{ path: 'topics/:id', component: class { } }]),
        { provide: TopicService, useValue: mockTopicService },
        { provide: TopicIdeationService, useValue: mockIdeationService },
        { provide: UploadService, useValue: mockUploadService },
        { provide: NotificationService, useValue: mockNotificationService },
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

  it('onPublish updates ideation FIRST while draft, then patches topic with ideation status', () => {
    const callOrder: string[] = [];
    mockIdeationService.update.mockImplementation(() => {
      callOrder.push('ideation.update');
      return of(mockIdeation);
    });
    mockTopicService.patch.mockImplementation(() => {
      callOrder.push('topic.patch');
      return of({ ...mockTopic, status: 'ideation' });
    });

    component.topicModel.set({ ...mockTopic });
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
    expect(mockTopicService.patch).toHaveBeenCalledWith(expect.objectContaining({ status: 'ideation' }));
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
});
