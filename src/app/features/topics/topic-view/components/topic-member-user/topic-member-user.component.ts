import { IconComponent } from '../../../../../shared/components/icon/icon.component';
import { Component, ChangeDetectionStrategy, input, output, inject, signal, OnInit } from '@angular/core';
import { RouterLink, Router } from '@angular/router';
import { TranslatePipe, TranslateService } from '@ngx-translate/core';
import { UpperCasePipe } from '@angular/common';
import { take } from 'rxjs';

import { Topic } from '../../../../../core/interfaces/topic';
import { TopicService } from '../../../../../core/services/topic.service';
import { TopicMemberUserService, TopicMemberUser } from '../../../../../core/services/topic-member-user.service';
import { UserStore } from '../../../../../core/state/user.store';
import { DialogService } from '../../../../../shared/dialog/dialog.service';
import { ConfirmDialogComponent } from '../../../../../shared/components/confirm-dialog/confirm-dialog.component';
import { NotificationService } from '../../../../../core/services/notification.service';
import { InitialsComponent } from '../../../../../shared/components/initials/initials.component';
import { CosDropdownDirective } from '../../../../../shared/directives/cos-dropdown.directive';

@Component({
  selector: 'app-topic-member-user',
  standalone: true,
  imports: [
    RouterLink,
    TranslatePipe,
    UpperCasePipe,
    InitialsComponent,
    CosDropdownDirective,
    IconComponent
  ],
  templateUrl: './topic-member-user.component.html',
  styleUrls: ['./topic-member-user.component.scss'],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class TopicMemberUserComponent implements OnInit {
  topic = input.required<Topic>();
  member = input.required<TopicMemberUser>();
  fields = input<string[]>();
  withEmail = input<boolean>(true);
  memberChanged = output<void>();

  readonly topicService = inject(TopicService);
  private topicMemberUserService = inject(TopicMemberUserService);
  private userStore = inject(UserStore);
  private dialogService = inject(DialogService);
  private notificationService = inject(NotificationService);
  private router = inject(Router);
  private translate = inject(TranslateService);

  readonly userLevels = Object.values(this.topicService.LEVELS);

  readonly memberLevel = signal<string>('');

  ngOnInit() {
    this.memberLevel.set(this.member().level);
  }

  get currentLang(): string {
    return this.translate.currentLang() || 'en';
  }

  doUpdateMemberUser(level: string): void {
    if (level === this.memberLevel()) return;
    const prevLevel = this.memberLevel();
    this.memberLevel.set(level);
    this.topicMemberUserService
      .update(this.topic().id, this.member().userId || this.member().id, level)
      .pipe(take(1))
      .subscribe({
        next: () => this.memberChanged.emit(),
        error: (err: { error?: { status?: { message?: string } } }) => {
          this.memberLevel.set(prevLevel);
          this.notificationService.error(err?.error?.status?.message || 'MSG_ERROR_40000');
        }
      });
  }

  doDeleteMemberUser(): void {
    if (this.member().id === this.userStore.user()?.id) {
      this.doLeaveTopic();
      return;
    }
    this.dialogService
      .open(ConfirmDialogComponent, {
        data: {
          level: 'delete',
          heading: 'MODALS.TOPIC_MEMBER_USER_DELETE_CONFIRM_HEADING',
          description: 'MODALS.TOPIC_MEMBER_USER_DELETE_CONFIRM_TXT_ARE_YOU_SURE',
          confirmBtn: 'MODALS.TOPIC_MEMBER_USER_DELETE_CONFIRM_YES',
          closeBtn: 'MODALS.TOPIC_MEMBER_USER_DELETE_CONFIRM_NO',
        },
      })
      .afterClosed()
      .pipe(take(1))
      .subscribe((result) => {
        if (result === true) {
          if (!this.member().levelUser) {
            this.notificationService.error('COMPONENTS.TOPIC_MEMBER_USER.REMOVE_ERROR_MEMBER_VIA_GROUP');
            return;
          }
          this.topicMemberUserService
            .delete(this.topic().id, this.member().userId || this.member().id)
            .pipe(take(1))
            .subscribe({
              next: () => this.memberChanged.emit(),
              error: (err: { error?: { status?: { message?: string } } }) => {
                this.notificationService.error(err?.error?.status?.message || 'MSG_ERROR_40000');
              }
            });
        }
      });
  }

  doLeaveTopic(): void {
    this.dialogService
      .open(ConfirmDialogComponent, {
        data: {
          level: 'delete',
          heading: 'MODALS.TOPIC_MEMBER_USER_LEAVE_CONFIRM_HEADING',
          description: 'MODALS.TOPIC_MEMBER_USER_LEAVE_CONFIRM_TXT_ARE_YOU_SURE',
          points: ['MODALS.TOPIC_MEMBER_USER_LEAVE_CONFIRM_TXT_LEAVING_TOPIC_DESC'],
          confirmBtn: 'MODALS.TOPIC_MEMBER_USER_LEAVE_CONFIRM_BTN_YES',
          closeBtn: 'MODALS.TOPIC_MEMBER_USER_LEAVE_CONFIRM_BTN_NO',
        },
      })
      .afterClosed()
      .pipe(take(1))
      .subscribe((result) => {
        if (result === true) {
          const user = this.userStore.user();
          if (user) {
            this.topicMemberUserService
              .delete(this.topic().id, user.id)
              .pipe(take(1))
              .subscribe(() => {
                this.router.navigate([(this.translate.currentLang() || 'en'), 'my', 'topics']);
              });
          }
        }
      });
  }
}
