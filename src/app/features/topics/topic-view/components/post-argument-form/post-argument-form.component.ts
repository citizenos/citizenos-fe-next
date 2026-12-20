import {
  Component, input, output, signal, inject, ChangeDetectionStrategy, OnInit, model
} from '@angular/core';
import { FormsModule } from '@angular/forms';
import { TranslatePipe, TranslateDirective, TranslateService } from '@ngx-translate/core';
import { take } from 'rxjs';
import { Argument } from '../../../../../core/interfaces/discussion';
import { Router } from '@angular/router';
import { TopicArgumentService } from '../../../../../core/services/topic-argument.service';
import { NotificationService } from '../../../../../core/services/notification.service';
import { UserStore } from '../../../../../core/state/user.store';
import { AuthDialogService } from '../../../../../core/services/auth-dialog.service';
import { InputComponent } from '../../../../../shared/components/input/input.component';
import { IconComponent } from '../../../../../shared/components/icon/icon.component';
import { MarkdownDirective } from '../../../../../shared/directives/markdown.directive';

@Component({
  selector: 'cos-post-argument-form',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [FormsModule, TranslatePipe, TranslateDirective, InputComponent, IconComponent, MarkdownDirective],
  templateUrl: './post-argument-form.component.html',
  styleUrls: ['./post-argument-form.component.scss']
})
export class PostArgumentFormComponent implements OnInit {
  topicId = input.required<string>();
  discussionId = input.required<string>();
  isOpen = model<boolean>(false);
  posted = output<void>();

  argumentService = inject(TopicArgumentService);
  private notification = inject(NotificationService);
  private router = inject(Router);
  private translate = inject(TranslateService);
  private authDialog = inject(AuthDialogService);
  userStore = inject(UserStore);

  types = ['pro', 'con', 'poi'];
  argumentType = signal<string>('pro');
  subject = signal('');
  text = signal('');
  subjectTouched = signal(false);
  textTouched = signal(false);
  errors = signal<string | null>(null);
  focusArgumentSubject = signal<boolean>(false);
  isLoading = signal(false);

  ARGUMENT_SUBJECT_MAXLENGTH = this.argumentService.ARGUMENT_SUBJECT_MAXLENGTH;

  ngOnInit() {
    this.argumentService.setParam('topicId', this.topicId());
    this.argumentService.setParam('discussionId', this.discussionId());
  }

  argumentMaxLength() {
    return (this.argumentService.ARGUMENT_TYPES_MAXLENGTH as Record<string, number>)[this.argumentType()] || this.argumentService.ARGUMENT_TYPES_MAXLENGTH.pro;
  }

  openAddArgument() {
    if (!this.userStore.isAuthenticated()) {
      const dialogRef = this.authDialog.openLogin(this.router.url);
      dialogRef.afterClosed().pipe(take(1)).subscribe((success) => {
        if (success || this.userStore.isAuthenticated()) {
          this.isOpen.set(true);
        }
      });
      return;
    }
    this.isOpen.set(true);
  }

  close() {
    this.isOpen.set(false);
  }

  clear() {
    this.subject.set('');
    this.text.set('');
    this.subjectTouched.set(false);
    this.textTouched.set(false);
    this.errors.set(null);
    this.isLoading.set(false);
  }

  submit() {
    if (this.isLoading()) return;
    if (!this.userStore.isAuthenticated()) {
      this.authDialog.openLogin(this.router.url);
      return;
    }

    this.subjectTouched.set(true);
    this.textTouched.set(true);

    const subject = this.subject().trim();
    const text = this.text().trim();

    if (!subject || !text) {
      return;
    }

    this.isLoading.set(true);
    this.errors.set(null);

    const argument = {
      type: this.argumentType(),
      subject,
      text,
      topicId: this.topicId(),
      discussionId: this.discussionId(),
      parentVersion: 0,
    };

    this.argumentService.save(argument as unknown as Parameters<typeof this.argumentService.save>[0]).pipe(take(1)).subscribe({
      next: (res: Argument) => {
        this.isLoading.set(false);
        this.clear();
        this.isOpen.set(false);
        this.posted.emit();

        const argId = res?.id;
        if (argId && typeof argId === 'string' && typeof window !== 'undefined') {
          const argumentIdWithVersion = this.argumentService.getArgumentIdWithVersion(argId, 0);
          const lang = this.translate.currentLang() || this.translate.getFallbackLang() || 'en';
          this.router.navigate(['/', lang, 'topics', this.topicId()], {
            queryParams: { argumentId: argumentIdWithVersion },
            fragment: 'discussion'
          });
        }
      },
      error: (err) => {
        this.isLoading.set(false);
        const errorMsg =
          err?.error?.status?.message ||
          err?.error?.message ||
          err?.message ||
          'Error posting argument';
        this.errors.set(errorMsg);
        this.notification.showRaw('error', errorMsg);
      }
    });
  }
}
