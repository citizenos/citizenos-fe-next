import { vi, describe, it, expect, beforeEach, afterEach } from 'vitest';
import { TestBed } from '@angular/core/testing';
import { signal } from '@angular/core';
import { of, Subject } from 'rxjs';
import { provideMissingTranslationHandler, provideTranslateService, TranslateService } from '@ngx-translate/core';
import { TopicVoteSignEsteidComponent } from './topic-vote-sign-esteid.component';
import { DIALOG_DATA } from '../../../../../shared/dialog/dialog-tokens';
import { DialogRef } from '../../../../../shared/dialog/dialog-ref';
import { TopicVoteService } from '../../../../../core/services/topic-vote.service';
import { TopicService } from '../../../../../core/services/topic.service';
import { NotificationService } from '../../../../../core/services/notification.service';
import { CosMissingTranslationHandler } from '../../../../../core/translate/missing-translation.handler';

const mockWebEid = vi.hoisted(() => ({
  getSigningCertificate: vi.fn(),
  sign: vi.fn(),
}));
vi.mock('@web-eid/web-eid-library/web-eid', () => mockWebEid);

const mockData = { topic: { id: 't1', voteId: 'v1' }, options: [{ id: 'o1', value: 'Yes', selected: true }] };
const mockDialogRef = { close: vi.fn() };
const mockTopicVoteService = { cast: vi.fn(), sign: vi.fn(), status: vi.fn(), loadVote$: of(null) };
const mockTopicService = { reloadTopic: vi.fn() };
const mockNotification = { success: vi.fn(), error: vi.fn(), showRaw: vi.fn(), dismiss: vi.fn(), notifications: signal([]) };
const mockTranslate = { instant: vi.fn((key: string) => key), currentLang: vi.fn(() => 'en') };

