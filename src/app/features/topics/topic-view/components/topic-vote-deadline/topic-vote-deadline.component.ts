import { Component, inject, signal, ChangeDetectionStrategy } from '@angular/core';
import { Topic, TopicVote } from '../../../../../core/interfaces/topic';
import { TranslatePipe } from '@ngx-translate/core';
import { take } from 'rxjs';
import { DIALOG_DATA } from '../../../../../shared/dialog/dialog-tokens';
import { DialogCloseDirective, DialogRef } from '../../../../../shared/dialog/dialog-ref';
import { DeadlinePickerComponent } from '../../../../../shared/components/deadline-picker/deadline-picker.component';
import { TopicVoteService } from '../../../../../core/services/topic-vote.service';
import { TopicService } from '../../../../../core/services/topic.service';
import { NotificationService } from '../../../../../core/services/notification.service';
import { VoteWithOptions } from '../../../../../core/interfaces/vote';

import { ButtonComponent } from '../../../../../shared/components/button/button.component';

@Component({
  selector: 'app-topic-vote-deadline',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [TranslatePipe, DialogCloseDirective, DeadlinePickerComponent, ButtonComponent],
  templateUrl: './topic-vote-deadline.component.html'
})
export class TopicVoteDeadlineComponent {
  data = inject<{ vote: TopicVote; topic: Topic }>(DIALOG_DATA);
  private dialogRef = inject(DialogRef);
  private topicVoteService = inject(TopicVoteService);
  private topicService = inject(TopicService);
  private notification = inject(NotificationService);

  isNew = !this.data.vote.endsAt;
  deadline = signal<Date | null>(this.data.vote.endsAt ? new Date(this.data.vote.endsAt) : null);
  reminderTime = signal<Date | null>(this.data.vote.reminderTime ? new Date(this.data.vote.reminderTime) : null);

  onDeadlineChange(date: Date | null) {
    this.deadline.set(date);
  }

  onReminderChange(date: Date | null) {
    this.reminderTime.set(date);
  }

  save() {
    const voteId = this.data.vote.id || this.data.topic.voteId;
    if (!voteId || !this.data.topic.id) return;
    const vote: TopicVote & { topicId: string } = { ...this.data.vote, id: voteId, topicId: this.data.topic.id };
    if (this.data.vote.question === null) delete vote.question;
    const deadline = this.deadline();
    if (deadline) {
      vote.endsAt = deadline;
    }
    vote.reminderTime = this.reminderTime();
    this.topicVoteService.update(vote as Partial<VoteWithOptions> & { topicId: string })
      .pipe(take(1))
      .subscribe({
        next: () => {
          this.topicService.reloadTopic();
          this.dialogRef.close();
        },
        error: (err) => {
          const errors = err?.errors || {};
          Object.values(errors).forEach((msg) => {
            if (typeof msg === 'string') this.notification.error(msg);
          });
        }
      });
  }
}
