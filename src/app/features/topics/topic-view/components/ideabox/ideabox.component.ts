import { IconComponent } from '../../../../../shared/components/icon/icon.component';

import { Component, input, output, inject, signal, OnInit, DestroyRef, ChangeDetectionStrategy } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { DatePipe } from '@angular/common';
import { Router } from '@angular/router';
import { TranslatePipe, TranslateService } from '@ngx-translate/core';
import { take, timer } from 'rxjs';

import { TopicIdeationService } from '../../../../../core/services/topic-ideation.service';
import { TopicService } from '../../../../../core/services/topic.service';
import { NotificationService } from '../../../../../core/services/notification.service';
import { UserStore } from '../../../../../core/state/user.store';
import { AuthDialogService } from '../../../../../core/services/auth-dialog.service';
import { DialogService } from '../../../../../shared/dialog/dialog.service';
import { ConfirmDialogComponent } from '../../../../../shared/components/confirm-dialog/confirm-dialog.component';
import { InitialsComponent } from '../../../../../shared/components/initials/initials.component';
import { IdeaReactionsComponent } from '../idea-reactions/idea-reactions.component';
import { Topic } from '../../../../../core/interfaces/topic';
import { Ideation, IdeaComment } from '../../../../../core/interfaces/ideation';
import { Idea, IdeaStatus } from '../../../../../core/interfaces/idea';
import { CosDropdownDirective } from '../../../../../shared/directives/cos-dropdown.directive';
import { TooltipComponent } from '../../../../../shared/components/tooltip/tooltip.component';
import { IdeaReportComponent } from '../idea-report/idea-report.component';
import { IdeaReportReasonComponent } from '../idea-report-reason/idea-report-reason.component';
import { AddIdeaFolderComponent } from '../add-idea-folder/add-idea-folder.component';
import { EditIdeaComponent } from '../edit-idea/edit-idea.component';

@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  selector: 'app-ideabox',
  standalone: true,
  imports: [DatePipe, TranslatePipe, InitialsComponent, CosDropdownDirective, TooltipComponent, IconComponent],
  templateUrl: './ideabox.component.html',
  styleUrls: ['./ideabox.component.scss'],
})
export class IdeaboxComponent implements OnInit {
  idea = input.required<Idea>();
  topic = input.required<Topic>();
  ideation = input.required<Ideation>();

  ideaDeleted = output<Idea>();
  ideaUpdated = output<Idea>();

  private ideationService = inject(TopicIdeationService);
  private topicService = inject(TopicService);
  private dialogService = inject(DialogService);
  private notificationService = inject(NotificationService);
  private router = inject(Router);
  private translate = inject(TranslateService);
  private authDialog = inject(AuthDialogService);
  private destroyRef = inject(DestroyRef);
  userStore = inject(UserStore);

  IdeaStatus = IdeaStatus;
  showReplies = signal(false);
  showReplyInput = signal(false);
  replies = signal<IdeaComment[]>([]);
  isNew = signal(false);

  ngOnInit(): void {
    if (new Date().getTime() - new Date(this.idea().createdAt).getTime() < 5000) {
      this.isNew.set(true);
      timer(2000).pipe(takeUntilDestroyed(this.destroyRef)).subscribe(() => {
        this.isNew.set(false);
      });
    }
  }

  isDraft() {
    return this.idea().status === IdeaStatus.draft;
  }

  isEdited() {
    const edits = this.idea().edits;
    return Array.isArray(edits) && edits.length > 1;
  }

  canEditTopic() {
    return this.topicService.canEdit(this.topic());
  }

  canEditIdea() {
    const user = this.userStore.user();
    return (
      this.idea().author?.id === user?.id &&
      !this.idea().deletedAt &&
      [this.topicService.STATUSES.draft, this.topicService.STATUSES.ideation].includes(this.topic().status)
    );
  }

  canVote() {
    return this.topic().status === this.topicService.STATUSES.ideation;
  }

  vote(value: number) {
    if (!this.userStore.isAuthenticated()) {
      const dialogRef = this.authDialog.openLogin(this.router.url);
      dialogRef.afterClosed().pipe(take(1)).subscribe((success) => {
        if (success || this.userStore.isAuthenticated()) {
          this.executeVote(value);
        }
      });
      return;
    }
    this.executeVote(value);
  }

  private executeVote(value: number) {
    if (!this.canVote()) return;

    this.ideationService.voteIdea({
      topicId: this.topic().id,
      ideationId: this.ideation().id,
      ideaId: this.idea().id,
      value,
    }).pipe(take(1)).subscribe(votes => {
      this.ideaUpdated.emit({ ...this.idea(), votes: votes as Idea['votes'] });
    });
  }

