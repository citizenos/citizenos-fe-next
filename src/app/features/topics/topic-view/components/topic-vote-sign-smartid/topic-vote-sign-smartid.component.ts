import { Component, ChangeDetectionStrategy, inject, HostListener, signal, PLATFORM_ID, ViewEncapsulation, DestroyRef } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { isPlatformBrowser, UpperCasePipe } from '@angular/common';
import { ReactiveFormsModule, FormGroup, FormControl, Validators } from '@angular/forms';
import { TranslatePipe, TranslateService } from '@ngx-translate/core';
import { timer, exhaustMap, takeWhile, take, map, filter, Subscription } from 'rxjs';
import { DIALOG_DATA } from '../../../../../shared/dialog/dialog-tokens';
import { DialogCloseDirective, DialogRef } from '../../../../../shared/dialog/dialog-ref';
import { InputComponent } from '../../../../../shared/components/input/input.component';
import { TopicVoteService } from '../../../../../core/services/topic-vote.service';
import { TopicService } from '../../../../../core/services/topic.service';
import { NotificationService } from '../../../../../core/services/notification.service';
import { Topic, TopicVoteCast } from '../../../../../core/interfaces/topic';
import { NotificationComponent } from '../../../../../shared/components/notification/notification.component';

import { ButtonComponent } from '../../../../../shared/components/button/button.component';

@Component({
  selector: 'app-topic-vote-sign-smartid',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  encapsulation: ViewEncapsulation.None,
  imports: [TranslatePipe, ReactiveFormsModule, InputComponent, DialogCloseDirective, UpperCasePipe, NotificationComponent, ButtonComponent],
  templateUrl: './topic-vote-sign-smartid.component.html',
  styleUrls: ['./topic-vote-sign-smartid.component.scss']
})
export class TopicVoteSignSmartidComponent {
  data = inject<{ topic: Topic; options: TopicVoteCast['options'] }>(DIALOG_DATA);
  protected dialogRef = inject(DialogRef);
  private topicVoteService = inject(TopicVoteService);
  private platformId = inject(PLATFORM_ID);
  private topicService = inject(TopicService);
  private notification = inject(NotificationService);
  private translate = inject(TranslateService);
  private destroyRef = inject(DestroyRef);

  signForm = new FormGroup({
    pid: new FormControl('', [Validators.required, Validators.pattern(/^[0-9]{11}$/)]),
    countryCode: new FormControl('EE', [Validators.required, Validators.pattern(/^[A-Z]{2}$/)])
  });

  isLoading = signal(false);
  challengeID = signal<string | null>(null);
  wWidth = signal(isPlatformBrowser(this.platformId) ? window.innerWidth : 1280);
  private pollSubscription?: Subscription;

  @HostListener('window:resize')
  onResize() {
    if (isPlatformBrowser(this.platformId)) {
      this.wWidth.set(window.innerWidth);
    }
  }

  doSignWithSmartId() {
    if (this.signForm.invalid || this.isLoading() || this.challengeID()) return;
    const voteId = this.data.topic.voteId || this.data.topic.vote?.id;
    if (!voteId) return;
    this.isLoading.set(true);
    const userVote = {
      voteId,
      topicId: this.data.topic.id,
      options: this.data.options,
      pid: this.signForm.value.pid,
      countryCode: this.signForm.value.countryCode
    };
    this.topicVoteService.cast(userVote).pipe(take(1)).subscribe({
      next: (result: { challengeID?: string; token?: string }) => {
        this.isLoading.set(false);
        if (result.challengeID && result.token) {
          this.challengeID.set(result.challengeID);
          this.pollSmartIdStatus(result.token);
        }
      },
      error: (err: unknown) => {
        this.isLoading.set(false);
        const message = (err as { error?: { status?: { message?: string } } })?.error?.status?.message;
        if (message) {
          this.notification.showRaw('error', message);
        }
      }
    });
  }

  private pollSmartIdStatus(token: string) {
    const voteId = this.data.topic.voteId || this.data.topic.vote?.id;
    if (!voteId) return;
    this.pollSubscription?.unsubscribe();
    this.isLoading.set(true);
    this.pollSubscription = timer(500, 1000).pipe(
      exhaustMap(() => this.topicVoteService.status({ topicId: this.data.topic.id, voteId, token })),
      takeWhile((res) => res?.status?.code === 20001, true),
      filter((res) => res?.status?.code !== 20001),
      map((res) => res?.data || {}),
      takeUntilDestroyed(this.destroyRef)
    ).subscribe({
      next: () => {
        this.isLoading.set(false);
        this.challengeID.set(null);
        this.topicService.reloadTopic();
        this.notification.success('VIEWS.TOPICS_TOPICID.MSG_VOTE_REGISTERED');
        this.dialogRef.close(true);
      },
      error: (err: unknown) => {
        this.isLoading.set(false);
        this.challengeID.set(null);
        const message = (err as { error?: { status?: { message?: string } } })?.error?.status?.message;
        if (message) {
          this.notification.showRaw('error', message);
        }
      }
    });
  }

  getOptionValueText(option: string): string {
    if (!option) return '';
    const key = `VIEWS.TOPICS_TOPICID.VOTE_LBL_OPTION_${option}`.toUpperCase();
    const val = this.translate.instant(key);
    return val.indexOf('VIEWS.TOPICS_TOPICID.VOTE_LBL_OPTION_') === -1 ? val : option;
  }
}
