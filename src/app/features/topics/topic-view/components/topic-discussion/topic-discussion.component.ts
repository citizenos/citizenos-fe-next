import { NoFeatureYetComponent } from '../../../../../shared/components/no-feature-yet/no-feature-yet.component';
import { IconComponent } from '../../../../../shared/components/icon/icon.component';
import {
  Component, input, signal, inject, ChangeDetectionStrategy, computed, effect, PLATFORM_ID, DOCUMENT, untracked
} from '@angular/core';
import { DatePipe, TitleCasePipe, isPlatformBrowser } from '@angular/common';
import { TranslatePipe, TranslateService } from '@ngx-translate/core';
import { switchMap, of, take, tap, timer } from 'rxjs';
import { RouterLink, ActivatedRoute } from '@angular/router';
import { toSignal, rxResource } from '@angular/core/rxjs-interop';

import { Topic } from '../../../../../core/interfaces/topic';
import { TopicService } from '../../../../../core/services/topic.service';
import { TopicDiscussionService } from '../../../../../core/services/topic-discussion.service';
import { TopicArgumentService } from '../../../../../core/services/topic-argument.service';
import { Argument, ArgumentCount, Discussion } from '../../../../../core/interfaces/discussion';
import { NotificationService } from '../../../../../core/services/notification.service';
import { UserStore } from '../../../../../core/state/user.store';
import { DialogService } from '../../../../../shared/dialog';
import { EditDiscussionDeadlineComponent } from '../edit-discussion-deadline/edit-discussion-deadline.component';
import { MissingDiscussionComponent } from '../missing-discussion/missing-discussion.component';
import { ConfirmDialogComponent } from '../../../../../shared/components/confirm-dialog/confirm-dialog.component';
import { CosDropdownDirective } from '../../../../../shared/directives/cos-dropdown.directive';
import { ButtonComponent } from '../../../../../shared/components/button/button.component';
import { ArgumentComponent } from '../argument/argument.component';
import { TopicDiscussionCreateDialogComponent } from '../topic-discussion-create-dialog/topic-discussion-create-dialog.component';
import { PostArgumentFormComponent } from '../post-argument-form/post-argument-form.component';
import { DropdownComponent } from '../../../../../shared/components/dropdown/dropdown.component';
import { PaginationComponent } from '../../../../../shared/components/pagination/pagination.component';

@Component({
  selector: 'cos-topic-discussion',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    CosDropdownDirective,
    ButtonComponent,
    NoFeatureYetComponent,
    DatePipe,
    TitleCasePipe,
    TranslatePipe,
    ArgumentComponent,
    PostArgumentFormComponent,
    PaginationComponent,
    DropdownComponent,
    RouterLink,
    IconComponent
  ],
  templateUrl: './topic-discussion.component.html',
  styleUrls: ['./topic-discussion.component.scss']
})
export class TopicDiscussionComponent {
  topic = input.required<Topic>();

  public topicService = inject(TopicService);
  private discussionService = inject(TopicDiscussionService);
  private argumentService = inject(TopicArgumentService);
  private userStore = inject(UserStore);
  private dialog = inject(DialogService);
  private notification = inject(NotificationService);
  translate = inject(TranslateService);
  private route = inject(ActivatedRoute);
  private platformId = inject(PLATFORM_ID);
  private doc = inject(DOCUMENT);

  private lastScrolledArgumentId: string | null = null;
  private queryParams = toSignal(this.route.queryParams, { initialValue: this.route.snapshot.queryParams });

  showPostForm = signal(false);

  argumentTypes = [
    { value: 'pro', title: 'COMPONENTS.TOPIC_ARGUMENTS.FILTER_TYPE_PRO' },
    { value: 'con', title: 'COMPONENTS.TOPIC_ARGUMENTS.FILTER_TYPE_CON' },
    { value: 'poi', title: 'COMPONENTS.TOPIC_ARGUMENTS.FILTER_TYPE_POI' }
  ];
  
  orderByOptions = [
    { value: 'rating', title: 'COMPONENTS.TOPIC_ARGUMENTS.FILTER_ARGUMENT_ORDER_BY_POPULARITY' },
    { value: 'date', title: 'COMPONENTS.TOPIC_ARGUMENTS.FILTER_ARGUMENT_ORDER_BY_DATE' }
  ];

  selectedTypes = signal<string[]>(['pro', 'con', 'poi']);
  selectedOrder = signal<string>('rating');

  mobileFiltersOpen = signal(false);
  activeMobileFilter = signal<string | null>(null);

  discussionIdOverride = signal<string | null>(null);
  private missingDiscussionPrompted = new Set<string>();

