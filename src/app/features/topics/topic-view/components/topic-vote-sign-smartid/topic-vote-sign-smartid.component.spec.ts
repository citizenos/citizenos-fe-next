import { vi, describe, it, expect, beforeEach, afterEach } from 'vitest';
import { TestBed } from '@angular/core/testing';
import { signal } from '@angular/core';
import { of, Subject } from 'rxjs';
import { provideMissingTranslationHandler, provideTranslateService, TranslateService } from '@ngx-translate/core';
import { TopicVoteSignSmartidComponent } from './topic-vote-sign-smartid.component';
import { DIALOG_DATA } from '../../../../../shared/dialog/dialog-tokens';
import { DialogRef } from '../../../../../shared/dialog/dialog-ref';
import { TopicVoteService } from '../../../../../core/services/topic-vote.service';
import { TopicService } from '../../../../../core/services/topic.service';
import { NotificationService } from '../../../../../core/services/notification.service';
import { CosMissingTranslationHandler } from '../../../../../core/translate/missing-translation.handler';

const mockData = { topic: { id: 't1', voteId: 'v1' }, options: [{ id: 'o1', value: 'Yes', selected: true }] };
const mockDialogRef = { close: vi.fn() };
const mockTopicVoteService = { cast: vi.fn(), status: vi.fn(), loadVote$: of(null) };
const mockTopicService = { reloadTopic: vi.fn() };
const mockNotification = { success: vi.fn(), error: vi.fn(), showRaw: vi.fn(), dismiss: vi.fn(), notifications: signal([]) };
const mockTranslate = { instant: vi.fn((key: string) => key) };

