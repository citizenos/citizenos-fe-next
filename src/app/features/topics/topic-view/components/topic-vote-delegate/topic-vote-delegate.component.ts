import { Component, inject, signal, computed, ChangeDetectionStrategy } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { TranslatePipe, TranslateService } from '@ngx-translate/core';
import { of, take, map } from 'rxjs';
import { rxResource } from '@angular/core/rxjs-interop';
import { DIALOG_DATA } from '../../../../../shared/dialog/dialog-tokens';
import { DialogCloseDirective, DialogRef } from '../../../../../shared/dialog/dialog-ref';
import { InitialsComponent } from '../../../../../shared/components/initials/initials.component';
import { NotificationComponent } from '../../../../../shared/components/notification/notification.component';
import { TypeaheadComponent, TypeaheadItemDirective, TypeaheadItemData } from '../../../../../shared/components/typeahead/typeahead.component';
import { TopicMemberUserService, TopicMemberUser } from '../../../../../core/services/topic-member-user.service';
import { VoteDelegationService } from '../../../../../core/services/vote-delegation.service';
import { TopicService } from '../../../../../core/services/topic.service';
import { Topic } from '../../../../../core/interfaces/topic';
import { UserStore } from '../../../../../core/state/user.store';
import { NotificationService } from '../../../../../core/services/notification.service';

@Component({
  selector: 'app-topic-vote-delegate',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    TranslatePipe,
    FormsModule,
    DialogCloseDirective,
    InitialsComponent,
    NotificationComponent,
    TypeaheadComponent,
    TypeaheadItemDirective
  ],
  templateUrl: './topic-vote-delegate.component.html',
  styleUrls: ['./topic-vote-delegate.component.scss']
})
export class TopicVoteDelegateComponent {
  data = inject<{ topic: Topic }>(DIALOG_DATA);
  protected dialogRef = inject(DialogRef);
  private memberUserService = inject(TopicMemberUserService);
  private voteDelegationService = inject(VoteDelegationService);
  private topicService = inject(TopicService);
  private userStore = inject(UserStore);
  private notification = inject(NotificationService);
  private translate = inject(TranslateService);

  searchStr = signal('');
  delegateUser = signal<TopicMemberUser | null>(null);

  private searchResultsResource = rxResource({
    params: () => this.searchStr(),
    stream: ({ params: str }) => {
      if (!str || str.length < 2) return of([]);
      return this.memberUserService.query({ topicId: this.data.topic.id, search: str }).pipe(
        map(res => {
          const me = this.userStore.user();
          return (res.rows || []).filter((u: TopicMemberUser) => u.id !== me?.id);
        })
      );
    }
  });

  searchResults = computed(() => this.searchResultsResource.value() || []);

  onSearch(event: Event) {
    const val = (event.target as HTMLInputElement).value;
    this.onSearchTerm(val);
  }

  onSearchTerm(str: string) {
    this.notification.clear();
    this.searchStr.set(str || '');
  }

  addUser(member?: TopicMemberUser | TypeaheadItemData | null) {
    this.notification.clear();

    if (!member || !member.id) {
      this.notification.error('MSG_ERROR_POST_API_USERS_TOPICS_VOTES_DELEGATIONS_40002');
      this.searchStr.set('');
      return;
    }

    const user = member as TopicMemberUser;
    if (user.id && user !== this.delegateUser()) {
      this.delegateUser.set(user);
    }
    this.searchStr.set('');
  }

  selectUser(user: TopicMemberUser) {
    this.addUser(user);
  }

  removeDelegate() {
    this.delegateUser.set(null);
  }

  doRemoveDelegateUser() {
    this.removeDelegate();
  }

  save() {
    const user = this.delegateUser();
    const voteId = this.data.topic.voteId || this.data.topic.vote?.id;
    if (!user?.id || !voteId || !this.data.topic.id) return;
    this.voteDelegationService.save({
      topicId: this.data.topic.id,
      voteId,
      userId: user.id
    }).pipe(take(1)).subscribe({
      next: () => {
        this.notification.success(this.translate.instant('MODALS.TOPIC_VOTE_DELEGATE_SUCCESS', { userName: user.name }));
        this.topicService.reloadTopic();
        this.dialogRef.close(true);
      },
      error: () => this.notification.error('MSG_ERROR_POST_API_USERS_TOPICS_VOTES_DELEGATIONS_40002')
    });
  }

  doSaveDelegate() {
    this.save();
  }
}