  private discussionResource = rxResource({
    params: () => ({
      topicId: this.topic().id,
      discussionId: this.discussionIdOverride() || this.topic().discussionId
    }),
    stream: ({ params }) => {
      const { topicId, discussionId } = params;
      if (discussionId) {
        return this.discussionService.get(topicId, discussionId).pipe(
          tap(disc => {
            const currentTopic = untracked(() => this.topic());
            this.argumentService.setParam('topicId', topicId);
            this.argumentService.setParam('discussionId', disc.id);
            this.argumentService.setParam('orderBy', untracked(() => this.selectedOrder()));
            this.argumentService.setParam('limit', 5);
            this.argumentService.loadPage(1);

            if (
              !disc.question &&
              disc.createdAt === disc.updatedAt &&
              !this.missingDiscussionPrompted.has(disc.id) &&
              untracked(() => this.canUpdate())
            ) {
              this.missingDiscussionPrompted.add(disc.id);
              this.dialog.open<MissingDiscussionComponent, boolean>(MissingDiscussionComponent, {
                data: { topic: currentTopic }
              }).afterClosed().subscribe((result?: boolean) => {
                if (result) {
                  if (this.topicService.reloadTopic) {
                    this.topicService.reloadTopic();
                  }
                  this.discussionResource.reload();
                }
              });
            }
          })
        );
      }
      return of(null);
    }
  });

  discussion = computed(() => this.discussionResource.value());
  discussionLoading = computed(() => this.discussionResource.isLoading());

  arguments = this.argumentService.items;
  loading = this.argumentService.isLoading;
  page = this.argumentService.page;
  totalPages = this.argumentService.totalPages;

  private argumentCount = toSignal(this.argumentService.count, { initialValue: { total: 0, pro: 0, con: 0, poi: 0, reply: 0 } as ArgumentCount });

  counts = computed(() => {
    return this.argumentCount() as ArgumentCount;
  });

  flattenedArguments = computed<Argument[]>(() => {
    const cloneArg = (node: Argument): Argument => ({
      ...node,
      parent: node.parent ? { ...node.parent } : undefined,
      replies: {
        count: node.replies?.count ?? 0,
        rows: (node.replies?.rows ?? []).map(cloneArg)
      },
      children: undefined
    });

    const results: Argument[] = this.arguments().map(cloneArg);
    const argArray: Argument[] = [];
    const countTree = (parentNode: Argument, currentNode: Argument) => {
      argArray.push(currentNode);
      const replyRows = currentNode.replies?.rows ?? [];
      if (replyRows.length > 0) {
        replyRows.forEach((reply) => {
          if (parentNode.type !== this.argumentService.ARGUMENT_TYPES.reply) {
            countTree(reply, reply);
          } else {
            countTree(parentNode, reply);
            const replyClone: Argument = {
              ...reply,
              replies: { count: 0, rows: [] },
              children: undefined
            };
            if (!parentNode.children) {
              parentNode.children = [];
            }
            parentNode.children.push(replyClone);
          }
        });
      }
      if (currentNode.type === this.argumentService.ARGUMENT_TYPES.reply && currentNode.parent) {
        const parent = argArray.find((arg) => arg.id === currentNode.parent?.id);
        if (parent) {
          currentNode.parent = {
            ...parent,
            ...currentNode.parent,
            creator: currentNode.parent.creator ?? parent.creator,
            id: currentNode.parent.id,
            version: currentNode.parent.version
          };
        }
      }
    };

    results.forEach((row) => {
      countTree(row, row);
      if (row.replies) {
        row.replies.count = row.replies.rows?.length || 0;
        row.replies.rows?.forEach((reply) => {
          if (reply.children?.length) {
            reply.children.sort((a, b) =>
              new Date(a.createdAt || 0).getTime() - new Date(b.createdAt || 0).getTime()
            );
            row.replies!.count += reply.children.length;
          }
        });
      }
    });
    return results;
  });

  constructor() {
    effect(() => {
      const args = this.arguments();
      const params = this.queryParams();
      const argumentId = params?.['argumentId'];
      if (args.length > 0 && argumentId && argumentId !== this.lastScrolledArgumentId && isPlatformBrowser(this.platformId)) {
        this.lastScrolledArgumentId = argumentId;
        timer(100).pipe(take(1)).subscribe(() => this.goToArgument(argumentId));
      }
    });
  }