describe('TopicVoteSignEsteidComponent', () => {
  let component: TopicVoteSignEsteidComponent;

  beforeEach(() => {
    vi.clearAllMocks();
    mockTranslate.currentLang.mockReturnValue('en');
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
    component = TestBed.runInInjectionContext(() => new TopicVoteSignEsteidComponent());
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('doSignWithMobile should not call cast when form is invalid', () => {
    component.doSignWithMobile();
    expect(mockTopicVoteService.cast).not.toHaveBeenCalled();
  });

  it('doSignWithMobile should start polling (isLoading=true) and call cast when form is valid', () => {
    mockTopicVoteService.cast.mockReturnValue(of({ challengeID: 1234, token: 'tok' }));
    component.mobiilIdForm.setValue({ pid: '12345678901', phoneNumber: '+37255555555' });
    component.doSignWithMobile();
    expect(component.isLoading()).toBe(true);
    expect(mockTopicVoteService.cast).toHaveBeenCalledWith(expect.objectContaining({
      topicId: 't1',
      voteId: 'v1',
      pid: '12345678901',
    }));
  });

  it('doSignWithMobile should set challengeID from response', () => {
    mockTopicVoteService.cast.mockReturnValue(of({ challengeID: 9999, token: 'tok' }));
    mockTopicVoteService.status.mockReturnValue(of({ status: { code: 20002 }, data: {} }));
    component.mobiilIdForm.setValue({ pid: '12345678901', phoneNumber: '+37255555555' });
    component.doSignWithMobile();
    expect(component.challengeID()).toBe(9999);
  });

  it('doSignWithMobile polling should wait on status 20001 and close dialog on 20000', () => {
    vi.useFakeTimers();
    mockTopicVoteService.cast.mockReturnValue(of({ challengeID: '5555', token: 'tok' }));
    mockTopicVoteService.status
      .mockReturnValueOnce(of({ status: { code: 20001 }, data: {} }))
      .mockReturnValueOnce(of({ status: { code: 20000 }, data: {} }));

    component.mobiilIdForm.setValue({ pid: '12345678901', phoneNumber: '+37255555555' });
    component.doSignWithMobile();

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

  it('pollMobileStatus should not overlap pending status requests (exhaustMap)', () => {
    vi.useFakeTimers();
    const pendingStatus$ = new Subject<{ status: { code: number }; data: Record<string, unknown> }>();
    mockTopicVoteService.cast.mockReturnValue(of({ challengeID: '5555', token: 'tok' }));
    mockTopicVoteService.status.mockReturnValue(pendingStatus$.asObservable());

    component.mobiilIdForm.setValue({ pid: '12345678901', phoneNumber: '+37255555555' });
    component.doSignWithMobile();

    vi.advanceTimersByTime(500);
    expect(mockTopicVoteService.status).toHaveBeenCalledTimes(1);

    vi.advanceTimersByTime(3000);
    expect(mockTopicVoteService.status).toHaveBeenCalledTimes(1);

    pendingStatus$.next({ status: { code: 20000 }, data: {} });
    pendingStatus$.complete();
    expect(mockDialogRef.close).toHaveBeenCalledWith(true);
  });

  it('doSignWithMobile and doSignWithCard should ignore duplicate triggers while loading', () => {
    const pendingCast$ = new Subject<{ challengeID?: string; token?: string }>();
    mockTopicVoteService.cast.mockReturnValue(pendingCast$.asObservable());
    component.mobiilIdForm.setValue({ pid: '12345678901', phoneNumber: '+37255555555' });

    component.doSignWithMobile();
    component.doSignWithMobile();
    component.doSignWithCard();

    expect(mockTopicVoteService.cast).toHaveBeenCalledTimes(1);
    expect(mockWebEid.getSigningCertificate).not.toHaveBeenCalled();
  });

  it('doSignWithCard should sign with Web-eID, reload topic, and close dialog on success', async () => {
    // base64('ab') = 'YWI=', hex('ab') = '6162'; base64('cd') = 'Y2Q=', hex('cd') = '6364'
    mockWebEid.getSigningCertificate.mockResolvedValue({ certificate: 'YWI=' });
    mockWebEid.sign.mockResolvedValue({ signature: 'Y2Q=' });
    mockTopicVoteService.cast.mockReturnValue(of({ signedInfoDigest: 'deadbeef', token: 'tok', signedInfoHashType: 'SHA-256' }));
    mockTopicVoteService.sign.mockReturnValue(of({ bdocUri: '/bdoc' }));

    component.doSignWithCard();
    await vi.waitFor(() => {
      expect(mockDialogRef.close).toHaveBeenCalledWith(true);
    });

    expect(mockWebEid.getSigningCertificate).toHaveBeenCalledWith({ lang: 'en' });
    expect(mockTopicVoteService.cast).toHaveBeenCalledWith(expect.objectContaining({ certificate: '6162' }));
    expect(mockWebEid.sign).toHaveBeenCalledWith('YWI=', btoa('\xde\xad\xbe\xef'), 'SHA-256', { lang: 'en' });
    expect(mockTopicVoteService.sign).toHaveBeenCalledWith(expect.objectContaining({ signatureValue: '6364', token: 'tok' }));
    expect(mockTopicService.reloadTopic).toHaveBeenCalled();
    expect(mockNotification.success).toHaveBeenCalledWith('VIEWS.TOPICS_TOPICID.MSG_VOTE_REGISTERED');
  });

  it('getOptionValueText should return option if translation key not found', () => {
    mockTranslate.instant.mockReturnValue('VIEWS.TOPICS_TOPICID.VOTE_LBL_OPTION_YES');
    const result = component.getOptionValueText('Yes');
    expect(result).toBe('Yes');
  });

  it('doSignWithCard should map Web-eID cancel error to translation key', async () => {
    mockWebEid.getSigningCertificate.mockRejectedValue({ code: 'ERR_WEBEID_USER_CANCELLED' });
    component.doSignWithCard();
    await vi.waitFor(() => {
      expect(mockNotification.error).toHaveBeenCalledWith('MSG_ERROR_HWCRYPTO_USER_CANCEL');
    });
    expect(component.isLoadingIdCard()).toBe(false);
  });
});

describe('TopicVoteSignEsteidComponent (template)', () => {
  const enTranslations = {
    MODALS: {
      TOPIC_VOTE_SIGN_TXT_VOTING_FOR: "You're voting: {{optionSelected.value}}",
      TOPIC_VOTE_SIGN_ESTEID_HEADING: 'Choose a signing method',
      TOPIC_VOTE_SIGN_ESTEID_PLACEHOLDER_PHONE: 'Phone',
      TOPIC_VOTE_SIGN_ESTEID_PLACEHOLDER_PID: 'PID',
      TOPIC_VOTE_SIGN_ESTEID_ERROR_PHONE: 'Invalid phone',
      TOPIC_VOTE_SIGN_ESTEID_ERROR_PID: 'Invalid PID',
      TOPIC_VOTE_SIGN_ESTEID_BTN_SIGN_MID: 'Sign with Mobiil-ID',
      TOPIC_VOTE_SIGN_ESTEID_BTN_SIGN_CARD: 'Sign with ID-card'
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
        TopicVoteSignEsteidComponent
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

    const fixture = TestBed.createComponent(TopicVoteSignEsteidComponent);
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

  it('should embed valid PNG base64 images for Mobiil-ID and ID-kaart', async () => {
    const fixture = await setupTemplateTest([{ id: 'o1', value: 'Yes', selected: true }], 'en');
    const midImg = fixture.nativeElement.querySelector('#image0_esteid');
    const idImg = fixture.nativeElement.querySelector('#image0_esteid_card');
    expect(midImg).toBeTruthy();
    expect(idImg).toBeTruthy();

    for (const imgEl of [midImg, idImg]) {
      const href = imgEl.getAttribute('xlink:href') || imgEl.getAttribute('href') || '';
      expect(href.startsWith('data:image/png;base64,iVBORw0KGgo')).toBe(true);
      const b64 = href.replace('data:image/png;base64,', '');
      const decoded = atob(b64);
      expect(decoded.charCodeAt(0)).toBe(0x89);
      expect(decoded.slice(1, 4)).toBe('PNG');
      expect(decoded.endsWith('IEND\xaeB`\x82')).toBe(true);
    }
  });
});
