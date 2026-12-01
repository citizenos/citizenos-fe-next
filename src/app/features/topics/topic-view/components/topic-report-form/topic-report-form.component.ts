import { Component, ChangeDetectionStrategy, inject, signal, OnInit } from '@angular/core';
import { UpperCasePipe } from '@angular/common';
import { TranslatePipe, TranslateDirective } from '@ngx-translate/core';
import { form, FormRoot, FormField, required, minLength, maxLength } from '@angular/forms/signals';
import { take, switchMap } from 'rxjs';
import { ActivatedRoute, Router } from '@angular/router';

import { Topic } from '../../../../../core/interfaces/topic';
import { TopicReportService } from '../../../../../core/services/topic-report.service';
import { TopicService } from '../../../../../core/services/topic.service';
import { NotificationService } from '../../../../../core/services/notification.service';
import { DIALOG_DATA } from '../../../../../shared/dialog/dialog-tokens';
import { DialogRef, DialogCloseDirective } from '../../../../../shared/dialog/dialog-ref';
import { DialogService } from '../../../../../shared/dialog/dialog.service';

import { IconComponent } from '../../../../../shared/components/icon/icon.component';
import { ButtonComponent } from '../../../../../shared/components/button/button.component';
import { DropdownComponent } from '../../../../../shared/components/dropdown/dropdown.component';

export interface TopicReportFormData {
  topic: Topic;
}

@Component({
  selector: 'app-topic-report-form',
  standalone: true,
  imports: [
    UpperCasePipe,
    TranslatePipe,
    TranslateDirective,
    FormRoot,
    FormField,
    IconComponent,
    ButtonComponent,
    DropdownComponent,
    DialogCloseDirective
  ],
  templateUrl: './topic-report-form.component.html',
  styleUrls: ['./topic-report-form.component.scss'],
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class TopicReportFormComponent {
  data = inject<TopicReportFormData>(DIALOG_DATA);
  private dialogRef = inject(DialogRef<TopicReportFormComponent>);
  private topicReportService = inject(TopicReportService);
  private notificationService = inject(NotificationService);


  topic = signal<Topic>(this.data.topic);
  reportTypes = Object.keys(this.topicReportService.TYPES);
  isLoading = signal(false);

  reportModel = signal({
    type: this.reportTypes[0],
    text: ''
  });

  reportForm = form(this.reportModel, (path) => {
    required(path.type);
    required(path.text);
    minLength(path.text, 1);
    maxLength(path.text, 2048);
  });

  changeType(type: string) {
    this.reportModel.update(m => ({ ...m, type }));
  }

  doReport() {
    if (this.reportForm().invalid() || this.isLoading()) return;

    this.isLoading.set(true);
    const reportData = {
      topicId: this.topic().id,
      type: this.reportForm().value().type!,
      text: this.reportForm().value().text!
    };

    this.topicReportService.save(reportData)
      .pipe(take(1))
      .subscribe({
        next: () => {
          this.notificationService.success('MODALS.TOPIC_REPORT_SUCCESS');
          this.dialogRef.close(true);
        },
        error: (err) => {
          console.error('Failed to send report', err);
          if (err?.error?.status?.code === 1 || err?.status?.code === 1) {
            this.notificationService.warning('MSG_ERROR_POST_API_TOPICS_REPORTS_ALREADY_REPORTED');
          } else {
            this.notificationService.error('MSG_ERROR_REPORT_SEND_FAILED');
          }
          this.isLoading.set(false);
        }
      });
  }

  close() {
    this.dialogRef.close();
  }
}

@Component({
  selector: 'app-topic-report-form-dialog',
  standalone: true,
  template: ''
})
export class TopicReportFormDialogComponent implements OnInit {
  private route = inject(ActivatedRoute);
  private router = inject(Router);
  private dialog = inject(DialogService);
  private topicService = inject(TopicService);

  ngOnInit() {
    this.route.params.pipe(
      take(1),
      switchMap((params) => {
        const topicId = params['topicId'];
        return this.topicService.get(topicId).pipe(
          take(1),
          switchMap((topic) => {
            const dialogRef = this.dialog.open(TopicReportFormComponent, {
              data: { topic }
            });
            return dialogRef.afterClosed().pipe(
              take(1),
              switchMap(() => {
                const lang = this.router.url.split('/')[1] || 'en';
                return this.router.navigate([lang, 'topics', topicId]);
              })
            );
          })
        );
      })
    ).subscribe();
  }
}

