import { vi, describe, it, expect, beforeEach } from 'vitest';
import { TestBed } from '@angular/core/testing';
import { provideRouter, ActivatedRoute } from '@angular/router';
import { VoteCreateComponent } from './vote-create.component';
import { TopicService } from '../../../core/services/topic.service';
import { Topic } from '../../../core/interfaces/topic';
import { TopicVoteService } from '../../../core/services/topic-vote.service';
import { NotificationService } from '../../../core/services/notification.service';
import { of } from 'rxjs';
import { Vote } from '../../../core/interfaces/vote';
const mockTopic = { id: 'topic-1', title: 'Test', visibility: 'private', status: 'draft', categories: [] };
const mockVote: Partial<Vote> = { id: 'vote-1', question: '', type: 'regular', authType: 'soft', options: [], delegationIsAllowed: false, autoClose: [], endsAt: null };
const mockTopicService = {
  save: vi.fn(),
  patch: vi.fn(),
  loadTopic: vi.fn(),
  readDescription: vi.fn(),
  delete: vi.fn().mockReturnValue(of({}))
};
const mockVoteService = { save: vi.fn(), update: vi.fn(), get: vi.fn() };
const mockNotificationService = { success: vi.fn(), showRaw: vi.fn() };
import { signal } from '@angular/core';
import { TranslateService } from '@ngx-translate/core';
import { DialogService } from '../../../shared/dialog';
const mockTranslateService = { currentLang: signal('en') };
const mockDialogService = { open: vi.fn().mockReturnValue({ afterClosed: () => of(true) }) };

describe('VoteCreateComponent (business logic)', () => {
  let component: VoteCreateComponent;

  beforeEach(() => {
    vi.clearAllMocks();
    mockTopicService.save.mockReturnValue(of(mockTopic));
    mockTopicService.patch.mockReturnValue(of(mockTopic));
    mockTopicService.loadTopic.mockReturnValue(of(mockTopic));
    mockTopicService.readDescription.mockReturnValue(of({ description: '<p>EP content</p>' }));
    mockVoteService.save.mockReturnValue(of({ ...mockVote, description: '' }));
    mockVoteService.update.mockReturnValue(of(mockVote));
    mockVoteService.get.mockReturnValue(of({ ...mockVote, description: '' }));

    TestBed.configureTestingModule({
      providers: [
        provideRouter([{ path: 'topics/:id', component: class { } }]),
        { provide: TopicService, useValue: mockTopicService },
        { provide: TopicVoteService, useValue: mockVoteService },
        { provide: NotificationService, useValue: mockNotificationService },
        { provide: TranslateService, useValue: mockTranslateService },
        { provide: DialogService, useValue: mockDialogService },
        { provide: ActivatedRoute, useValue: { snapshot: { params: {} } } }
      ]
    });
    component = TestBed.runInInjectionContext(() => new VoteCreateComponent());
  });

  it('should start at info step', () => {
    expect(component.currentStep()).toBe('info');
  });

  it('saveToSettings should save topic if no id', () => {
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

  it('onVoteUpdate merges updates', () => {
    component.onVoteUpdate({ question: 'New question?' });
    expect(component.voteModel().question).toBe('New question?');
  });

  it('onPublish patches topic with voting status', () => {
    component.topicModel.set({ ...mockTopic });
    component.voteModel.set({ ...mockVote, question: 'Vote?', options: [{ value: 'Yes' }, { value: 'No' }] });
    component.onPublish();
    expect(mockTopicService.patch).toHaveBeenCalledWith(expect.objectContaining({ status: 'voting' }));
  });

  it('onPublish is blocked when vote question is empty or option exceeds 200 chars', () => {
    component.topicModel.set({ ...mockTopic });
    component.voteModel.set({ ...mockVote, question: '   ', options: [{ value: 'Yes' }, { value: 'No' }] });
    component.onPublish();
    expect(mockTopicService.patch).not.toHaveBeenCalled();

    component.voteModel.set({ ...mockVote, question: 'Vote?', options: [{ value: 'a'.repeat(201) }, { value: 'No' }] });
    component.onPublish();
    expect(mockTopicService.patch).not.toHaveBeenCalled();
  });

  it('saveAsDraft omits empty description when vote question is blank', () => {
    component.topicModel.set({ ...mockTopic });
    component.voteModel.set({ ...mockVote, id: 'vote-1', question: '   ', options: [{ value: '' }] });
    mockVoteService.update.mockReturnValue(of({ id: 'vote-1' }));
    component.saveAsDraft();
    expect(mockVoteService.update).toHaveBeenCalledTimes(1);
    const payload = mockVoteService.update.mock.calls[0][0];
    expect('description' in payload).toBe(false);
    expect(payload.options).toEqual([]);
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

  it('handleFooterContinue on voting step should sync description via onStepChange before showing preview', () => {
    component.topicModel.set({ ...mockTopic, id: 'topic-1', title: 'Vote topic', description: '' });
    component.voteModel.set({ id: 'v1', question: 'Q?', type: 'regular', options: [{ value: 'Yes' }, { value: 'No' }] });
    component.currentStep.set('voting');

    component.handleFooterContinue();

    expect(component.currentStep()).toBe('preview');
    expect(mockTopicService.readDescription).toHaveBeenCalledWith('topic-1');
    expect(component.topicModel().description).toBe('<p>EP content</p>');
  });
});
