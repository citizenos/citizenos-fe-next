import { vi, describe, it, expect, beforeEach } from 'vitest';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Component, Input } from '@angular/core';
import { provideTranslateService, TranslatePipe, TranslateDirective } from '@ngx-translate/core';
import { of, throwError } from 'rxjs';
import { TopicReportResolveComponent } from './topic-report-resolve.component';
import { DIALOG_DATA } from '../../../../../shared/dialog/dialog-tokens';
import { DialogRef } from '../../../../../shared/dialog/dialog-ref';
import { TopicReportService } from '../../../../../core/services/topic-report.service';
import { NotificationService } from '../../../../../core/services/notification.service';
import { Topic } from '../../../../../core/interfaces/topic';

@Component({ selector: 'cos-icon', standalone: true, template: '' })
class MockIconComponent { @Input() name = ''; @Input() size = 24; }
@Component({ selector: 'cos-button', standalone: true, template: '<ng-content></ng-content>' })
class MockButtonComponent { @Input() variant = ''; @Input() isDisabled = false; }

const MOCK_TOPIC: Topic = {
  id: 'topic-1', title: 'Test', intro: null, description: '', status: 'inProgress',
  visibility: 'public', hashtag: null, join: { token: '', level: '' }, categories: [],
  endsAt: null, createdAt: '2024-01-01', updatedAt: '2024-01-01',
  sourcePartnerId: null, sourcePartnerObjectId: null, permission: { level: 'admin' },
  creator: { id: '', name: '' }, lastActivity: null, country: null, language: null,
  members: { users: { count: 0 }, groups: { count: 0 } },
  voteId: null, discussionId: null, comments: null, padUrl: null,
  authors: [], imageUrl: null,
  report: { id: 'report-1', type: 'spam', text: null, moderatedReasonType: null, moderatedReasonText: null },
};

describe('TopicReportResolveComponent', () => {
  let component: TopicReportResolveComponent;
  let fixture: ComponentFixture<TopicReportResolveComponent>;
  const mockDialogRef = { close: vi.fn() };
  const mockTopicReportService = { resolve: vi.fn().mockReturnValue(of({})) };
  const mockNotificationService = { success: vi.fn(), error: vi.fn() };

  beforeEach(async () => {
    vi.clearAllMocks();
    await TestBed.configureTestingModule({
      imports: [TopicReportResolveComponent],
      providers: [
        provideTranslateService(),
        { provide: DIALOG_DATA, useValue: { topic: MOCK_TOPIC } },
        { provide: DialogRef, useValue: mockDialogRef },
        { provide: TopicReportService, useValue: mockTopicReportService },
        { provide: NotificationService, useValue: mockNotificationService }],
    })
      .overrideComponent(TopicReportResolveComponent, { set: { imports: [MockIconComponent, MockButtonComponent, TranslatePipe, TranslateDirective] } })
      .compileComponents();

    fixture = TestBed.createComponent(TopicReportResolveComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => expect(component).toBeTruthy());

  it('should initialise topic signal from dialog data', () => {
    expect(component.topic().id).toBe('topic-1');
  });

  it('should render heading and description', () => {
    const el: HTMLElement = fixture.nativeElement;
    expect(el.querySelector('.title')).toBeTruthy();
    expect(el.querySelector('.content_text')).toBeTruthy();
  });

  it('should render cancel and resolve buttons', () => {
    const buttons = fixture.nativeElement.querySelectorAll('cos-button');
    expect(buttons.length).toBe(2);
  });

  it('doResolve() should call service and close dialog on success', () => {
    component.doResolve();
    expect(mockTopicReportService.resolve).toHaveBeenCalledWith('topic-1', 'report-1', {});
    expect(mockNotificationService.success).toHaveBeenCalled();
    expect(mockDialogRef.close).toHaveBeenCalledWith(true);
  });

  it('doResolve() should show error and not close when service fails', () => {
    mockTopicReportService.resolve.mockReturnValue(throwError(() => new Error('fail')));
    component.doResolve();
    expect(mockNotificationService.error).toHaveBeenCalled();
    expect(mockDialogRef.close).not.toHaveBeenCalled();
  });

  it('close() should close dialog without value', () => {
    component.close();
    expect(mockDialogRef.close).toHaveBeenCalledWith();
  });

  it('should not call service when isLoading is true', () => {
    component.isLoading.set(true);
    component.doResolve();
    expect(mockTopicReportService.resolve).not.toHaveBeenCalled();
  });
});
