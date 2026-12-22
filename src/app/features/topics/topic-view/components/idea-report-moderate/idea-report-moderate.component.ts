import { Component, inject, ChangeDetectionStrategy, OnInit } from '@angular/core';
import { UpperCasePipe } from '@angular/common';
import { ReactiveFormsModule, FormBuilder, Validators } from '@angular/forms';
import { TranslatePipe } from '@ngx-translate/core';
import { take, combineLatest, switchMap, catchError, EMPTY, from } from 'rxjs';
import { ActivatedRoute, Router } from '@angular/router';

import { IdeaReport } from '../../../../../core/interfaces/ideation';
import { Idea } from '../../../../../core/interfaces/idea';
import { TopicIdeationService } from '../../../../../core/services/topic-ideation.service';
import { NotificationService } from '../../../../../core/services/notification.service';
import { UserStore } from '../../../../../core/state/user.store';
import { getJwtUserId } from '../../../../../core/utils/jwt';
import { DIALOG_DATA, DialogCloseDirective, DialogRef, DialogService } from '../../../../../shared/dialog';
import { InputComponent } from '../../../../../shared/components/input/input.component';
import { IconComponent } from '../../../../../shared/components/icon/icon.component';
import { DropdownComponent } from '../../../../../shared/components/dropdown/dropdown.component';

interface IdeaReportModerateData {
  idea?: Idea;
  report: IdeaReport;
  topicId: string;
  ideationId: string;
  ideaId: string;
  token: string;
}

@Component({
  selector: 'app-idea-report-moderate',
  standalone: true,
  imports: [UpperCasePipe, ReactiveFormsModule, TranslatePipe, DialogCloseDirective, InputComponent, IconComponent, DropdownComponent],
  templateUrl: './idea-report-moderate.component.html',
  styleUrls: ['./idea-report-moderate.component.scss'],
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class IdeaReportModerateComponent {
  private data = inject<IdeaReportModerateData>(DIALOG_DATA);
  private ideationService = inject(TopicIdeationService);
  private notificationService = inject(NotificationService);
  private dialog = inject(DialogService);
  private dialogRef = inject(DialogRef<IdeaReportModerateComponent>, { optional: true });
  private fb = inject(FormBuilder);
  userStore = inject(UserStore);

  idea = this.data.idea || this.data.report?.idea;
  topicId = this.data.topicId;
  ideationId = this.data.ideationId;
  ideaId = this.data.ideaId;
  reportId = this.data.report?.id;
  token = this.data.token;

  get isSelfModerationInLive() {
    return window.location.hostname === 'app.citizenos.com' && this.idea?.author?.id && this.idea.author.id === this.userStore.user()?.id;
  }

  reportTypes = Object.keys(this.ideationService.IDEA_REPORT_TYPES);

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

    this.ideationService.moderateIdea({
      token: this.token,
      topicId: this.topicId,
      ideationId: this.ideationId,
      ideaId: (this.idea?.id || this.ideaId) as string,
      reportId: this.reportId as string,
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
  selector: 'app-idea-report-moderate-dialog',
  standalone: true,
  template: ''
})
export class IdeaReportModerateDialogComponent implements OnInit {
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
        const ideationId = params['ideationId'];
        const ideaId = params['ideaId'];
        const token = queryParams['token'];
        const reportId = params['reportId'];
        const lang = this.router.url.split('/')[1] || 'en';
        const tokenUserId = getJwtUserId(token);

        if (this.userStore.isAuthenticated() && tokenUserId && this.userStore.user()?.id !== tokenUserId) {
          this.notificationService.error('MSG_ERROR_MODERATION_WRONG_ACCOUNT');
          return from(this.router.navigate([lang, 'topics', topicId]));
        }

        return this.ideationService.getIdeaReport({
          topicId,
          ideationId,
          ideaId,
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
            const dialogRef = this.dialog.open(IdeaReportModerateComponent, {
              data: {
                report,
                topicId,
                ideationId,
                ideaId,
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

