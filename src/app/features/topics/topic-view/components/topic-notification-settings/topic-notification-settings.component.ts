import { Component, OnInit, inject, signal, computed, ChangeDetectionStrategy } from '@angular/core';
import { NgClass } from '@angular/common';
import { TranslatePipe } from '@ngx-translate/core';
import { take, catchError, EMPTY } from 'rxjs';
import { A11yModule } from '@angular/cdk/a11y';

import { TopicNotificationService } from '../../../../../core/services/topic-notification.service';
import { NotificationService } from '../../../../../core/services/notification.service';
import { TopicService } from '../../../../../core/services/topic.service';
import { DialogService } from '../../../../../shared/dialog/dialog.service';
import { DialogRef } from '../../../../../shared/dialog/dialog-ref';
import { DIALOG_DATA } from '../../../../../shared/dialog/dialog-tokens';
import { IconComponent } from '../../../../../shared/components/icon/icon.component';
import { ToggleComponent } from '../../../../../shared/components/toggle/toggle.component';
import { NotificationPreferences } from '../../../../../core/interfaces/notification-preferences';
import { Topic } from '../../../../../core/interfaces/topic';

@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  selector: 'app-topic-notification-settings',
  standalone: true,
  imports: [NgClass, TranslatePipe, IconComponent, ToggleComponent, A11yModule],
  templateUrl: './topic-notification-settings.component.html',
  styleUrls: ['./topic-notification-settings.component.scss']
})
export class TopicNotificationSettingsComponent implements OnInit {
  private topicNotificationService = inject(TopicNotificationService);
  private notificationService = inject(NotificationService);
  private topicService = inject(TopicService);
  private dialogService = inject(DialogService);
  private dialogRef = inject(DialogRef, { optional: true });
  public data = inject<{ topicId: string }>(DIALOG_DATA);

  topic = signal<Topic | null>(null);
  allowNotifications = signal(false);
  
  private static readonly DEFAULT_PREFERENCES: NotificationPreferences = {
    Topic: false,
    Discussion: false,
    DiscussionComment: false,
    TopicDiscussion: false,
    CommentVote: false,
    TopicReport: false,
    TopicVoteList: false,
    TopicEvent: false,
    Ideation: false,
    Idea: false,
    IdeaVote: false,
    TopicIdeation: false,
    IdeaComment: false,
    IdeaReport: false,
    CommentReport: false
  };

  preferences = signal<NotificationPreferences>({ ...TopicNotificationSettingsComponent.DEFAULT_PREFERENCES });

  allChecked = computed(() => {
    const prefs = this.preferences();
    return Object.values(prefs).every(v => v === true);
  });

  ngOnInit(): void {
    if (this.data.topicId) {
      this.topicService.get(this.data.topicId).pipe(take(1)).subscribe({
        next: topic => {
          this.topic.set(topic);
        },
        error: () => {
          this.notificationService.error('MSG_ERROR_50000');
          this.dialogRef?.close();
        }
      });

      this.topicNotificationService.get(this.data.topicId).pipe(take(1)).subscribe({
        next: (settings: unknown) => {
          const s = settings as { allowNotifications?: boolean; preferences?: NotificationPreferences } | null;
          if (s) {
            this.allowNotifications.set(!!s.allowNotifications);
            this.preferences.set({ ...TopicNotificationSettingsComponent.DEFAULT_PREFERENCES, ...(s.preferences || {}) });
          }
        },
        error: (err) => {
          console.error('Error loading notification settings', err);
        }
      });
    }
  }

  toggleAllNotifications() {
    const currentState = this.allChecked();
    const newState = !currentState;
    
    const newPrefs = { ...this.preferences() };
    Object.keys(newPrefs).forEach((key) => {
      newPrefs[key as keyof NotificationPreferences] = newState;
    });
    
    this.preferences.set(newPrefs);
    if (newState) {
      this.allowNotifications.set(true);
    }
  }

  selectOption(options: string | string[]) {
    const optionList = Array.isArray(options) ? options : [options];
    const newPrefs = { ...this.preferences() };
    
    optionList.forEach((option) => {
      newPrefs[option as keyof NotificationPreferences] = !newPrefs[option as keyof NotificationPreferences];
      if (newPrefs[option as keyof NotificationPreferences]) {
        this.allowNotifications.set(true);
      }
    });
    
    this.preferences.set(newPrefs);
  }

  close() {
    if (this.dialogRef) {
      this.dialogRef.close(false);
    } else {
      this.dialogService.closeAll();
    }
  }

  doSaveSettings() {
    const topicId = this.data.topicId;
    const request$ = !this.allowNotifications()
      ? this.topicNotificationService.delete(topicId)
      : this.topicNotificationService.update(topicId, {
          allowNotifications: this.allowNotifications(),
          preferences: this.preferences()
        });

    request$.pipe(
      take(1),
      catchError(error => {
        console.error('Error saving notification settings', error);
        this.notificationService.error('MODALS.TOPIC_NOTIFICATION_SETTINGS_ERROR_SAVE');
        return EMPTY;
      })
    ).subscribe(() => {
      if (this.dialogRef) {
        this.dialogRef.close(true);
      } else {
        this.dialogService.closeAll();
      }
    });
  }
}
