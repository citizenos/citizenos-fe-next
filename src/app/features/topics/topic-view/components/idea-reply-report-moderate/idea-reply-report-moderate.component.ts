import { ChangeDetectionStrategy, Component, inject, OnInit } from '@angular/core';
import { ReactiveFormsModule, FormGroup, FormControl, Validators } from '@angular/forms';
import { Router, ActivatedRoute } from '@angular/router';
import { TranslatePipe, TranslateDirective } from '@ngx-translate/core';
import { NgClass } from '@angular/common';
import { take, combineLatest, switchMap, catchError, EMPTY, from } from 'rxjs';

import { IdeaComment, IdeaReport } from '../../../../../core/interfaces/ideation';
import { TopicIdeationService } from '../../../../../core/services/topic-ideation.service';
import { NotificationService } from '../../../../../core/services/notification.service';
import { DIALOG_DATA } from '../../../../../shared/dialog/dialog-tokens';
import { DialogRef, DialogCloseDirective } from '../../../../../shared/dialog/dialog-ref';
import { DialogService } from '../../../../../shared/dialog/dialog.service';
import { IconComponent } from '../../../../../shared/components/icon/icon.component';
import { DropdownComponent } from '../../../../../shared/components/dropdown/dropdown.component';

import { UserStore } from '../../../../../core/state/user.store';
import { getJwtUserId } from '../../../../../core/utils/jwt';

export interface IdeaReplyReportModerateData {
  argument?: IdeaComment;
  report: IdeaReport;
  topicId: string;
  ideationId: string;
  ideaId: string;
  commentId: string;
  reportId: string;
  token: string;
}

@Component({
  selector: 'app-idea-reply-report-moderate',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [TranslatePipe, TranslateDirective, ReactiveFormsModule, NgClass, DialogCloseDirective, IconComponent, DropdownComponent],
  templateUrl: './idea-reply-report-moderate.component.html',
  styleUrl: './idea-reply-report-moderate.component.scss'
})
export class IdeaReplyReportModerateComponent {
  private data = inject<IdeaReplyReportModerateData>(DIALOG_DATA);
  protected dialogRef = inject(DialogRef, { optional: true });
  private dialog = inject(DialogService);
  private ideationService = inject(TopicIdeationService);
  private notificationService = inject(NotificationService);
  userStore = inject(UserStore);

  argument = this.data.argument || this.data.report?.comment;
  topicId = this.data.topicId;
  ideationId = this.data.ideationId;
  ideaId = this.data.ideaId;
  commentId = this.data.commentId;
  reportId = this.data.report?.id ?? this.data.reportId;
  token = this.data.token;

  get isSelfModerationInLive() {
    return window.location.hostname === 'app.citizenos.com' && this.argument?.author?.id && this.argument.author.id === this.userStore.user()?.id;
  }

  reportTypes = Object.keys(this.ideationService.COMMENT_REPORT_TYPES);

  report = new FormGroup({
    type: new FormControl(this.reportTypes[0], Validators.required),
    text: new FormControl('', Validators.required)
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

    this.ideationService.moderateIdeaComment({
      token: this.token,
      topicId: this.topicId,
      ideationId: this.ideationId,
      ideaId: this.ideaId,
      commentId: this.argument?.id ?? this.commentId,
      reportId: this.reportId,
      report: this.report.value as { type: string; text: string }
    }).pipe(take(1)).subscribe({
      next: () => {
        this.notificationService.success('COMPONENTS.ARGUMENT_REPORT_MODERATE.MSG_MODERATION_SUCCESS');
        if (this.dialogRef) {
          this.dialogRef.close(true);
        } else {
          this.dialog.closeAll();
        }
      },
      error: (err) => {
        if (err?.error?.status?.code === 10 || err?.status?.code === 10) {
          this.notificationService.error('MSG_ERROR_POST_API_TOPICS_COMMENTS_REPORTS_MODERATE_40010');
        } else {
          this.notificationService.error('MSG_ERROR_MODERATION_FAILED');
        }
        if (this.dialogRef) {
          this.dialogRef.close();
        } else {
          this.dialog.closeAll();
        }
      }
    });
  }
}

@Component({
  selector: 'app-idea-reply-report-moderate-dialog',
  standalone: true,
  template: ''
})
export class IdeaReplyReportModerateDialogComponent implements OnInit {
  private route = inject(ActivatedRoute);
  private router = inject(Router);
  private dialog = inject(DialogService);
  private ideationService = inject(TopicIdeationService);
  private userStore = inject(UserStore);
  private notificationService = inject(NotificationService);

  ngOnInit() {
    combineLatest([this.route.params, this.route.queryParams]).pipe(
      take(1),
      switchMap(([params, queryParams]) => {
        const topicId = params['topicId'];
        const token = queryParams['token'];
        const lang = this.router.url.split('/')[1] || 'en';
        const tokenUserId = getJwtUserId(token);

        if (this.userStore.isAuthenticated() && tokenUserId && this.userStore.user()?.id !== tokenUserId) {
          this.notificationService.error('MSG_ERROR_MODERATION_WRONG_ACCOUNT');
          return from(this.router.navigate([lang, 'topics', topicId]));
        }

        return this.ideationService.getIdeaCommentReport({
          topicId,
          ideationId: params['ideationId'],
          ideaId: params['ideaId'],
          commentId: params['commentId'],
          reportId: params['reportId'],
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
          switchMap(report => {
            const dialogRef = this.dialog.open(IdeaReplyReportModerateComponent, {
              data: {
                report,
                topicId,
                ideationId: params['ideationId'],
                ideaId: params['ideaId'],
                commentId: params['commentId'],
                reportId: params['reportId'],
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