  goToArgument(argumentId: string) {
    if (!isPlatformBrowser(this.platformId)) return;
    const el = this.doc.getElementById(argumentId);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'center' });
      el.classList.add('highlight');
      timer(2000).pipe(take(1)).subscribe(() => el.classList.remove('highlight'));
    }
  }
  canPost() {
    return this.userStore.isAuthenticated() && !this.hasDiscussionEndedExpired() && (this.arguments().length > 0 || this.hasActiveFilters());
  }

  canUpdate() {
    return this.topicService.canUpdate(this.topic());
  }

  canEditDeadline() {
    return this.canUpdate() && [this.topicService.STATUSES.draft, this.topicService.STATUSES.ideation, this.topicService.STATUSES.inProgress].indexOf(this.topic().status) > -1;
  }

  hasDiscussionEndedExpired() {
    const disc = this.discussion();
    if (!disc) return false;
    return this.discussionService.hasDiscussionEndedExpired(this.topic(), disc);
  }

  getArgumentPercentage(count: number): number {
    const total = this.counts().total;
    if (total === 0) return 0;
    return (count / total) * 100;
  }

  getActiveTypeFilters() {
    if (this.selectedTypes().length === 3 || this.selectedTypes().length === 0) return ['COMPONENTS.TOPIC_ARGUMENTS.FILTER_TYPE_ALL'];
    return this.selectedTypes().map(t => this.argumentTypes.find(at => at.value === t)?.title || '');
  }

  getActiveOrderFilterText() {
    return this.orderByOptions.find(o => o.value === this.selectedOrder())?.title || '';
  }

  hasActiveFilters = computed(() => {
    return this.selectedTypes().length !== 3 || this.selectedOrder() !== 'rating';
  });

  toggleTypeFilter(type: string) {
    const current = this.selectedTypes();
    if (current.includes(type)) {
      this.selectedTypes.set(current.filter(t => t !== type));
    } else {
      this.selectedTypes.set([...current, type]);
    }
    const selected = this.selectedTypes();
    this.argumentService.setParam('types', selected.length ? selected : null);
    this.argumentService.loadPage(1);
  }

  setOrder(order: string) {
    this.selectedOrder.set(order);
    this.argumentService.setParam('orderBy', order);
    this.argumentService.loadPage(1);
  }

  resetFilters() {
    this.selectedTypes.set(['pro', 'con', 'poi']);
    this.selectedOrder.set('rating');
    this.argumentService.setParam('types', null);
    this.argumentService.setParam('orderBy', 'rating');
    this.argumentService.loadPage(1);
    this.activeMobileFilter.set(null);
    this.mobileFiltersOpen.set(false);
  }

  clearFilters() {
    this.resetFilters();
  }

  clearAllFilters() {
    this.resetFilters();
  }

  onArgumentPosted() {
    this.showPostForm.set(false);
    const wasPageOne = this.page() === 1;
    this.argumentService.loadPage(1);
    if (wasPageOne) {
      this.reload();
    }
  }

  loadPage(page: number) {
    this.argumentService.loadPage(page);
  }

  reload() {
    this.argumentService.reload();
  }

  openEditDeadline() {
    this.dialog.open<EditDiscussionDeadlineComponent, boolean>(EditDiscussionDeadlineComponent, {
      data: {
        topic: this.topic(),
        discussion: this.discussion()
      }
    }).afterClosed().subscribe((result?: boolean) => {
      if (result) {
        if (this.topicService.reloadTopic) {
          this.topicService.reloadTopic();
        }
        this.discussionResource.reload();
      }
    });
  }

  openCreateDiscussion() {
    this.dialog.open<TopicDiscussionCreateDialogComponent, Discussion>(TopicDiscussionCreateDialogComponent, {
      data: { topic: this.topic() }
    }).afterClosed().subscribe((result?: Discussion) => {
      if (result) {
        if (result.id) {
          this.discussionIdOverride.set(result.id);
        }
        if (this.topicService.reloadTopic) {
          this.topicService.reloadTopic();
        }
        this.discussionResource.reload();
      }
    });
  }

  closeDiscussion() {
    const disc = this.discussion();
    if (!disc) return;

    this.dialog.open(ConfirmDialogComponent, {
      data: {
        heading: 'COMPONENTS.CLOSE_DISCUSSION_CONFIRM.HEADING',
        description: 'COMPONENTS.CLOSE_DISCUSSION_CONFIRM.ARE_YOU_SURE',
        confirmBtn: 'COMPONENTS.CLOSE_DISCUSSION_CONFIRM.CONFIRM_YES',
        closeBtn: 'COMPONENTS.CLOSE_DISCUSSION_CONFIRM.CONFIRM_NO',
        level: 'warn'
      }
    }).afterClosed().subscribe(confirmed => {
      if (confirmed) {
        disc.deadline = new Date().toISOString();
        const updateData = {
          topicId: this.topic().id,
          discussionId: disc.id,
          deadline: new Date()
        };
        this.discussionService.update(updateData).pipe(
          take(1),
          switchMap(() => this.topicService.patch({ id: this.topic().id, status: this.topicService.STATUSES.inProgress }).pipe(take(1)))
        ).subscribe(() => {
          this.topicService.reloadTopic();
          this.dialog.closeAll();
        });
      }
    });
  }

  saveDiscussion(discussion: Discussion) {
    const payload = {
      deadline: discussion.deadline
    };
    this.discussionService.update(this.topic().id, discussion.id, payload)
      .pipe(take(1))
      .subscribe({
        next: () => {
          this.topicService.reloadTopic();
          this.dialog.closeAll();
        },
        error: (res: { error?: { errors?: Record<string, string>; message?: string } }) => {
          const error = res.error;
          if (error?.errors) {
            Object.values(error.errors).forEach((message) => {
              if (typeof message === 'string')
                this.notification.showRaw('error', message);
            });
          } else if (error?.message) {
            this.notification.showRaw('error', error.message);
          }
        }
      });
  }
}
