import { Component, inject, signal, computed, OnInit, ChangeDetectionStrategy, PLATFORM_ID, HostListener } from '@angular/core';
import { DatePipe, AsyncPipe, Location, isPlatformBrowser } from '@angular/common';
import { TranslatePipe, TranslateDirective, TranslateService } from '@ngx-translate/core';
import { Router } from '@angular/router';
import { take, Observable, map, of, catchError, interval } from 'rxjs';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { CdkTrapFocus } from '@angular/cdk/a11y';

import { TopicIdeationService } from '../../../../../core/services/topic-ideation.service';
import { TopicService } from '../../../../../core/services/topic.service';
import { NotificationService } from '../../../../../core/services/notification.service';
import { UserStore } from '../../../../../core/state/user.store';
import { AuthDialogService } from '../../../../../core/services/auth-dialog.service';
import { DialogService } from '../../../../../shared/dialog/dialog.service';
import { DIALOG_DATA } from '../../../../../shared/dialog/dialog-tokens';
import { DialogRef, DialogCloseDirective } from '../../../../../shared/dialog/dialog-ref';
import { InitialsComponent } from '../../../../../shared/components/initials/initials.component';
import { TooltipComponent } from '../../../../../shared/components/tooltip/tooltip.component';
import { CosDropdownDirective } from '../../../../../shared/directives/cos-dropdown.directive';
import { MarkdownPipe } from '../../../../../shared/pipes/markdown.pipe';
import { ConfirmDialogComponent } from '../../../../../shared/components/confirm-dialog/confirm-dialog.component';
import { Idea, IdeaStatus } from '../../../../../core/interfaces/idea';
import { Topic } from '../../../../../core/interfaces/topic';
import { Ideation, IdeationFolder, IdeaComment } from '../../../../../core/interfaces/ideation';
import { IdeaReplyComponent } from '../idea-reply/idea-reply.component';
import { IdeaReplyFormComponent } from '../idea-reply-form/idea-reply-form.component';
import { IdeaAttachmentService } from '../../../../../core/services/idea-attachment.service';
import { IdeaReportComponent } from '../idea-report/idea-report.component';
import { AddIdeaFolderComponent } from '../add-idea-folder/add-idea-folder.component';
import { EditIdeaComponent } from '../edit-idea/edit-idea.component';
import { IdeaReactionsComponent } from '../idea-reactions/idea-reactions.component';
import { Attachment } from '../../../../../core/interfaces/attachment';

export type CommentCountResponse = number | {
  total?: number;
  reply?: number;
  [key: string]: unknown;
};

export interface IdeaCommentWithParent extends IdeaComment {
  parent?: {
    id: string;
    creator?: { id?: string; name?: string; imageUrl?: string | null; email?: string | null };
    author?: { id?: string; name?: string; imageUrl?: string | null; email?: string | null };
    [key: string]: unknown;
  };
  replies?: {
    count: number;
    rows?: IdeaCommentWithParent[];
  };
}

@Component({
  selector: 'app-idea-dialog',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    DatePipe,
    AsyncPipe,
    TranslatePipe,
    TranslateDirective,
    InitialsComponent,
    TooltipComponent,
    DialogCloseDirective,
    CdkTrapFocus,
    CosDropdownDirective,
    MarkdownPipe,
    IdeaReplyComponent,
    IdeaReplyFormComponent,
    EditIdeaComponent
  ],
  templateUrl: './idea-dialog.component.html',
  styleUrls: ['./idea-dialog.component.scss'],
})
export class IdeaDialogComponent implements OnInit {
  data = inject<{ idea: Idea; topic: Topic; ideation: Ideation; showReplies?: boolean }>(DIALOG_DATA);
  protected dialogRef = inject(DialogRef);
  private ideationService = inject(TopicIdeationService);
  private topicService = inject(TopicService);
  private dialogService = inject(DialogService);
  private attachmentService = inject(IdeaAttachmentService);
  private translate = inject(TranslateService);
  private router = inject(Router);
  private location = inject(Location);
  private notificationService = inject(NotificationService);
  private authDialog = inject(AuthDialogService);
  private platformId = inject(PLATFORM_ID);
  userStore = inject(UserStore);

