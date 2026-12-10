import { Component, inject, signal, computed, output, ChangeDetectionStrategy, effect, model } from '@angular/core';
import { Location } from '@angular/common';
import { TranslatePipe, TranslateService } from '@ngx-translate/core';
import { Router } from '@angular/router';
import { take } from 'rxjs';
import { IdeaComment } from '../../../../../core/interfaces/ideation';
import { TopicIdeationService } from '../../../../../core/services/topic-ideation.service';
import { UserStore } from '../../../../../core/state/user.store';
import { NotificationService } from '../../../../../core/services/notification.service';
import { MarkdownDirective } from '../../../../../shared/directives/markdown.directive';

@Component({
  selector: 'app-idea-reply-form',
  standalone: true,
  imports: [
    TranslatePipe,
    MarkdownDirective
  ],
  templateUrl: './idea-reply-form.component.html',
  styleUrls: ['./idea-reply-form.component.scss'],
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class IdeaReplyFormComponent {
  // Inputs as signals
  argument = model<IdeaComment | null>(null);
  topicId = model<string>('');
  ideationId = model<string>('');
  ideaId = model<string>('');
  editMode = model<boolean>(false);

  // Outputs
  showReplyChange = output<boolean>();
  showRepliesChange = output<boolean>();

  private ideationService = inject(TopicIdeationService);
  public userStore = inject(UserStore);
  private notification = inject(NotificationService);
  private router = inject(Router);
  private location = inject(Location);
  private translate = inject(TranslateService);

  COMMENT_TYPES_MAXLENGTH = this.ideationService.COMMENT_TYPES_MAXLENGTH || { reply: 2048 };

  replyText = signal('');
  isSubmitting = signal(false);
  errors = signal<Record<string, string[]>>({});

  isValid = computed(() => {
    const raw = this.replyText();
    return raw.trim().length > 0 && raw.length <= (this.COMMENT_TYPES_MAXLENGTH?.reply || 2048);
  });

  constructor() {
    effect(() => {
      const arg = this.argument();
      if (this.editMode() && arg) {
        this.replyText.set(arg.text || '');
      }
    });
  }

  onTextChange(value: string) {
    this.replyText.set(value);
    if (value.trim().length > 0 && this.errors()['text']) {
      this.errors.set({});
    }
  }

  onTextareaInput(event: Event) {
    const val = (event.target as HTMLTextAreaElement)?.value ?? '';
    this.onTextChange(val);
  }

  private getParentVersion(arg: IdeaComment | null): number {
    if (!arg?.edits) return 0;
    const len = Array.isArray(arg.edits) ? arg.edits.length : Object.keys(arg.edits).length;
    return Math.max(0, len - 1);
  }

  private updateReplyUrl(replyId: string) {
    if (this.router.url.includes('/ideas/')) {
      const url = this.router.serializeUrl(
        this.router.createUrlTree(
          ['/', this.translate.currentLang() || 'en', 'topics', this.topicId(), 'ideation', this.ideationId(), 'ideas', this.ideaId()],
          { queryParams: { replyId } }
        )
      );
      this.location.replaceState(url);
    }
  }

  private handleSaveError(err: unknown) {
    this.isSubmitting.set(false);
    const e = err as {
      error?: {
        data?: { errors?: Record<string, string | string[]> };
        errors?: Record<string, string | string[]>;
        status?: { message?: string };
      };
      errors?: Record<string, string | string[]>;
    };
    const rawErrors = e?.error?.data?.errors || e?.error?.errors || e?.errors;
    if (rawErrors && typeof rawErrors === 'object') {
      const normalized: Record<string, string[]> = {};
      for (const [k, v] of Object.entries(rawErrors)) {
        normalized[k] = Array.isArray(v) ? v : [String(v)];
      }
      this.errors.set(normalized);
    } else {
      this.errors.set({});
      const statusMsg = e?.error?.status?.message;
      if (statusMsg) {
        this.notification.showRaw('error', statusMsg);
      } else {
        this.notification.error('MSG_ERROR_POST');
      }
    }
  }

  save() {
    if (this.isSubmitting()) return;

    const text = this.replyText();
    if (!text.trim().length) {
      this.errors.set({ text: ['COMPONENTS.IDEA_REPLY_FORM.ERROR_NO_TEXT'] });
      return;
    }
    if (text.length > (this.COMMENT_TYPES_MAXLENGTH?.reply || 2048)) {
      return;
    }

    const baseData = {
      text,
      topicId: this.topicId(),
      ideationId: this.ideationId(),
      ideaId: this.ideaId()
    };

    const argument = this.argument();
    this.errors.set({});
    this.isSubmitting.set(true);

    if (this.editMode()) {
      if (!argument) {
        this.isSubmitting.set(false);
        return;
      }
      this.ideationService.updateIdeaComment({
        ...baseData,
        commentId: argument.id,
        type: argument.type || 'reply'
      }).pipe(take(1)).subscribe({
        next: (comment) => {
          this.isSubmitting.set(false);
          this.notification.success('COMPONENTS.IDEA_REPLY_FORM.MSG_SUCCESS');
          this.showRepliesChange.emit(true);
          this.close();
          const replyId = comment?.id || argument.id;
          this.updateReplyUrl(replyId);
        },
        error: (err) => this.handleSaveError(err)
      });
    } else {
      const saveParams = {
        ...baseData,
        type: 'reply',
        parentId: argument?.id,
        parentVersion: this.getParentVersion(argument)
      };
      this.ideationService.saveIdeaComment(saveParams).pipe(take(1)).subscribe({
        next: (comment) => {
          this.isSubmitting.set(false);
          this.replyText.set('');
          this.notification.success('COMPONENTS.IDEA_REPLY_FORM.MSG_SUCCESS');
          this.showRepliesChange.emit(true);
          this.close();
          if (comment?.id) {
            this.updateReplyUrl(`${comment.id}_v0`);
          }
        },
        error: (err) => this.handleSaveError(err)
      });
    }
  }

  close() {
    this.showReplyChange.emit(false);
  }
}
