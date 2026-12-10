import { TestBed } from '@angular/core/testing';
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { ElementRef, runInInjectionContext, EnvironmentInjector } from '@angular/core';
import { GroupCreateComponent } from './group-create.component';
import { UserGroupService } from '../../../core/services/user-group.service';
import { GroupInviteUserService } from '../../../core/services/group-invite-user.service';
import { GroupMemberTopicService } from '../../../core/services/group-member-topic.service';
import { NotificationService } from '../../../core/services/notification.service';
import { provideRouter, Router } from '@angular/router';
import { provideTranslateService } from '@ngx-translate/core';
import { of } from 'rxjs';
import { Topic } from '../../../core/interfaces/topic';

const mockGroup = { id: 'g1', name: 'New Group', imageUrl: null };

const makeTopic = (overrides: Partial<Topic> = {}): Topic => ({
  id: 't1',
  title: 'T1',
  intro: null,
  description: '',
  status: 'inProgress',
  visibility: 'public',
  hashtag: null,
  join: { token: '', level: 'read' },
  categories: [],
  endsAt: null,
  createdAt: '',
  updatedAt: '',
  sourcePartnerId: null,
  sourcePartnerObjectId: null,
  permission: { level: 'read' },
  creator: { id: 'u1', name: 'User' },
  lastActivity: null,
  country: null,
  language: null,
  members: { users: { count: 0 }, groups: { count: 0 } },
  voteId: null,
  discussionId: null,
  comments: null,
  padUrl: null,
  imageUrl: null,
  authors: [],
  ...overrides
});

const mockUserGroupService = {
  save: vi.fn().mockReturnValue(of(mockGroup)),
  uploadGroupImage: vi.fn().mockReturnValue(of({ link: 'http://img' })),
};

const mockInviteService = {
  invite: vi.fn().mockReturnValue(of({})),
};

const mockTopicService = {
  addTopic: vi.fn().mockReturnValue(of({})),
};

const mockNotification = {
  success: vi.fn(),
  error: vi.fn(),
};

const mockRouter = { navigate: vi.fn().mockReturnValue(Promise.resolve(true)) };