describe('TopicVoteSignSmartidComponent', () => {
  let component: TopicVoteSignSmartidComponent;

  beforeEach(() => {
    vi.clearAllMocks();
    TestBed.configureTestingModule({
      providers: [
        { provide: DIALOG_DATA, useValue: mockData },
        { provide: DialogRef, useValue: mockDialogRef },
        { provide: TopicVoteService, useValue: mockTopicVoteService },
        { provide: TopicService, useValue: mockTopicService },
        { provide: NotificationService, useValue: mockNotification },
        { provide: TranslateService, useValue: mockTranslate }
      ]
    });
    component = TestBed.runInInjectionContext(() => new TopicVoteSignSmartidComponent());
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('doSignWithSmartId should not call cast when form is invalid', () => {
    component.doSignWithSmartId();
    expect(mockTopicVoteService.cast).not.toHaveBeenCalled();
  });

  it('doSignWithSmartId should set isLoading and call cast when form is valid', () => {
    mockTopicVoteService.cast.mockReturnValue(of({ challengeID: 5678, token: 'tok' }));
    mockTopicVoteService.status.mockReturnValue(of({ status: { code: 20002 }, data: {} }));
    component.signForm.setValue({ countryCode: 'EE', pid: '12345678901' });
    component.doSignWithSmartId();
    expect(component.isLoading()).toBe(true);
    expect(mockTopicVoteService.cast).toHaveBeenCalledWith(expect.objectContaining({
      topicId: 't1',
      voteId: 'v1',
      pid: '12345678901',
      countryCode: 'EE'
    }));
  });

  it('should set challengeID when response contains it', () => {
    mockTopicVoteService.cast.mockReturnValue(of({ challengeID: 4242, token: 'tok' }));
    mockTopicVoteService.status.mockReturnValue(of({ status: { code: 20002 }, data: {} }));
    component.signForm.setValue({ countryCode: 'EE', pid: '12345678901' });
    component.doSignWithSmartId();
    expect(component.challengeID()).toBe(4242);
  });

  it('doSignWithSmartId polling should wait on status 20001 and close dialog on 20000', () => {
    vi.useFakeTimers();
    mockTopicVoteService.cast.mockReturnValue(of({ challengeID: '4242', token: 'tok' }));
    mockTopicVoteService.status
      .mockReturnValueOnce(of({ status: { code: 20001 }, data: {} }))
      .mockReturnValueOnce(of({ status: { code: 20000 }, data: {} }));

    component.signForm.setValue({ countryCode: 'EE', pid: '12345678901' });
    component.doSignWithSmartId();

    vi.advanceTimersByTime(500);
    expect(mockTopicVoteService.status).toHaveBeenCalledTimes(1);
    expect(mockDialogRef.close).not.toHaveBeenCalled();
    expect(component.isLoading()).toBe(true);

    vi.advanceTimersByTime(1000);
    expect(mockTopicVoteService.status).toHaveBeenCalledTimes(2);
    expect(mockDialogRef.close).toHaveBeenCalledWith(true);
    expect(mockTopicService.reloadTopic).toHaveBeenCalled();
    expect(mockNotification.success).toHaveBeenCalledWith('VIEWS.TOPICS_TOPICID.MSG_VOTE_REGISTERED');
  });

  it('pollSmartIdStatus should not overlap or abort pending status requests (exhaustMap)', () => {
    vi.useFakeTimers();
    const pendingStatus$ = new Subject<{ status: { code: number }; data: Record<string, unknown> }>();
    mockTopicVoteService.cast.mockReturnValue(of({ challengeID: '4242', token: 'tok' }));
    mockTopicVoteService.status.mockReturnValue(pendingStatus$.asObservable());

    component.signForm.setValue({ countryCode: 'EE', pid: '12345678901' });
    component.doSignWithSmartId();

    vi.advanceTimersByTime(500);
    expect(mockTopicVoteService.status).toHaveBeenCalledTimes(1);

    vi.advanceTimersByTime(3000);
    expect(mockTopicVoteService.status).toHaveBeenCalledTimes(1);

    pendingStatus$.next({ status: { code: 20000 }, data: {} });
    pendingStatus$.complete();
    expect(mockDialogRef.close).toHaveBeenCalledWith(true);
  });

  it('doSignWithSmartId should ignore duplicate submit while request is loading', () => {
    const pendingCast$ = new Subject<{ challengeID?: string; token?: string }>();
    mockTopicVoteService.cast.mockReturnValue(pendingCast$.asObservable());
    component.signForm.setValue({ countryCode: 'EE', pid: '12345678901' });

    component.doSignWithSmartId();
    component.doSignWithSmartId();

    expect(mockTopicVoteService.cast).toHaveBeenCalledTimes(1);
  });

  it('getOptionValueText should return option value if key not translated', () => {
    mockTranslate.instant.mockReturnValue('VIEWS.TOPICS_TOPICID.VOTE_LBL_OPTION_YES');
    expect(component.getOptionValueText('Yes')).toBe('Yes');
  });
});

describe('TopicVoteSignSmartidComponent (template)', () => {
  const enTranslations = {
    MODALS: {
      TOPIC_VOTE_SIGN_TXT_VOTING_FOR: "You're voting: {{optionSelected.value}}",
      TOPIC_VOTE_SIGN_SMARTID_HEADING: 'Sign with Smart-ID',
      TOPIC_VOTE_SIGN_SMARTID_PLACEHOLDER_COUNTRY_CODE: 'Country code',
      TOPIC_VOTE_SIGN_SMARTID_PLACEHOLDER_PID: 'PID',
      TOPIC_VOTE_SIGN_SMARTID_ERROR_COUNTRY_CODE: 'Invalid country code',
      TOPIC_VOTE_SIGN_SMARTID_ERROR_PID: 'Invalid PID',
      TOPIC_VOTE_SIGN_SMARTID_BTN_SIGN: 'Sign with Smart-ID'
    },
    COMPONENTS: {
      TOPIC_VOTE_CREATE: {
        LBL_OPTION_YES: 'Yes'
      }
    },
    VIEWS: {
      TOPICS_TOPICID: {
        VOTE_LBL_OPTION_YES: 'Yes'
      }
    }
  };

  const etTranslations = {
    MODALS: {
      ...enTranslations.MODALS,
      TOPIC_VOTE_SIGN_TXT_VOTING_FOR: 'Sinu hääl: {{optionSelected.value}}'
    },
    COMPONENTS: {
      TOPIC_VOTE_CREATE: {
        LBL_OPTION_YES: 'Jah'
      }
    },
    VIEWS: {
      TOPICS_TOPICID: {
        VOTE_LBL_OPTION_YES: 'Jah'
      }
    }
  };

  async function setupTemplateTest(options: { id: string; value: string; selected?: boolean }[], lang = 'en') {
    vi.clearAllMocks();
    await TestBed.configureTestingModule({
      imports: [
        TopicVoteSignSmartidComponent
      ],
      providers: [
        provideTranslateService({
          missingTranslationHandler: provideMissingTranslationHandler(CosMissingTranslationHandler)
        }),
        { provide: DIALOG_DATA, useValue: { topic: { id: 't1', voteId: 'v1' }, options } },
        { provide: DialogRef, useValue: mockDialogRef },
        { provide: TopicVoteService, useValue: mockTopicVoteService },
        { provide: TopicService, useValue: mockTopicService },
        { provide: NotificationService, useValue: mockNotification }
      ]
    }).compileComponents();

    const translate = TestBed.inject(TranslateService);
    translate.setTranslation('en', enTranslations);
    translate.setTranslation('et', etTranslations);
    translate.use(lang);

    const fixture = TestBed.createComponent(TopicVoteSignSmartidComponent);
    fixture.detectChanges();
    return fixture;
  }

  it('should render translated voting-for text in English without raw interpolation', async () => {
    const fixture = await setupTemplateTest([{ id: 'o1', value: 'Yes', selected: true }], 'en');
    const text = fixture.nativeElement.querySelector('.vote_options')?.textContent || '';
    expect(text).toContain("You're voting: Yes");
    expect(text).not.toContain('{{optionSelected.value}}');
  });

  it('should render translated voting-for text in Estonian (Jah)', async () => {
    const fixture = await setupTemplateTest([{ id: 'o1', value: 'Yes', selected: true }], 'et');
    const text = fixture.nativeElement.querySelector('.vote_options')?.textContent || '';
    expect(text).toContain('Sinu hääl: Jah');
    expect(text).not.toContain('{{optionSelected.value}}');
  });

  it('should fall back to raw option value for custom options', async () => {
    const fixture = await setupTemplateTest([{ id: 'o1', value: 'Custom Choice', selected: true }], 'en');
    const text = fixture.nativeElement.querySelector('.vote_options')?.textContent || '';
    expect(text).toContain("You're voting: Custom Choice");
    expect(fixture.nativeElement.querySelector('.vote_option .checkbox span')?.textContent).toBe('Custom Choice');
  });

  it('should render Smart-ID SVG logo', async () => {
    const fixture = await setupTemplateTest([{ id: 'o1', value: 'Yes', selected: true }], 'en');
    const logoSvg = fixture.nativeElement.querySelector('form svg[width="82"][height="20"]');
    expect(logoSvg).toBeTruthy();
    expect(logoSvg.innerHTML).toContain('#00AFAA');
  });
});