  idea = signal<Idea>(this.data.idea);
  topic = signal<Topic>(this.data.topic);
  ideation = signal<Ideation>(this.data.ideation);
  isLoading = signal(false);
  hasError = signal(false);
  showReply = signal(false);
  showReplies = signal(false);
  showEdit = signal(false);
  hasChanges = false;
  wWidth = signal(isPlatformBrowser(this.platformId) ? window.innerWidth : 1280);

  folders$: Observable<IdeationFolder[]> = of([]);
  images$: Observable<Attachment[]> = of([]);
  replies = signal<IdeaComment[]>([]);
  replyCount = signal(0);

  @HostListener('window:resize')
  onResize() {
    if (isPlatformBrowser(this.platformId)) {
      this.wWidth.set(window.innerWidth);
    }
  }

  @HostListener('document:visibilitychange')
  onVisibilityChange() {
    this.refreshLiveDialogActivity();
  }

  private refreshLiveDialogActivity() {
    if (!isPlatformBrowser(this.platformId)) return;
    if (document.visibilityState !== 'visible') return;
    if (this.topic().status !== 'ideation') return;
    if (this.showEdit() || this.showReply()) return;
    this.loadReplies();
    this.ideationService.getIdea({
      topicId: this.topic().id,
      ideationId: this.ideation().id,
      ideaId: this.idea().id
    }).pipe(
      take(1),
      catchError(() => of(null))
    ).subscribe(updated => {
      if (updated) {
        this.idea.update(cur => ({ ...cur, ...updated }));
      }
    });
  }

  private viewedImageIds = signal(new Set<string>());
  ideas = signal<Idea[]>([]);
  currentIndex = signal(-1);
  hasMoreIdeas = computed(() => this.ideas().length > 1);
  hasPrev = computed(() => this.ideas().length > 1);
  hasNext = computed(() => this.ideas().length > 1);

  constructor() {
    if (this.data.idea?.status === IdeaStatus.draft) {
      this.dialogRef.close();
      return;
    }
    this.loadIdeaData(this.data.idea);
    this.loadIdeationIdeas();
    if (isPlatformBrowser(this.platformId)) {
      interval(30000).pipe(takeUntilDestroyed()).subscribe(() => this.refreshLiveDialogActivity());
    }
  }

  ngOnInit() {
    if (this.data.showReplies) {
      this.showReplies.set(true);
      if (this.canReply()) {
        this.showReply.set(true);
      }
    }
  }

  private loadIdeaData(idea: Idea) {
    this.idea.set(idea);
    this.showReply.set(false);
    this.showReplies.set(false);
    this.replies.set([]);
    this.viewedImageIds.set(new Set());

    this.folders$ = this.ideationService.getIdeaFolders({
      topicId: this.topic().id,
      ideationId: this.ideation().id,
      ideaId: idea.id
    }).pipe(
      map(res => res.rows),
      catchError(() => of([]))
    );

    this.images$ = this.attachmentService.getItems({
      topicId: this.topic().id,
      ideationId: this.ideation().id,
      ideaId: idea.id,
      type: 'image',
      limit: 100,
      offset: 0,
      page: 1
    }).pipe(
      map(res => res.rows),
      catchError(() => of([]))
    );

    this.loadReplies();
  }

  loadReplies() {
    const idea = this.idea();
    this.ideationService.getIdeaComments({
      topicId: this.topic().id,
      ideationId: this.ideation().id,
      ideaId: idea.id
    }).pipe(
      take(1),
      catchError(() => of({ count: 0, rows: [] as IdeaComment[] }))
    ).subscribe(res => {
      const tree = this.buildReplyTree(res.rows || []);
      const nextCount = Math.max(
        this.parseReplyCount(res.count as unknown as CommentCountResponse),
        this.countTreeReplies(tree)
      );
      this.replyCount.set(nextCount);
      this.replies.set(tree);
      this.idea.update(i => ({ ...i, replies: { ...(i.replies || {}), count: nextCount } }));
    });
  }

  private countTreeReplies(rows: IdeaComment[]): number {
    let total = 0;
    for (const row of rows) {
      total += 1;
      if (row.children && row.children.length > 0) {
        total += row.children.length;
      } else if (row.replies?.rows && row.replies.rows.length > 0) {
        total += this.countTreeReplies(row.replies.rows);
      }
    }
    return total;
  }

