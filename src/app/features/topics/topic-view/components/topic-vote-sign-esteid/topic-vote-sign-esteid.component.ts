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
import { ButtonComponent } from '../../../../../shared/components/button/button.component';

function base64ToHex(base64: string): string {
  const binary = atob(base64);
  let hex = '';
  for (let i = 0; i < binary.length; i++) {
    hex += binary.charCodeAt(i).toString(16).padStart(2, '0');
  }
  return hex;
}

function hexToBase64(hex: string): string {
  const cleanHex = hex.trim();
  let binary = '';
  for (let i = 0; i < cleanHex.length; i += 2) {
    binary += String.fromCharCode(parseInt(cleanHex.slice(i, i + 2), 16));
  }
  return btoa(binary);
}

function normalizeWebEidHashAlgorithm(hashType: string): 'SHA-256' | 'SHA-384' | 'SHA-512' {
  const normalized = hashType.toUpperCase().replace(/[^A-Z0-9]/g, '');
  if (normalized === 'SHA384') return 'SHA-384';
  if (normalized === 'SHA512') return 'SHA-512';
  return 'SHA-256';
}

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
    const voteId = this.data.topic.voteId || this.data.topic.vote?.id;
    if (!voteId) return;
    this.isLoading.set(true);
    let phone = this.mobiilIdForm.value.phoneNumber || '';
    if (!phone.startsWith('+')) phone = '+' + phone;
    const userVote = {
      voteId,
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
    void this.executeSignWithCard();
  }

  private async executeSignWithCard() {
    const voteId = this.data.topic.voteId || this.data.topic.vote?.id;
    if (!voteId) {
      this.isLoadingIdCard.set(false);
      return;
    }
    const lang = this.translate.currentLang() || 'en';
    try {
      const { getSigningCertificate, sign } = await import('@web-eid/web-eid-library/web-eid');
      const { certificate } = await getSigningCertificate({ lang });
      const userVote = {
        voteId,
        topicId: this.data.topic.id,
        options: this.data.options,
        certificate: base64ToHex(certificate)
      };
      this.topicVoteService.cast(userVote).pipe(take(1)).subscribe({
        next: async (voteResponse: { signedInfoDigest?: string; token?: string; signedInfoHashType?: string }) => {
          if (voteResponse?.signedInfoDigest && voteResponse?.token && voteResponse?.signedInfoHashType) {
            try {
              const hashAlgorithm = normalizeWebEidHashAlgorithm(voteResponse.signedInfoHashType);
              const { signature } = await sign(
                certificate,
                hexToBase64(voteResponse.signedInfoDigest),
                hashAlgorithm,
                { lang }
              );
              this.topicVoteService.sign({
                id: voteId,
                topicId: this.data.topic.id,
                signatureValue: base64ToHex(signature),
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
              this.notification.error(this.webEidErrorToTranslationKey(err));
            }
          } else {
            this.isLoadingIdCard.set(false);
          }
        },
        error: () => {
          this.isLoadingIdCard.set(false);
        }
      });
    } catch (err: unknown) {
      this.isLoading.set(false);
      this.isLoadingIdCard.set(false);
      this.challengeID.set(null);
      const apiMessage = (err as { status?: { message?: string } })?.status?.message;
      if (apiMessage) {
        this.notification.showRaw('error', apiMessage);
      } else {
        this.notification.error(this.webEidErrorToTranslationKey(err));
      }
    }
  }

  private pollMobileStatus(token: string) {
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

  private webEidErrorToTranslationKey(err: unknown): string {
    const code = (err as { code?: string; message?: string })?.code || (err instanceof Error ? err.message : '');
    switch (code) {
      case 'ERR_WEBEID_USER_CANCELLED':
        return 'MSG_ERROR_HWCRYPTO_USER_CANCEL';
      case 'ERR_WEBEID_EXTENSION_UNAVAILABLE':
      case 'ERR_WEBEID_NATIVE_UNAVAILABLE':
        return 'MSG_ERROR_HWCRYPTO_NO_IMPLEMENTATION';
      case 'ERR_WEBEID_NO_CERTIFICATES':
        return 'MSG_ERROR_HWCRYPTO_NO_CERTIFICATES';
      default:
        console.error(code, 'Error from Web-eID library', err);
        return 'MSG_ERROR_HWCRYPTO_TECHNICAL_ERROR';
    }
  }

  getOptionValueText(option: string): string {
    if (!option) return '';
    const key = `VIEWS.TOPICS_TOPICID.VOTE_LBL_OPTION_${option}`.toUpperCase();
    const val = this.translate.instant(key);
    return val.indexOf('VIEWS.TOPICS_TOPICID.VOTE_LBL_OPTION_') === -1 ? val : option;
  }
}
