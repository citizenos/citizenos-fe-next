import { ComponentFixture, TestBed } from '@angular/core/testing';
import { IdeaReplyReportComponent, IdeaReplyReportData } from './idea-reply-report.component';
import { provideTranslateService } from '@ngx-translate/core';
import { ReactiveFormsModule } from '@angular/forms';
import { TopicIdeationService } from '../../../../../core/services/topic-ideation.service';
import { NotificationService } from '../../../../../core/services/notification.service';
import { DIALOG_DATA } from '../../../../../shared/dialog/dialog-tokens';
import { DialogRef } from '../../../../../shared/dialog/dialog-ref';
import { of, throwError } from 'rxjs';
import { vi, describe, it, expect, beforeEach } from 'vitest';
import { Component, Input } from '@angular/core';
import { IconComponent } from '../../../../../shared/components/icon/icon.component';
import { InitialsComponent } from '../../../../../shared/components/initials/initials.component';
import { InputComponent } from '../../../../../shared/components/input/input.component';
import { DropdownComponent } from '../../../../../shared/components/dropdown/dropdown.component';
import { IdeaComment } from '../../../../../core/interfaces/ideation';

@Component({
  selector: 'cos-initials',
  standalone: true,
  template: ''
})
class MockInitialsComponent {
  @Input() name = '';
}

@Component({
  selector: 'cos-icon',
  standalone: true,
  template: ''
})
class MockIconComponent {
  @Input() name = '';
  @Input() size: string | number = '';
}

@Component({
  selector: 'cos-input',
  standalone: true,
  template: '<ng-content></ng-content>'
})
class MockInputComponent {
  @Input() placeholder = '';
  @Input() hasError = false;
  @Input() errorMessage = '';
}

@Component({
  selector: 'cos-dropdown',
  standalone: true,
  template: '<ng-content select="[selection]"></ng-content><ng-content select="[options]"></ng-content>'
})
class MockDropdownComponent {
  @Input() placeholder = '';
}

describe('IdeaReplyReportComponent', () => {
  let component: IdeaReplyReportComponent;
  let fixture: ComponentFixture<IdeaReplyReportComponent>;
  let mockIdeaService: { 
    COMMENT_REPORT_TYPES: Record<string, string>;
    reportIdeaComment: ReturnType<typeof vi.fn>;
  };
  let mockDialogRef: { close: ReturnType<typeof vi.fn> };
  let mockNotificationService: Partial<NotificationService>;

  const mockData: IdeaReplyReportData = {
    argument: { id: 'arg1', creator: { id: 'c1', name: 'Test Author' }, text: 'Test text' } as unknown as IdeaComment,
    ideaId: 'idea1',
    ideationId: 'ideation1',
    topicId: 'topic1'
  };

  beforeEach(async () => {
    mockIdeaService = {
      COMMENT_REPORT_TYPES: { abuse: 'abuse', obscene: 'obscene', spam: 'spam', duplicate: 'duplicate', hate: 'hate', other: 'other' },
      reportIdeaComment: vi.fn().mockReturnValue(of({}))
    };
    mockDialogRef = { close: vi.fn() };
    mockNotificationService = { success: vi.fn(), error: vi.fn() };

    await TestBed.configureTestingModule({
      imports: [
        IdeaReplyReportComponent, 
        ReactiveFormsModule,
        MockInitialsComponent,
        MockIconComponent,
        MockInputComponent,
        MockDropdownComponent
      ],
      providers: [
        provideTranslateService(),
        { provide: TopicIdeationService, useValue: mockIdeaService },
        { provide: NotificationService, useValue: mockNotificationService },
        { provide: DialogRef, useValue: mockDialogRef },
        { provide: DIALOG_DATA, useValue: mockData }
      ]
    })
    .overrideComponent(IdeaReplyReportComponent, {
      remove: {
        imports: [IconComponent, InitialsComponent, InputComponent, DropdownComponent]
      },
      add: {
        imports: [MockIconComponent, MockInitialsComponent, MockInputComponent, MockDropdownComponent]
      }
    })
    .compileComponents();

    fixture = TestBed.createComponent(IdeaReplyReportComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('should validate form', () => {
    component.report.get('text')?.setValue('');
    expect(component.report.valid).toBe(false);

    component.report.get('text')?.setValue('Reporing text');
    expect(component.report.valid).toBe(true);
  });

  it('should call service on doReport', () => {
    component.report.get('text')?.setValue('Some text');
    component.doReport();
    expect(mockIdeaService.reportIdeaComment).toHaveBeenCalled();
    expect(mockNotificationService.success).toHaveBeenCalledWith('COMPONENTS.ARGUMENT_REPORT.MSG_REPORT_SENT');
    expect(mockDialogRef.close).toHaveBeenCalledWith(true);
  });

  it('should handle error on doReport', () => {
    (mockIdeaService.reportIdeaComment as ReturnType<typeof vi.fn>).mockReturnValue(throwError(() => ({ errors: { text: 'error' } })));
    component.report.get('text')?.setValue('Some text');
    component.doReport();
    expect(component.errors()).toEqual({ text: 'error' });
    expect(mockNotificationService.error).toHaveBeenCalledWith('MSG_ERROR_REPORT_SEND_FAILED');
    expect(mockDialogRef.close).not.toHaveBeenCalled();
  });
});