  private parseReplyCount(count: CommentCountResponse | string | null | undefined): number {
    if (typeof count === 'number') {
      return Number.isFinite(count) ? count : 0;
    }
    if (typeof count === 'string') {
      const parsed = Number(count);
      return Number.isFinite(parsed) ? parsed : 0;
    }
    if (count && typeof count === 'object') {
      const rawTotal = count.total;
      const rawReply = count.reply;
      const total = typeof rawTotal === 'number' ? rawTotal : (typeof rawTotal === 'string' ? Number(rawTotal) : undefined);
      const reply = typeof rawReply === 'number' ? rawReply : (typeof rawReply === 'string' ? Number(rawReply) : undefined);
      if (total !== undefined && Number.isFinite(total)) return total;
      if (reply !== undefined && Number.isFinite(reply)) return reply;
    }
    return 0;
  }

  private loadIdeationIdeas() {
    this.ideationService.getIdeas({
      topicId: this.topic().id,
      ideationId: this.ideation().id,
      limit: 1000
    }).pipe(
      take(1),
      catchError(() => of({ rows: [], count: 0 }))
    ).subscribe(res => {
      const rows = (res.rows || []).filter(i => i.status !== IdeaStatus.draft && !i.deletedAt);
      const curIdea = this.idea();
      if (curIdea && curIdea.status !== IdeaStatus.draft && !rows.find(i => i.id === curIdea.id)) {
        rows.unshift(curIdea);
      }
      this.ideas.set(rows);
      this.updateCurrentIndex(rows);
    });
  }

  private updateCurrentIndex(ideas: Idea[]) {
    const idx = ideas.findIndex(i => i.id === this.idea().id);
    this.currentIndex.set(idx);
  }

  buildReplyTree(rows: IdeaComment[]): IdeaComment[] {
    const results = rows.map(row => ({
      ...row,
      children: [] as IdeaComment[]
    }));
    const argArray: IdeaComment[] = [];

    const countTree = (parentNode: IdeaComment, currentNode: IdeaComment) => {
      argArray.push(currentNode);
      if (currentNode.replies?.rows && currentNode.replies.rows.length > 0) {
        currentNode.replies.rows.forEach(reply => {
          const parentObj = (reply as IdeaCommentWithParent).parent;
          if (parentObj?.id) {
            const found = argArray.find(arg => arg.id === parentObj.id);
            if (found && found.id !== reply.id) {
              (reply as IdeaCommentWithParent).parent = {
                ...parentObj,
                ...found
              };
            }
          }
          const replyClone: IdeaComment = {
            ...reply,
            replies: { count: 0, rows: [] }
          };
          if (!parentNode.children) {
            parentNode.children = [];
          }
          parentNode.children.push(replyClone);
          countTree(parentNode, reply);
        });
      }

      const parentObj = (currentNode as IdeaCommentWithParent).parent;
      if (parentObj?.id) {
        const found = argArray.find(arg => arg.id === parentObj.id);
        if (found && found.id !== currentNode.id) {
          (currentNode as IdeaCommentWithParent).parent = {
            ...parentObj,
            ...found
          };
        }
      }
    };

    results.forEach(row => {
      countTree(row, row);
    });

    return results;
  }

  ideaNumber = computed(() => this.currentIndex() + 1);

  isDraft() {
    return this.idea().status === IdeaStatus.draft;
  }

