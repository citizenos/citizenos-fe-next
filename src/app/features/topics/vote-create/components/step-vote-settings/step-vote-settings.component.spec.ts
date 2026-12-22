import { vi, describe, it, expect, beforeEach } from 'vitest';
import { TestBed } from '@angular/core/testing';
import { of } from 'rxjs';
import { StepVoteSettingsComponent } from './step-vote-settings.component';
import { TopicIdeationService } from '../../../../../core/services/topic-ideation.service';
import { TopicService } from '../../../../../core/services/topic.service';
import { Vote } from '../../../../../core/interfaces/vote';

describe('StepVoteSettingsComponent (business logic)', () => {
  let component: StepVoteSettingsComponent;

  const defaultVote: Partial<Vote> = {
    question: '',
    type: 'regular',
    options: [{ value: 'Yes' }, { value: 'No' }],
    authType: 'soft',
    delegationIsAllowed: false
  };

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        { provide: TopicIdeationService, useValue: { getIdeas: vi.fn(), getFolders: vi.fn() } },
        { provide: TopicService, useValue: { canEditDescription: vi.fn().mockReturnValue(true) } }
      ]
    });
    component = TestBed.runInInjectionContext(() => new StepVoteSettingsComponent());
    // Mock the required input signal
    vi.spyOn(component, 'vote').mockReturnValue(defaultVote as unknown as Vote);
    vi.spyOn(component, 'topic').mockReturnValue({} as unknown as import('../../../../../core/interfaces/topic').Topic);
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('should emit voteUpdate when onUpdate is called', () => {
    const spy = vi.spyOn(component.voteUpdate, 'emit');
    component.onUpdate({ question: 'New?' });
    expect(spy).toHaveBeenCalledWith(expect.objectContaining({ question: 'New?' }));
  });

  it('should switch to multiple type and reset options', () => {
    const spy = vi.spyOn(component.voteUpdate, 'emit');
    component.setType('multiple');
    expect(spy).toHaveBeenCalledWith(expect.objectContaining({
      type: 'multiple',
      options: [{ value: '' }, { value: '' }]
    }));
  });

  it('isValid should return true with question and >=2 options', () => {
    vi.spyOn(component, 'vote').mockReturnValue({
      question: 'Q?',
      options: [{ value: 'Y' }, { value: 'N' }]
    } as unknown as Vote);
    expect(component.isValid()).toBe(true);
  });

  it('should lock non-deadline settings when topicService.canEditDescription is false', () => {
    vi.spyOn(component, 'topic').mockReturnValue({ id: 't1', status: 'voting' } as unknown as import('../../../../../core/interfaces/topic').Topic);
    vi.spyOn(component.topicService, 'canEditDescription').mockReturnValue(false);
    const spy = vi.spyOn(component.voteUpdate, 'emit');

    component.onQuestionChange('Blocked');
    component.setType('multiple');
    component.toggleOption('Neutral');
    component.togglePredefined('Yes');
    component.addOption();
    component.updateOption(0, 'X');
    component.removeOption(0);
    component.adjustCount('min', 1);
    component.setAuthType('hard');
    component.toggleDelegation();
    expect(spy).not.toHaveBeenCalled();

    const dl = new Date('2026-12-01T12:00:00Z');
    component.onDeadlineChange(dl);
    expect(spy).toHaveBeenCalledWith(expect.objectContaining({ endsAt: dl.toISOString() }));
  });

  it('keeps custom option editable when typing Neutral and rejects options over 200 chars', () => {
    const customVote: Partial<Vote> = {
      question: 'Pick one?',
      type: 'multiple',
      options: [{ value: '' }, { value: 'Option B' }],
    };
    vi.spyOn(component, 'vote').mockReturnValue(customVote as unknown as Vote);
    const spy = vi.spyOn(component.voteUpdate, 'emit');

    component.updateOption(0, 'Neutral');
    const emittedOpts = (spy.mock.calls[0][0] as Partial<Vote>).options as { value: string }[];
    vi.spyOn(component, 'vote').mockReturnValue({ ...customVote, options: emittedOpts } as unknown as Vote);

    expect(component.isCustomOption(emittedOpts[0], 0)).toBe(true);
    expect(component.isPredefinedSelected('Neutral')).toBe(false);

    vi.spyOn(component, 'vote').mockReturnValue({
      question: 'Pick one?',
      type: 'multiple',
      options: [{ value: 'x'.repeat(201) }, { value: 'Option B' }],
    } as unknown as Vote);
    expect(component.isValid()).toBe(false);
  });

  it('filters out draft and deleted ideas when loading ideation options for voting', () => {
    const ideationService = TestBed.inject(TopicIdeationService);
    vi.mocked(ideationService.getIdeas).mockReturnValue(of({
      count: 3,
      rows: [
        { id: 'i1', statement: 'Published', status: 'published', deletedAt: null },
        { id: 'i2', statement: 'Draft', status: 'draft', deletedAt: null },
        { id: 'i3', statement: 'Deleted', status: 'published', deletedAt: '2025-01-01T00:00:00Z' },
      ]
    }) as unknown as ReturnType<TopicIdeationService['getIdeas']>);
    vi.mocked(ideationService.getFolders).mockReturnValue(of({
      count: 1,
      rows: [
        {
          id: 'f1',
          name: 'Folder',
          ideas: {
            count: 2,
            rows: [
              { id: 'fi1', statement: 'Folder pub', status: 'published', deletedAt: null },
              { id: 'fi2', statement: 'Folder draft', status: 'draft', deletedAt: null },
            ]
          }
        }
      ]
    }) as unknown as ReturnType<TopicIdeationService['getFolders']>);

    vi.spyOn(component, 'topic').mockReturnValue({ id: 't1', ideationId: 'id1' } as unknown as import('../../../../../core/interfaces/topic').Topic);
    component.ngOnInit();

    expect(ideationService.getIdeas).toHaveBeenCalledWith({ topicId: 't1', ideationId: 'id1', status: 'published', limit: 100 });
    expect(component.ideationIdeas().map(i => i.id)).toEqual(['i1']);
    expect(component.ideationFolders()[0].ideas?.rows?.map(i => i.id)).toEqual(['fi1']);
    expect(component.ideationFolders()[0].ideas?.count).toBe(1);
  });
});