  showReactions() {
    this.dialogService.open(IdeaReactionsComponent, {
      data: {
        ideaId: this.idea().id,
        ideationId: this.ideation().id,
        topicId: this.topic().id
      }
    });
  }

  toggleFavourite() {
    if (!this.userStore.isAuthenticated()) {
      const dialogRef = this.authDialog.openLogin(this.router.url);
      dialogRef.afterClosed().pipe(take(1)).subscribe((success) => {
        if (success || this.userStore.isAuthenticated()) {
          this.executeToggleFavourite();
        }
      });
      return;
    }
    this.executeToggleFavourite();
  }

  private executeToggleFavourite() {
    const idea = this.idea();
    const params = { topicId: this.topic().id, ideationId: this.ideation().id, ideaId: idea.id };
    if (idea.favourite) {
      this.ideationService.removeIdeaFromFavourites(params).pipe(take(1)).subscribe(() => {
        this.ideaUpdated.emit({ ...idea, favourite: false });
      });
    } else {
      this.ideationService.addIdeaToFavourites(params).pipe(take(1)).subscribe(() => {
        this.ideaUpdated.emit({ ...idea, favourite: true });
      });
    }
  }

  confirmDelete() {
    const dialog = this.dialogService.open(ConfirmDialogComponent, {
      data: {
        level: 'delete',
        heading: 'MODALS.TOPIC_DELETE_IDEA_TITLE',
        points: ['MODALS.TOPIC_DELETE_IDEA_TXT_ARE_YOU_SURE'],
        confirmBtn: 'MODALS.TOPIC_DELETE_IDEA_BTN_YES',
        closeBtn: 'MODALS.TOPIC_DELETE_IDEA_BTN_NO',
      },
    });
    dialog.afterClosed().subscribe(confirmed => {
      if (confirmed) {
        this.ideationService.deleteIdea({
          topicId: this.topic().id,
          ideationId: this.ideation().id,
          ideaId: this.idea().id,
        }).pipe(take(1)).subscribe(() => {
          this.notificationService.success('COMPONENTS.IDEABOX.MSG_DELETE_SUCCESS');
          this.ideaDeleted.emit(this.idea());
        });
      }
    });
  }

  doIdeaReport() {
    this.dialogService.open(IdeaReportComponent, {
      data: {
        idea: this.idea(),
        topicId: this.topic().id,
        ideationId: this.ideation().id
      }
    });
  }

  reportReasonDialog() {
    this.dialogService.open(IdeaReportReasonComponent, {
      data: {
        report: {
          moderatedReasonText: this.idea().deletedReasonText || '',
          moderatedReasonType: this.idea().deletedReasonType || ''
        }
      }
    });
  }

  addToFolder(): void {
    const dialogRef = this.dialogService.open(AddIdeaFolderComponent, {
      data: {
        idea: this.idea(),
        topicId: this.topic().id,
        ideationId: this.ideation().id
      }
    });
    dialogRef.afterClosed().pipe(take(1)).subscribe((result) => {
      if (result) {
        this.ideaUpdated.emit(this.idea());
      }
    });
  }

  editIdea() {
    const dialogRef = this.dialogService.open(EditIdeaComponent, {
      data: {
        idea: this.idea(),
        topicId: this.topic().id,
        topic: this.topic(),
        ideation: this.ideation(),
        topicCountry: this.topic().country
      }
    });
    dialogRef.afterClosed().pipe(take(1)).subscribe((updated: unknown) => {
      if (updated) {
        this.ideaUpdated.emit(updated as Idea);
      }
    });
  }

  goToView(showReplies = false) {
    if (this.isDraft()) {
      this.editIdea();
      return;
    }
    const lang = this.translate.currentLang() || 'en';
    this.router.navigate(['/', lang, 'topics', this.topic().id, 'ideation', this.ideation().id, 'ideas', this.idea().id], {
      queryParams: showReplies ? { reply: true } : undefined,
      queryParamsHandling: 'merge'
    });
  }

  toggleReplies() {
    this.showReplies.set(!this.showReplies());
    if (this.showReplies() && !this.replies().length) {
      this.loadReplies();
    }
  }

  loadReplies() {
    this.ideationService.getIdeaComments({
      topicId: this.topic().id,
      ideationId: this.ideation().id,
      ideaId: this.idea().id
    }).subscribe(res => {
      this.replies.set(res.rows);
    });
  }
}