  isEdited() {
    const edits = this.idea().edits;
    if (!edits) return false;
    if (Array.isArray(edits)) return edits.length > 1;
    return Object.keys(edits).length > 1;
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

  isRepliesDisabled(): boolean {
    return !!(this.ideation().disableReplies || this.ideation().allowAnonymous);
  }

  canReply(): boolean {
    return !this.isRepliesDisabled() && !this.idea().deletedAt && this.userStore.isAuthenticated();
  }

  replyIdea(show = true) {
    if (this.isRepliesDisabled() || this.idea().deletedAt) return;
    if (!this.userStore.isAuthenticated()) {
      const dialogRef = this.authDialog.openLogin(this.router.url);
      dialogRef.afterClosed().pipe(take(1)).subscribe((success) => {
        if (success || this.userStore.isAuthenticated()) {
          this.showReply.set(show);
        }
      });
      return;
    }
    this.showReply.set(show);
  }

  canVote() {
    return this.topic().status === this.topicService.STATUSES.ideation;
  }

  voteIdea(value: number) {
    if (!this.userStore.isAuthenticated()) {
      const dialogRef = this.authDialog.openLogin(this.router.url);
      dialogRef.afterClosed().pipe(take(1)).subscribe((success) => {
        if (success || this.userStore.isAuthenticated()) {
          this.executeVoteIdea(value);
        }
      });
      return;
    }
    this.executeVoteIdea(value);
  }

  private executeVoteIdea(value: number) {
    if (!this.canVote()) return;

    this.ideationService.voteIdea({
      topicId: this.topic().id,
      ideationId: this.ideation().id,
      ideaId: this.idea().id,
      value
    }).pipe(take(1)).subscribe(() => {
      this.hasChanges = true;
      this.ideationService.getIdea({
        topicId: this.topic().id,
        ideationId: this.ideation().id,
        ideaId: this.idea().id
      }).pipe(take(1)).subscribe(idea => {
        this.idea.set(idea);
      });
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
        this.hasChanges = true;
        this.idea.update(i => ({ ...i, favourite: false }));
      });
    } else {
      this.ideationService.addIdeaToFavourites(params).pipe(take(1)).subscribe(() => {
        this.hasChanges = true;
        this.idea.update(i => ({ ...i, favourite: true }));
      });
    }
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

  copyIdeaLink() {
    const url = window.location.origin + this.router.serializeUrl(
      this.router.createUrlTree(['/', (this.translate.currentLang() || 'en'), 'topics', this.topic().id, 'ideation', this.ideation().id, 'ideas', this.idea().id])
    );
    navigator.clipboard?.writeText(url);
    this.notificationService.show('info', 'VIEWS.TOPICS_TOPICID.ARGUMENT_LNK_COPIED');
  }

  addToFolder() {
    this.dialogService.open(AddIdeaFolderComponent, {
      data: {
        topicId: this.topic().id,
        ideationId: this.ideation().id,
        idea: this.idea()
      }
    });
  }

  editIdea() {
    this.showEdit.set(true);
  }

  onIdeaUpdated(idea: Idea) {
    this.hasChanges = true;
    this.showEdit.set(false);
    this.loadIdeaData(idea);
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
          this.dialogRef.close(true);
        });
      }
    });
  }

  isImageViewed(imageId: string) {
    return this.viewedImageIds().has(imageId);
  }

  toggleImageView(imageId: string) {
    const next = new Set(this.viewedImageIds());
    if (next.has(imageId)) {
      next.delete(imageId);
    } else {
      next.add(imageId);
    }
    this.viewedImageIds.set(next);
  }

  loadIdea(next: number) {
    const ideas = this.ideas();
    if (ideas.length <= 1) return;

    let index = this.currentIndex();
    index += next;

    if (index < 0) index = ideas.length - 1;
    if (index >= ideas.length) index = 0;

    const newIdea = ideas[index];
    if (!newIdea || newIdea.status === IdeaStatus.draft) return;
    this.loadIdeaData(newIdea);
    this.currentIndex.set(index);
    const url = this.router.serializeUrl(
      this.router.createUrlTree(['/', (this.translate.currentLang() || 'en'), 'topics', this.topic().id, 'ideation', this.ideation().id, 'ideas', newIdea.id])
    );
    this.location.replaceState(url);
  }

  prevIdea() { this.loadIdea(-1); }
  nextIdea() { this.loadIdea(1); }

  viewFolder(folder: IdeationFolder) {
    this.dialogRef.close();
    this.router.navigate(['/', (this.translate.currentLang() || 'en'), 'topics', this.topic().id], { queryParams: { folderId: folder.id } });
  }

  onReplyAdded() {
    this.hasChanges = true;
    const optimisticCount = this.replyCount() + 1;
    this.replyCount.set(optimisticCount);
    this.idea.update(i => ({ ...i, replies: { ...(i.replies || {}), count: optimisticCount } }));
    this.reloadReplies();
    this.showReplies.set(true);
  }

  private reloadReplies() {
    this.loadReplies();
  }
}
