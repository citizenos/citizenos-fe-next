import { Component, ChangeDetectionStrategy, inject, HostListener, signal, PLATFORM_ID, ViewEncapsulation, DestroyRef } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ReactiveFormsModule, FormGroup, FormControl, Validators } from '@angular/forms';
import { TranslatePipe, TranslateService } from '@ngx-translate/core';
import { timer, exhaustMap, takeWhile, take, map, catchError, of, filter, Subscription } from 'rxjs';
import { isPlatformBrowser, UpperCasePipe } from '@angular/common';
import { DIALOG_DATA } from '../../../../../shared/dialog/dialog-tokens';
import { DialogCloseDirective, DialogRef } from '../../../../../shared/dialog/dialog-ref';
import { InputComponent } from '../../../../../shared/components/input/input.component';
import { TopicVoteService } from '../../../../../core/services/topic-vote.service';
import { TopicService } from '../../../../../core/services/topic.service';
import { NotificationService } from '../../../../../core/services/notification.service';
import { Topic, TopicVoteCast } from '../../../../../core/interfaces/topic';
import { NotificationComponent } from '../../../../../shared/components/notification/notification.component';
import { loadExternalScript } from '../../../../../core/utils/script-loader';

declare let hwcrypto: {
  getCertificate: (options: Record<string, unknown>) => Promise<{ hex: string }>;
  sign: (certificate: { hex: string }, data: { hex: string; type: string }, options: Record<string, unknown>) => Promise<{ hex: string }>;
  NO_CERTIFICATES: string;
  USER_CANCEL: string;
  NO_IMPLEMENTATION: string;
  INVALID_ARGUMENT: string;
  NOT_ALLOWED: string;
  TECHNICAL_ERROR: string;
};

import { ButtonComponent } from '../../../../../shared/components/button/button.component';

@Component({
  selector: 'app-topic-vote-sign-esteid',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  encapsulation: ViewEncapsulation.None,
  imports: [TranslatePipe, ReactiveFormsModule, InputComponent, DialogCloseDirective, UpperCasePipe, NotificationComponent, ButtonComponent],
  templateUrl: './topic-vote-sign-esteid.component.html',
  styleUrls: ['./topic-vote-sign-esteid.component.scss']
})
export class TopicVoteSignEsteidComponent {
  data = inject<{ topic: Topic; options: TopicVoteCast['options'] }>(DIALOG_DATA);
  protected dialogRef = inject(DialogRef);
  private topicVoteService = inject(TopicVoteService);
  private topicService = inject(TopicService);
  private notification = inject(NotificationService);
  private platformId = inject(PLATFORM_ID);
  private translate = inject(TranslateService);
  private destroyRef = inject(DestroyRef);

  mobiilIdForm = new FormGroup({
    pid: new FormControl('', [Validators.required, Validators.pattern(/^[0-9]{11}$/)]),
    phoneNumber: new FormControl('', [Validators.required, Validators.pattern(/^\+?[0-9\s-]{7,}$/)])
  });

  isLoading = signal(false);
  isLoadingIdCard = signal(false);
  challengeID = signal<string | null>(null);
  wWidth = signal(isPlatformBrowser(this.platformId) ? window.innerWidth : 1280);
  private pollSubscription?: Subscription;

  @HostListener('window:resize')
  onResize() {
    if (isPlatformBrowser(this.platformId)) {
      this.wWidth.set(window.innerWidth);
    }
  }

  doSignWithMobile() {
    if (this.mobiilIdForm.invalid || this.isLoading() || this.isLoadingIdCard() || this.challengeID()) return;
    this.isLoading.set(true);
    let phone = this.mobiilIdForm.value.phoneNumber || '';
    if (!phone.startsWith('+')) phone = '+' + phone;
    const userVote = {
      voteId: this.data.topic.voteId || undefined,
      topicId: this.data.topic.id,
      options: this.data.options,
      pid: this.mobiilIdForm.value.pid,
      phoneNumber: phone,
      certificate: null
    };
    this.topicVoteService.cast(userVote).pipe(take(1), catchError((err: unknown) => {
      this.isLoading.set(false);
      const message = (err as { error?: { status?: { message?: string } } })?.error?.status?.message;
      if (message) {
        this.notification.showRaw('error', message);
      }
      return of(null);
    })).subscribe((result: { challengeID?: string; token?: string } | null) => {
      this.isLoading.set(false);
      if (!result) return;
      if (result.challengeID && result.token) {
        this.challengeID.set(result.challengeID);
        this.pollMobileStatus(result.token);
      }
    });
  }

