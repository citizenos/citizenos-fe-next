import { IconComponent } from '../../../../../shared/components/icon/icon.component';
import { Component, inject, ChangeDetectionStrategy, OnInit } from '@angular/core';
import { UpperCasePipe } from '@angular/common';
import { ReactiveFormsModule, FormBuilder, Validators } from '@angular/forms';
import { TranslatePipe, TranslateDirective } from '@ngx-translate/core';
import { take, combineLatest, switchMap, catchError, EMPTY, from } from 'rxjs';
import { ActivatedRoute, Router } from '@angular/router';

import { Argument, ArgumentReport } from '../../../../../core/interfaces/discussion';
import { TopicArgumentService } from '../../../../../core/services/topic-argument.service';
import { NotificationService } from '../../../../../core/services/notification.service';
import { UserStore } from '../../../../../core/state/user.store';
import { getJwtUserId } from '../../../../../core/utils/jwt';
import { DIALOG_DATA, DialogCloseDirective, DialogService } from '../../../../../shared/dialog';
import { DialogRef } from '../../../../../shared/dialog/dialog-ref';
import { InputComponent } from '../../../../../shared/components/input/input.component';
import { ButtonComponent } from '../../../../../shared/components/button/button.component';
import { DropdownComponent } from '../../../../../shared/components/dropdown/dropdown.component';

interface ArgumentReportModerateData {
  argument?: Argument;
  report: ArgumentReport;
  topicId: string;
  discussionId: string;
  commentId: string;
  token: string;
}

@Component({
  selector: 'app-argument-report-moderate',
  standalone: true,
  imports: [UpperCasePipe, ReactiveFormsModule, TranslatePipe, TranslateDirective, DialogCloseDirective, InputComponent, ButtonComponent, DropdownComponent, IconComponent],
  templateUrl: './argument-report-moderate.component.html',
  styleUrls: ['./argument-report-moderate.component.scss'],
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class ArgumentReportModerateComponent {
  private data = inject<ArgumentReportModerateData>(DIALOG_DATA);
  private argumentService = inject(TopicArgumentService);
  private notificationService = inject(NotificationService);
  private dialog = inject(DialogService);
  private dialogRef = inject(DialogRef<ArgumentReportModerateComponent>, { optional: true });
  private fb = inject(FormBuilder);

  argument = this.data.argument || this.data.report?.comment;
  topicId = this.data.topicId;
  discussionId = this.data.discussionId;
  commentId = this.data.commentId;
  reportId = this.data.report?.id;
  token = this.data.token;

  reportTypes = Object.keys(this.argumentService.ARGUMENT_REPORT_TYPES);

  report = this.fb.group({
    type: [this.reportTypes[0], Validators.required],
    text: ['', Validators.required]
  });

  constructor() {
    if (this.data.report) {
      this.report.patchValue(this.data.report);
    }
  }

  selectReportType(type: string) {
    this.report.controls['type'].setValue(type);
  }

  doModerate() {
    if (this.report.invalid) return;

    const data = {
      token: this.token,
      topicId: this.topicId,
      discussionId: this.discussionId,
      commentId: this.argument?.id || this.commentId,
      reportId: this.reportId || '',
      report: this.report.value as { type: string; text: string }
    };

    this.argumentService.moderate(data).pipe(take(1)).subscribe({
      next: () => {
        this.notificationService.success('COMPONENTS.ARGUMENT_REPORT_MODERATE.MSG_MODERATION_SUCCESS');
        if (this.dialogRef) {
          this.dialogRef.close(true);
        } else {
          this.dialog.closeAll();
        }
      },
      error: (err) => {
        console.error('Failed to moderate argument', err);
        if (err?.error?.status?.code === 10 || err?.status?.code === 10) {
          this.notificationService.error('MSG_ERROR_POST_API_TOPICS_COMMENTS_REPORTS_MODERATE_40010');
        } else {
          this.notificationService.error('MSG_ERROR_MODERATION_FAILED');
        }
      }
    });
  }

  close() {
    if (this.dialogRef) {
      this.dialogRef.close();
    } else {
      this.dialog.closeAll();
    }
  }
}

@Component({
  selector: 'app-argument-report-moderate-dialog',
  standalone: true,
  template: ''
})
export class ArgumentReportModerateDialogComponent implements OnInit {
  private route = inject(ActivatedRoute);
  private router = inject(Router);
  private dialog = inject(DialogService);
  private argumentService = inject(TopicArgumentService);
  private userStore = inject(UserStore);
  private notificationService = inject(NotificationService);

  ngOnInit() {
    combineLatest([this.route.params, this.route.queryParams]).pipe(
      take(1),
      switchMap(([params, queryParams]) => {
        const topicId = params['topicId'];
        const commentId = params['commentId'];
        const discussionId = params['discussionId'] || topicId;
        const token = queryParams['token'];
        const reportId = params['reportId'];
        const lang = this.router.url.split('/')[1] || 'en';
        const tokenUserId = getJwtUserId(token);

        if (this.userStore.isAuthenticated() && tokenUserId && this.userStore.user()?.id !== tokenUserId) {
          this.notificationService.error('MSG_ERROR_MODERATION_WRONG_ACCOUNT');
          return from(this.router.navigate([lang, 'topics', topicId]));
        }

        return this.argumentService.getReport({
          topicId,
          commentId,
          reportId,
          token
        }).pipe(
          take(1),
          catchError((err) => {
            this.notificationService.error(
              err?.status === 403 ? 'MSG_ERROR_MODERATION_WRONG_ACCOUNT' : 'MSG_ERROR_MODERATION_FAILED'
            );
            this.router.navigate([lang, 'topics', topicId]);
            return EMPTY;
          }),
          switchMap((report) => {
            const dialogRef = this.dialog.open(ArgumentReportModerateComponent, {
              data: {
                report,
                topicId,
                discussionId,
                commentId,
                token
              }
            });
            return dialogRef.afterClosed().pipe(
              take(1),
              switchMap(() => {
                return this.router.navigate([lang, 'topics', topicId]);
              })
            );
          })
        );
      })
    ).subscribe();
  }
}