describe('GroupCreateComponent', () => {
  let injector: EnvironmentInjector;
  let originalInnerWidth: number;

  beforeEach(() => {
    originalInnerWidth = window.innerWidth;
    vi.clearAllMocks();
    TestBed.configureTestingModule({
      imports: [],
      providers: [
        provideTranslateService(),
        provideRouter([]),
        { provide: Router, useValue: mockRouter },
        { provide: UserGroupService, useValue: mockUserGroupService },
        { provide: GroupInviteUserService, useValue: mockInviteService },
        { provide: GroupMemberTopicService, useValue: mockTopicService },
        { provide: NotificationService, useValue: mockNotification }],
    });
    injector = TestBed.inject(EnvironmentInjector);
  });

  afterEach(() => {
    Object.defineProperty(window, 'innerWidth', {
      configurable: true,
      writable: true,
      value: originalInnerWidth,
    });
  });

  function makeComp(): GroupCreateComponent {
    return runInInjectionContext(injector, () => new GroupCreateComponent());
  }

  it('should instantiate', () => {
    expect(makeComp()).toBeTruthy();
  });

  it('defaults to info step', () => {
    expect(makeComp().currentStep()).toBe('info');
  });

  it('currentStepIndex reflects step order', () => {
    const comp = makeComp();
    comp.setStep('settings');
    expect(comp.currentStepIndex()).toBe(1);
  });

  it('nextStep advances to next step', () => {
    const comp = makeComp();
    comp.nextStep();
    expect(comp.currentStep()).toBe('settings');
  });

  it('previousStep goes back', () => {
    const comp = makeComp();
    comp.setStep('settings');
    comp.previousStep();
    expect(comp.currentStep()).toBe('info');
  });

  it('previousStep is no-op on first step', () => {
    const comp = makeComp();
    comp.previousStep();
    expect(comp.currentStep()).toBe('info');
  });

  it('updateGroup merges partial data', () => {
    const comp = makeComp();
    comp.updateGroup({ name: 'Test' });
    expect(comp.group().name).toBe('Test');
    expect(comp.group().visibility).toBe('private');
  });

  it('updateImageFile sets imageFile signal', () => {
    const comp = makeComp();
    const file = new File([''], 'test.jpg');
    comp.updateImageFile(file);
    expect(comp.imageFile()).toBe(file);
  });

  it('createGroup shows error when name is empty', () => {
    const comp = makeComp();
    comp.createGroup();
    expect(mockNotification.error).toHaveBeenCalledWith('VIEWS.GROUP_CREATE.ERROR_NAME_REQUIRED');
    expect(mockUserGroupService.save).not.toHaveBeenCalled();
  });

  it('createGroup calls save and navigates on success', () => {
    const comp = makeComp();
    comp.updateGroup({ name: 'My Group' });
    comp.createGroup();
    expect(mockUserGroupService.save).toHaveBeenCalled();
    expect(mockNotification.success).toHaveBeenCalledWith(
      'VIEWS.GROUP_CREATE.NOTIFICATION_SUCCESS_MESSAGE',
      'VIEWS.GROUP_CREATE.NOTIFICATION_SUCCESS_TITLE'
    );
  });

  it('createGroup calls invite when users are added', () => {
    const comp = makeComp();
    comp.updateGroup({
      name: 'My Group',
      members: { users: [{ id: 'u1', level: 'read' }], topics: { rows: [], count: 0 } },
    });
    comp.createGroup();
    expect(mockInviteService.invite).toHaveBeenCalledWith('g1', expect.arrayContaining([
      expect.objectContaining({ userId: 'u1', level: 'read' })]));
  });

  it('createGroup calls addTopic when topics are added', () => {
    const comp = makeComp();
    comp.updateGroup({
      name: 'My Group',
      members: {
        users: [],
        topics: { rows: [makeTopic({ id: 't1', permission: { level: 'admin' } })], count: 1 },
      },
    });
    comp.createGroup();
    expect(mockTopicService.addTopic).toHaveBeenCalledWith('g1', 't1', 'admin');
  });

  it('cancel navigates to my groups', () => {
    const comp = makeComp();
    comp.cancel();
    expect(mockRouter.navigate).toHaveBeenCalledWith(expect.arrayContaining(['my', 'groups']));
  });

  it('syncFooterBounds aligns footer with #form_area on desktop and clears at <= 1024px', () => {
    const comp = makeComp();
    const formEl = document.createElement('div');
    let rect = { left: 260, width: 840 };

    vi.spyOn(formEl, 'getBoundingClientRect').mockImplementation(() => ({
      left: rect.left,
      width: rect.width,
      top: 0,
      right: rect.left + rect.width,
      bottom: 500,
      height: 500,
      x: rect.left,
      y: 0,
      toJSON: () => ({}),
    }));

    Object.defineProperty(comp, 'formAreaRef', {
      value: () => new ElementRef(formEl),
    });

    Object.defineProperty(window, 'innerWidth', {
      configurable: true,
      writable: true,
      value: 1440,
    });

    comp.syncFooterBounds();
    expect(comp.footerLeftPx()).toBe(260);
    expect(comp.footerWidthPx()).toBe(840);

    rect = { left: 232, width: 720 };
    Object.defineProperty(window, 'innerWidth', {
      configurable: true,
      writable: true,
      value: 1280,
    });

    comp.onResize();
    expect(comp.footerLeftPx()).toBe(232);
    expect(comp.footerWidthPx()).toBe(720);

    Object.defineProperty(window, 'innerWidth', {
      configurable: true,
      writable: true,
      value: 1024,
    });

    comp.onResize();
    expect(comp.footerLeftPx()).toBeNull();
    expect(comp.footerWidthPx()).toBeNull();
  });
});