  doSignWithCard() {
    if (this.isLoading() || this.isLoadingIdCard()) return;
    this.isLoadingIdCard.set(true);
    if (typeof hwcrypto === 'undefined') {
      loadExternalScript('assets/libs/hwcrypto-js.js')
        .then(() => {
          if (typeof hwcrypto !== 'undefined') {
            this.executeSignWithCard();
          } else {
            this.isLoadingIdCard.set(false);
            this.notification.error('MSG_ERROR_HWCRYPTO_TECHNICAL_ERROR');
          }
        })
        .catch(() => {
          this.isLoadingIdCard.set(false);
          this.notification.error('MSG_ERROR_HWCRYPTO_TECHNICAL_ERROR');
        });
      return;
    }
    this.executeSignWithCard();
  }

  private executeSignWithCard() {
    hwcrypto.getCertificate({}).then((certificate: { hex: string }) => {
      const userVote = {
        voteId: this.data.topic.voteId || undefined,
        topicId: this.data.topic.id,
        options: this.data.options,
        certificate: certificate.hex
      };
      this.topicVoteService.cast(userVote).pipe(take(1)).subscribe({
        next: async (voteResponse: { signedInfoDigest?: string; token?: string; signedInfoHashType?: string }) => {
          if (voteResponse?.signedInfoDigest && voteResponse?.token && voteResponse?.signedInfoHashType) {
            try {
              const signature = await hwcrypto.sign(certificate, { hex: voteResponse.signedInfoDigest, type: voteResponse.signedInfoHashType }, {});
              this.topicVoteService.sign({
                id: this.data.topic.voteId || undefined,
                topicId: this.data.topic.id,
                signatureValue: signature.hex,
                token: voteResponse.token
              }).pipe(take(1)).subscribe({
                next: () => {
                  this.isLoadingIdCard.set(false);
                  this.topicService.reloadTopic();
                  this.notification.success('VIEWS.TOPICS_TOPICID.MSG_VOTE_REGISTERED');
                  this.dialogRef.close(true);
                },
                error: () => this.isLoadingIdCard.set(false)
              });
            } catch (err: unknown) {
              this.isLoadingIdCard.set(false);
              this.notification.error(this.hwCryptoErrorToTranslationKey(err));
            }
          } else {
            this.isLoadingIdCard.set(false);
          }
        },
        error: () => {
          this.isLoadingIdCard.set(false);
        }
      });
    }, (err: Error | { status?: { message?: string } }) => {
      this.isLoading.set(false);
      this.isLoadingIdCard.set(false);
      this.challengeID.set(null);
      let msg = 'MSG_ERROR_DEFAULT';
      if (err instanceof Error) {
        msg = this.hwCryptoErrorToTranslationKey(err);
      } else if (err?.status?.message) {
        msg = err.status.message;
      }
      this.notification.error(msg);
    });
  }

  private pollMobileStatus(token: string) {
    this.pollSubscription?.unsubscribe();
    this.isLoading.set(true);
    this.pollSubscription = timer(500, 1000).pipe(
      exhaustMap(() => this.topicVoteService.status({ topicId: this.data.topic.id, voteId: this.data.topic.voteId!, token })),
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

  private hwCryptoErrorToTranslationKey(err: unknown) {
    const errorKeyPrefix = 'MSG_ERROR_HWCRYPTO_';
    const errorMsg = err instanceof Error ? err.message : (err as { message?: string })?.message || '';
    switch (errorMsg) {
      case hwcrypto.NO_CERTIFICATES:
      case hwcrypto.USER_CANCEL:
      case hwcrypto.NO_IMPLEMENTATION:
        return errorKeyPrefix + errorMsg.toUpperCase();
      case hwcrypto.INVALID_ARGUMENT:
      case hwcrypto.NOT_ALLOWED:
      case hwcrypto.TECHNICAL_ERROR:
        console.error(errorMsg, 'Technical error from HWCrypto library', err);
        return errorKeyPrefix + 'TECHNICAL_ERROR';
      default:
        console.error(errorMsg, 'Unknown error from HWCrypto library', err);
        return errorKeyPrefix + 'TECHNICAL_ERROR';
    }
  }

  getOptionValueText(option: string): string {
    if (!option) return '';
    const key = `VIEWS.TOPICS_TOPICID.VOTE_LBL_OPTION_${option}`.toUpperCase();
    const val = this.translate.instant(key);
    return val.indexOf('VIEWS.TOPICS_TOPICID.VOTE_LBL_OPTION_') === -1 ? val : option;
  }
}
