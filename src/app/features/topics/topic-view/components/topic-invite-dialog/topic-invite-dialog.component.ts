import { Component, ChangeDetectionStrategy, inject, signal, OnInit, DestroyRef } from '@angular/core';
import { TranslatePipe, TranslateService } from '@ngx-translate/core';
import { UpperCasePipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { of, take, map, catchError } from 'rxjs';
import { isValidEmail as isEmail } from '../../../../../core/utils/validation';

import { Topic } from '../../../../../core/interfaces/topic';
import { TopicService } from '../../../../../core/services/topic.service';
import { TopicInviteUserService } from '../../../../../core/services/topic-invite-user.service';
import { SearchService } from '../../../../../core/services/search.service';
import { NotificationService } from '../../../../../core/services/notification.service';
import { DIALOG_DATA } from '../../../../../shared/dialog/dialog-tokens';
import { DialogRef, DialogCloseDirective } from '../../../../../shared/dialog/dialog-ref';

import { IconComponent } from '../../../../../shared/components/icon/icon.component';
import { ButtonComponent } from '../../../../../shared/components/button/button.component';
import { DropdownComponent } from '../../../../../shared/components/dropdown/dropdown.component';
import { TooltipComponent } from '../../../../../shared/components/tooltip/tooltip.component';
import { TopicShareComponent } from '../topic-share/topic-share.component';
import { InitialsComponent } from '../../../../../shared/components/initials/initials.component';

export interface TopicInviteDialogData {
  topic: Topic;
  allowedLevels?: string[];
  tab?: 'invite' | 'share';
}

interface InviteMember {
  id: string;
  name: string;
  email?: string;
  level?: string;
  imageUrl?: string;
  company?: string;
}

@Component({
  selector: 'app-topic-invite-dialog',
  standalone: true,
  imports: [
    TranslatePipe,
    FormsModule,
    UpperCasePipe,
    IconComponent,
    ButtonComponent,
    DropdownComponent,
    TooltipComponent,
    DialogCloseDirective,
    TopicShareComponent,
    InitialsComponent
  ],
  templateUrl: './topic-invite-dialog.component.html',
  styleUrls: ['./topic-invite-dialog.component.scss'],
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class TopicInviteDialogComponent implements OnInit {
  data = inject<TopicInviteDialogData>(DIALOG_DATA);
  private dialogRef = inject(DialogRef<TopicInviteDialogComponent>);
  private topicService = inject(TopicService);
  private topicInviteUserService = inject(TopicInviteUserService);
  private searchService = inject(SearchService);
  private notificationService = inject(NotificationService);
  private translate = inject(TranslateService);
  private destroyRef = inject(DestroyRef);

  topic = signal<Topic>(this.data.topic);
  activeTab = signal<'invite' | 'share'>(this.data.tab || 'invite');
  
  searchString = signal('');
  searchResults = signal<InviteMember[]>([]);
  selectedMembers = signal<InviteMember[]>([]);
  invalidEmails = signal<string[]>([]);
  inviteMessage = signal('');
  
  allowedLevels = signal<string[]>(this.data.allowedLevels || Object.keys(this.topicService.LEVELS));
  readonly LEVELS = Object.keys(this.topicService.LEVELS);
  globalLevel = signal<string>(this.allowedLevels()[0]);

  maxUsers = 550;
  private EMAIL_SEPARATOR_REGEXP = /[;,\s]/ig;

  ngOnInit() {
    if (!this.canInvite()) {
      this.activeTab.set('share');
    }
  }

  canInvite() {
    return this.topicService.canDelete(this.topic());
  }

  onSearchChange(str: string) {
    this.searchString.set(str);
    if (str && str.length >= 2) {
      this.searchService.searchUsers(str)
        .pipe(
          takeUntilDestroyed(this.destroyRef),
          map(res => {
            const results = res?.results?.public?.users;
            if (results?.count === 0 && isEmail(str)) {
              return [{ email: str, name: str, id: str }];
            }
            return results?.rows || [];
          }),
          catchError(() => of([]))
        )
        .subscribe(results => {
          if (this.searchString() === str) {
            this.searchResults.set(results as InviteMember[]);
          }
        });
    } else {
      this.searchResults.set([]);
    }
  }

  addMember(member: InviteMember) {
    if (this.selectedMembers().length >= this.maxUsers) {
      this.notificationService.error('MSG_ERROR_INVITE_MEMBER_COUNT_OVER_LIMIT');
      return;
    }

    // Check for duplicates
    if (this.selectedMembers().find(m => m.id === member.id || m.email === member.email)) {
      this.searchString.set('');
      this.searchResults.set([]);
      return;
    }

    const memberToAdd = {
      ...member,
      level: this.globalLevel()
    };

    this.selectedMembers.update(members => [...members, memberToAdd]);
    this.searchString.set('');
    this.searchResults.set([]);
  }

  isEmailValid(email: string): boolean {
    return isEmail((email || '').trim());
  }

  updateInvalidEmail(email: string, index: number) {
    this.invalidEmails.update(list => list.map((item, i) => i === index ? email : item));
  }

  addCorrectedEmail(email: string, index: number) {
    const trimmed = (email || '').trim();
    if (isEmail(trimmed)) {
      if (!this.selectedMembers().find(m => m.email === trimmed || m.id === trimmed)) {
        this.selectedMembers.update(members => [...members, {
          id: trimmed,
          name: trimmed,
          email: trimmed,
          level: this.globalLevel()
        }]);
      }
      this.invalidEmails.update(list => list.filter((_, i) => i !== index));
    } else {
      this.updateInvalidEmail(email, index);
    }
  }

  removeInvalidEmail(index: number) {
    this.invalidEmails.update(list => list.filter((_, i) => i !== index));
  }

  addMembersFromInput() {
    const input = this.searchString();
    if (!input) return;

    const emails = input.replace(this.EMAIL_SEPARATOR_REGEXP, ',').split(',');
    const validEmails: InviteMember[] = [];
    const invalid: string[] = [];

    emails.forEach(email => {
      const trimmed = email.trim();
      if (!trimmed) return;
      if (isEmail(trimmed)) {
        if (!this.selectedMembers().find(m => m.email === trimmed || m.id === trimmed)) {
          validEmails.push({
            id: trimmed,
            name: trimmed,
            email: trimmed,
            level: this.globalLevel()
          });
        }
      } else {
        invalid.push(trimmed);
      }
    });

    if (validEmails.length) {
      this.selectedMembers.update(members => [...members, ...validEmails]);
    }
    if (invalid.length) {
      this.invalidEmails.update(list => [...list, ...invalid]);
    }
    if (validEmails.length || invalid.length) {
      this.searchString.set('');
      this.searchResults.set([]);
    }
  }

  removeMember(member: InviteMember) {
    this.selectedMembers.update(members => members.filter(m => m !== member));
  }

  updateMemberLevel(member: InviteMember, level: string) {
    this.selectedMembers.update(members => members.map(m => m === member ? { ...m, level } : m));
  }

  updateAllLevels(level: string) {
    this.globalLevel.set(level);
    this.selectedMembers.update(members => members.map(m => ({ ...m, level })));
  }

  isSubmitting = signal(false);

  doInvite() {
    if (this.isSubmitting()) return;

    const remainingInvalid: string[] = [];
    this.invalidEmails().forEach(raw => {
      const trimmed = (raw || '').trim();
      if (isEmail(trimmed)) {
        if (!this.selectedMembers().find(m => m.email === trimmed || m.id === trimmed)) {
          this.selectedMembers.update(members => [...members, {
            id: trimmed,
            name: trimmed,
            email: trimmed,
            level: this.globalLevel()
          }]);
        }
      } else if (trimmed) {
        remainingInvalid.push(raw);
      }
    });
    this.invalidEmails.set(remainingInvalid);
    if (this.searchString().trim()) {
      this.addMembersFromInput();
    }

    if (this.selectedMembers().length === 0) {
      if (this.invalidEmails().length) {
        this.notificationService.error('COMPONENTS.TOPIC_INVITE_EDITORS.INVALID_EMAILS_HEADER');
      }
      return;
    }

    this.isSubmitting.set(true);
    const invites = this.selectedMembers().map(member => ({
      userId: member.id,
      email: member.email,
      level: member.level,
      inviteMessage: this.inviteMessage()
    }));

    this.topicInviteUserService.save(this.topic().id, invites)
      .pipe(take(1))
      .subscribe({
        next: () => {
          this.isSubmitting.set(false);
          this.notificationService.success('COMPONENTS.TOPIC_INVITE.MSG_INVITES_SENT');
          this.dialogRef.close(true);
        },
        error: (err) => {
          this.isSubmitting.set(false);
          console.error('Failed to send invites', err);
          const msg = err?.status === 429
            ? 'MSG_ERROR_TOO_MANY_REQUESTS'
            : (err?.error?.errors?.[0]?.message || 'MSG_ERROR_INVITE_SEND_FAILED');
          this.notificationService.error(msg);
        }
      });
  }

  close() {
    this.dialogRef.close();
  }
}
