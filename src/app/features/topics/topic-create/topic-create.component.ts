import { Component, signal, inject, ChangeDetectionStrategy, OnInit, computed } from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { Location } from '@angular/common';
import { TranslateDirective, TranslateService } from '@ngx-translate/core';
import { Router, ActivatedRoute } from '@angular/router';
import { form, required } from '@angular/forms/signals';
import { TopicService } from '../../../core/services/topic.service';
import { UploadService } from '../../../core/services/upload.service';
import { NotificationService } from '../../../core/services/notification.service';
import { TopicMemberUser, TopicMemberUserService } from '../../../core/services/topic-member-user.service';
import { TopicInvite, TopicInviteUserService } from '../../../core/services/topic-invite-user.service';
import { TopicDiscussionService } from '../../../core/services/topic-discussion.service';
import { Topic } from '../../../core/interfaces/topic';
import { Discussion, DiscussionData } from '../../../core/interfaces/discussion';
import { StepConfig } from '../../../shared/components/step-navigator/step-navigator.component';
import { CreateWizardShellComponent } from '../../../shared/components/create-wizard-shell/create-wizard-shell.component';
import { StepTopicInfoComponent } from './components/step-topic-info/step-topic-info.component';
import { StepTopicSettingsComponent } from './components/step-topic-settings/step-topic-settings.component';
import { StepTopicDiscussionComponent } from './components/step-topic-discussion/step-topic-discussion.component';
import { StepTopicPreviewComponent } from './components/step-topic-preview/step-topic-preview.component';
import { MemberEditorsPanelComponent } from '../../../shared/components/member-editors-panel/member-editors-panel.component';
import { switchMap, of, catchError, forkJoin, take, Observable, map } from 'rxjs';
import { GroupMemberTopicService } from '../../../core/services/group-member-topic.service';
import { TopicMemberGroup } from '../../../shared/components/topic-settings-panel/topic-settings-panel.component';
import { DialogService } from '../../../shared/dialog/dialog.service';
import { TopicInviteDialogComponent } from '../topic-view/components/topic-invite-dialog/topic-invite-dialog.component';
import { ConfirmDialogComponent } from '../../../shared/components/confirm-dialog/confirm-dialog.component';
import { GroupDetailService } from '../../../core/services/group-detail.service';
import { PendingChangesComponent } from '../../../core/guards/pending-changes.guard';

export type TopicCreateStep = 'info' | 'settings' | 'discussion' | 'preview';

@Component({
  selector: 'cos-topic-create',
  standalone: true,
  imports: [
    TranslateDirective,
    CreateWizardShellComponent,
    StepTopicInfoComponent,
    StepTopicSettingsComponent,
    StepTopicDiscussionComponent,
    StepTopicPreviewComponent,
    MemberEditorsPanelComponent
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './topic-create.component.html',
  styleUrl: './topic-create.component.scss'
})
export class TopicCreateComponent implements OnInit, PendingChangesComponent {
  private topicService = inject(TopicService);
  private uploadService = inject(UploadService);
  private memberUserService = inject(TopicMemberUserService);
  private inviteUserService = inject(TopicInviteUserService);
  private groupMemberTopicService = inject(GroupMemberTopicService);
  private discussionService = inject(TopicDiscussionService);
  private notification = inject(NotificationService);
  private router = inject(Router);
  private route = inject(ActivatedRoute);
  private dialog = inject(DialogService);
  private groupDetailService = inject(GroupDetailService);
  private translate = inject(TranslateService);
  private location = inject(Location);

  topicModel = signal<Partial<Topic>>({
    title: '',
    intro: '',
    description: '<html><head></head><body></body></html>',
    visibility: 'private',
    categories: [],
    status: 'draft',
    hashtag: null
  });

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  topicForm = form(this.topicModel, (path: any) => {
    required(path.title);
  });

  discussion = signal<DiscussionData>({ question: '', deadline: null });
  imageFile = signal<File | null>(null);
  isLoading = signal(false);
  isPublishing = signal(false);
  currentStep = signal<TopicCreateStep>('info');
  isCreatedFromGroup = signal(false);
  lockedVisibility = signal<'public' | 'private' | null>(null);
  sourceGroupId = signal<string | null>(null);
  showHelp = signal(false);
  hasChanges = signal(false);
  isEagerlyCreated = signal(false);

  toggleHelp() {
    this.showHelp.update(v => !v);
  }

  addedGroups = signal<TopicMemberGroup[]>([]);
  groupsToRemove = signal<TopicMemberGroup[]>([]);

  membersResource = rxResource<TopicMemberUser[], string | undefined>({
    params: () => this.topicModel().id,
    stream: ({ params: id }: { params: string | undefined }) => id ? this.memberUserService.loadItems(id) : of([])
  });
  members = computed(() => this.membersResource.value() ?? []);

  invitesResource = rxResource<TopicInvite[], string | undefined>({
    params: () => this.topicModel().id,
    stream: ({ params: id }: { params: string | undefined }) => id ? this.inviteUserService.loadItems(id) : of([])
  });
  invites = computed(() => this.invitesResource.value() ?? []);

  readonly steps: StepConfig[] = [
    { key: 'info', label: 'VIEWS.TOPIC_CREATE.CREATE_TAB_1', icon: 'edit' },
    { key: 'settings', label: 'VIEWS.TOPIC_CREATE.CREATE_TAB_2', icon: 'settings' },
    { key: 'discussion', label: 'VIEWS.TOPIC_CREATE.CREATE_TAB_3', icon: 'comment' },
    { key: 'preview', label: 'VIEWS.TOPIC_CREATE.CREATE_TAB_4', icon: 'eye' }
  ];

  ngOnInit() {
    const topicId = this.route.snapshot.paramMap.get('topicId');
    
    this.route.queryParams.pipe(take(1)).subscribe({
      next: (params) => {
        const grId = params['groupId'];
        if (grId) {
          this.sourceGroupId.set(grId);
          this.isCreatedFromGroup.set(true);
          this.groupDetailService.loadGroup(grId).subscribe({
            next: (group) => {
              const vis = group.visibility === 'public' ? 'public' : 'private';
              this.lockedVisibility.set(vis);
              this.onGroupsAdded([{ ...group, level: 'read' }]);
              this.onTopicUpdate({ visibility: vis });
            }
          });
        }
      }
    });

    if (topicId) {
      const isEager = history.state?.eagerlyCreated === true;
      this.isEagerlyCreated.set(isEager);
      this.hasChanges.set(isEager);
      this.loadExistingTopic(topicId);
    } else {
      this.createTopicEagerly();
    }
  }

  private loadExistingTopic(topicId: string) {
    this.isLoading.set(true);
    this.topicService.get(topicId).subscribe({
      next: (topic) => {
        this.topicModel.set({
          ...topic,
          visibility: this.lockedVisibility() ?? topic.visibility
        });
        this.membersResource.reload();
        this.invitesResource.reload();
        if (topic.discussionId) {
          this.discussionService.get(topicId, topic.discussionId).subscribe({
            next: (d) => this.discussion.set({ question: d.question, deadline: d.deadline }),
            error: () => { /* intentionally empty */ }
          });
        }
        this.isLoading.set(false);
      },
      error: () => {
        this.isLoading.set(false);
        this.notification.showRaw('error', 'VIEWS.TOPIC_CREATE.ERROR_LOAD_FAILED');
      }
    });
  }

  private createTopicEagerly() {
    this.isLoading.set(true);
    const initialPayload = {
      description: '<html><head></head><body></body></html>',
      status: 'draft',
      visibility: 'private'
    };
    this.topicService.save(initialPayload).pipe(take(1)).subscribe({
      next: (savedTopic) => {
        this.topicModel.update(current => ({
          ...savedTopic,
          title: current.title || savedTopic.title,
          intro: current.intro || savedTopic.intro,
          visibility: this.lockedVisibility() ?? savedTopic.visibility
        }));
        this.membersResource.reload();
        this.invitesResource.reload();
        this.isLoading.set(false);
        this.isEagerlyCreated.set(true);
        this.hasChanges.set(true);
        const grId = this.sourceGroupId();
        if (grId && savedTopic.id) {
          this.groupMemberTopicService.addTopic(grId, savedTopic.id, 'read').pipe(take(1), catchError(() => of(null))).subscribe();
        }
        this.router.navigate([savedTopic.id], { relativeTo: this.route, replaceUrl: true, queryParamsHandling: 'preserve', state: { eagerlyCreated: true } });
      },
      error: () => {
        this.isLoading.set(false);
        this.notification.showRaw('error', 'VIEWS.TOPIC_CREATE.ERROR_SAVE_FAILED');
      }
    });
  }

  onStepChange(step: string, skipPersist = false) {
    if (this.canNavigateTo(step)) {
      const prevStep = this.currentStep();
      const targetStep = step as TopicCreateStep;
      if (!skipPersist && prevStep !== targetStep) {
        this.persistStepChanges(prevStep);
      }
      this.currentStep.set(targetStep);
      if (step === 'preview') {
        this.loadDescription();
      }
    }
  }

  private persistStepChanges(step: TopicCreateStep) {
    const t = this.topicModel();
    if (!t.id) return;
    if (step === 'info') {
      this.topicService.patch(t).pipe(
        take(1),
        switchMap((updated) => {
          this.topicModel.update(current => ({
            ...updated,
            visibility: this.lockedVisibility() ?? current.visibility ?? updated.visibility
          }));
          return this.uploadPendingImage(updated.id || t.id!);
        }),
        catchError(() => of(null))
      ).subscribe();
    } else if (step === 'settings') {
      this.topicService.patch(t).pipe(
        take(1),
        switchMap((updated) => {
          this.topicModel.update(current => ({
            ...updated,
            visibility: this.lockedVisibility() ?? current.visibility ?? updated.visibility
          }));
          return this.saveGroups(updated.id || t.id!);
        }),
        catchError(() => of(null))
      ).subscribe();
    } else if (step === 'discussion') {
      const disc = this.discussion();
      if (!disc.question?.trim()) return;
      const discSave$ = t.discussionId
        ? this.discussionService.update(t.id, t.discussionId, disc)
        : this.discussionService.create(t.id, disc);
      discSave$.pipe(take(1), catchError(() => of(null))).subscribe((d) => {
        if (d?.id) {
          this.topicModel.update(current => ({ ...current, discussionId: d.id }));
        }
      });
    }
  }

  private uploadPendingImage(topicId: string): Observable<unknown> {
    const file = this.imageFile();
    if (!file) return of(null);
    const path = `/api/users/self/topics/${topicId}/upload`;
    return this.uploadService.upload<{ imageUrl?: string; link?: string; id?: string }>(path, file).pipe(
      map((uploaded) => {
        if (uploaded) {
          const imageUrl = uploaded.imageUrl || uploaded.link;
          if (imageUrl) {
            this.topicModel.update(current => ({ ...current, imageUrl }));
          } else if (uploaded.id) {
            this.topicModel.set(uploaded);
          }
        }
        this.imageFile.set(null);
        return uploaded;
      }),
      catchError(() => of(null))
    );
  }

  private loadDescription() {
    const id = this.topicModel().id;
    if (!id) return;

    this.topicService.readDescription(id).pipe(take(1)).subscribe({
      next: (topic) => {
        this.topicModel.update(t => ({ ...t, description: topic.description }));
      }
    });
  }

  canNavigateTo(step: string): boolean {
    if (step === 'info') return true;
    if (!this.topicModel().title?.trim()) return false;
    if (step === 'preview' && !this.discussion().question?.trim()) return false;
    return true;
  }

  isFooterNextDisabled(): boolean {
    if (this.isLoading()) return true;
    if (this.currentStep() === 'info' && !this.topicModel().title?.trim()) return true;
    if (this.currentStep() === 'discussion' && !this.discussion().question?.trim()) return true;
    if (this.currentStep() === 'preview' && (!this.topicModel().title?.trim() || !this.discussion().question?.trim())) return true;
    return false;
  }

  handleFooterContinue() {
    switch (this.currentStep()) {
      case 'info': this.saveToSettings(); break;
      case 'settings': this.saveGroupsAndContinue(); break;
      case 'discussion': this.transitionToPreview(); break;
      case 'preview': this.publishTopic(); break;
    }
  }

  private saveGroupsAndContinue() {
    const topicId = this.topicModel().id;
    if (!topicId) return;

    this.isLoading.set(true);
    const addOps = this.addedGroups().map(g => this.groupMemberTopicService.addTopic(g.id, topicId, g.level || 'read'));
    const removeOps = this.groupsToRemove().map(g => this.groupMemberTopicService.removeTopicFromGroup(g.id, topicId));

    forkJoin([...addOps, ...removeOps, this.topicService.patch(this.topicModel())]).pipe(
      catchError(() => of(null))
    ).subscribe(() => {
      this.isLoading.set(false);
      this.groupsToRemove.set([]);
      this.onStepChange('discussion');
    });
  }

  handleFooterBack() {
    const order = this.steps.map(s => s.key);
    const idx = order.indexOf(this.currentStep());
    if (idx > 0) this.currentStep.set(order[idx - 1] as TopicCreateStep);
  }

  onTopicUpdate(updates: Partial<Topic>) {
    this.topicModel.update(t => ({ ...t, ...updates }));
    this.hasChanges.set(true);
    if (updates.id) {
      this.membersResource.reload();
      this.invitesResource.reload();
    }
  }

  onImageFileUpdate(file: File | null) {
    this.imageFile.set(file);
    this.hasChanges.set(true);
  }

  onDiscussionChange(d: DiscussionData) {
    this.discussion.set(d);
    this.hasChanges.set(true);
  }

  onGroupsAdded(groups: TopicMemberGroup[]) {
    this.addedGroups.set(groups);
    this.hasChanges.set(true);
  }

  onGroupRemoved(group: TopicMemberGroup) {
    this.addedGroups.update(gs => gs.filter(g => g.id !== group.id));
    this.groupsToRemove.update(gs => [...gs, group]);
    this.hasChanges.set(true);
  }

  saveToSettings() {
    const t = this.topicModel();
    if (!t.id) {
      // Topic not yet created (e.g. eager create failed) — create now
      this.createTopicEagerly();
      return;
    }

    const patchAndUpload$ = this.topicService.patch(t).pipe(
      switchMap((updated) => {
        this.topicModel.set(updated);
        return this.uploadPendingImage(updated.id!);
      }),
      catchError(() => {
        this.notification.showRaw('error', 'VIEWS.TOPIC_CREATE.ERROR_SAVE_FAILED');
        return of(null);
      })
    );

    this.isLoading.set(true);
    patchAndUpload$.subscribe(() => {
      this.isLoading.set(false);
      this.onStepChange('settings', true);
    });
  }

  transitionToPreview() {
    const t = this.topicModel();
    const disc = this.discussion();

    if (!t.id || !disc.question) {
      this.onStepChange('preview');
      return;
    }

    this.isLoading.set(true);
    const save$ = t.discussionId
      ? this.discussionService.update(t.id, t.discussionId, disc)
      : this.discussionService.create(t.id, disc);

    save$.pipe(catchError(() => of(null))).subscribe((d) => {
      if (d) this.topicModel.update(current => ({ ...current, discussionId: d.id }));
      this.isLoading.set(false);
      this.onStepChange('preview', true);
    });
  }

  private saveGroups(topicId: string): Observable<unknown> {
    const addOps = this.addedGroups().map(g => this.groupMemberTopicService.addTopic(g.id, topicId, g.level || 'read'));
    const removeOps = this.groupsToRemove().map(g => this.groupMemberTopicService.removeTopicFromGroup(g.id, topicId));
    if (addOps.length === 0 && removeOps.length === 0) {
      return of(null);
    }
    return forkJoin([...addOps, ...removeOps]).pipe(
      catchError(() => of(null))
    );
  }

  saveAsDraft() {
    const t = this.topicModel();
    if (!t.id) {
      this.notification.showRaw('info', 'VIEWS.TOPIC_CREATE.SAVE_FIRST_TO_INVITE');
      return;
    }

    this.isLoading.set(true);
    this.topicService.patch(t).pipe(
      switchMap((savedTopic) => {
        this.topicModel.set(savedTopic);
        const disc = this.discussion();
        const discId = t.discussionId || savedTopic.discussionId;
        const discSave$: Observable<Discussion | null> = disc.question?.trim()
          ? (discId
              ? this.discussionService.update(savedTopic.id!, discId, disc)
              : this.discussionService.create(savedTopic.id!, disc))
          : of(null);
        return forkJoin({
          image: this.uploadPendingImage(savedTopic.id!),
          groups: this.saveGroups(savedTopic.id!),
          discussion: discSave$.pipe(catchError(() => of(null)))
        });
      })
    ).subscribe({
      next: () => {
        this.isLoading.set(false);
        this.groupsToRemove.set([]);
        this.notification.success(
          'VIEWS.TOPIC_CREATE.NOTIFICATION_DRAFT_SUCCESS_MESSAGE',
          'VIEWS.TOPIC_CREATE.NOTIFICATION_DRAFT_SUCCESS_TITLE'
        );
        this.hasChanges.set(false);
        const lang = this.translate.currentLang() || 'en';
        const grId = this.sourceGroupId();
        if (grId) {
          this.router.navigate(['/', lang, 'groups', grId]);
        } else {
          this.router.navigate(['/', lang, 'topics', this.topicModel().id]);
        }
      },
      error: () => {
        this.isLoading.set(false);
        this.notification.showRaw('error', 'VIEWS.TOPIC_CREATE.ERROR_SAVE_FAILED');
      }
    });
  }

  publishTopic() {
    if (this.isPublishing()) return;
    const t = this.topicModel();
    const disc = this.discussion();
    if (!t.title?.trim() || !disc.question?.trim()) return;
    this.isPublishing.set(true);
    this.isLoading.set(true);
    const isNewOrDraft = t.status === 'draft';

    const visibility = t.visibility || 'public';
    const topicSave$ = t.id
      ? this.topicService.patch({ ...t, status: 'inProgress', visibility })
      : this.topicService.save({ ...t, status: 'inProgress', visibility });

    topicSave$.pipe(
      switchMap((savedTopic) => {
        const groupsSave$ = this.saveGroups(savedTopic.id!);
        const discId = t.discussionId || savedTopic.discussionId;
        const discSave$: Observable<Discussion | null> = disc.question
          ? (discId
              ? this.discussionService.update(savedTopic.id!, discId, disc)
              : this.discussionService.create(savedTopic.id!, disc))
          : of(null);

        return forkJoin({
          topic: of(savedTopic),
          image: this.uploadPendingImage(savedTopic.id!),
          groups: groupsSave$,
          discussion: discSave$.pipe(catchError(() => of(null)))
        });
      }),
      catchError(() => {
        this.isLoading.set(false);
        this.isPublishing.set(false);
        this.notification.showRaw('error', 'VIEWS.TOPIC_CREATE.ERROR_PUBLISH_FAILED');
        return of(null);
      })
    ).subscribe((result) => {
      if (!result) return;
      const savedTopic = result.topic;
      this.topicModel.set(savedTopic);
      this.isLoading.set(false);
      this.groupsToRemove.set([]);

      const successMessage = isNewOrDraft
        ? 'VIEWS.TOPIC_CREATE.NOTIFICATION_SUCCESS_MESSAGE'
        : 'VIEWS.TOPIC_EDIT.NOTIFICATION_SUCCESS_MESSAGE';

      this.notification.success(successMessage);

      this.hasChanges.set(false);
      this.router.navigate(['/', this.translate.currentLang() || 'en', 'topics', savedTopic.id]).then(() => {
        this.isPublishing.set(false);
        if (isNewOrDraft && !this.dialog.hasOpenDialog?.(TopicInviteDialogComponent)) {
          this.dialog.open(TopicInviteDialogComponent, {
            data: { topic: savedTopic }
          });
        }
      }, () => {
        this.isPublishing.set(false);
      });
    });
  }

  inviteEditors() {
    const topic = this.topicModel();
    if (topic.id) {
      if (this.dialog.hasOpenDialog?.(TopicInviteDialogComponent)) return;
      const openDialog = (t: Partial<Topic>) => {
        this.dialog.open(TopicInviteDialogComponent, {
          data: { topic: t as Topic, allowedLevels: ['edit', 'admin'] }
        }).afterClosed().subscribe(() => {
          this.membersResource.reload();
          this.invitesResource.reload();
        });
      };
      if (this.hasChanges() && topic.title?.trim()) {
        this.topicService.patch({ ...topic, id: topic.id }).pipe(take(1)).subscribe({
          next: (patched) => {
            const updated = { ...topic, ...patched };
            this.topicModel.set(updated);
            openDialog(updated);
          },
          error: () => openDialog(topic)
        });
      } else {
        openDialog(topic);
      }
    } else {
      this.notification.showRaw('info', 'VIEWS.TOPIC_CREATE.SAVE_FIRST_TO_INVITE');
    }
  }

  doDeleteTopic() {
    const topicId = this.topicModel().id;
    if (!topicId) return;

    const dialogRef = this.dialog.open(ConfirmDialogComponent, {
      data: {
        level: 'delete',
        heading: 'MODALS.TOPIC_DELETE_CONFIRM_HEADING',
        title: 'MODALS.TOPIC_DELETE_CONFIRM_TXT_ARE_YOU_SURE',
        description: 'MODALS.TOPIC_DELETE_CONFIRM_TXT_NO_UNDO',
        points: ['MODALS.TOPIC_DELETE_CONFIRM_TXT_TOPIC_DELETED', 'MODALS.TOPIC_DELETE_CONFIRM_TXT_DISCUSSION_DELETED', 'MODALS.TOPIC_DELETE_CONFIRM_TXT_TOPIC_REMOVED_FROM_GROUPS'],
        confirmBtn: 'MODALS.TOPIC_DELETE_CONFIRM_YES',
        closeBtn: 'MODALS.TOPIC_DELETE_CONFIRM_NO'
      }
    });

    dialogRef.afterClosed().pipe(take(1)).subscribe(result => {
      if (result === true) {
        this.isLoading.set(true);
        this.topicService.delete({ id: topicId }).pipe(take(1)).subscribe({
          next: () => {
            this.isLoading.set(false);
            this.hasChanges.set(false);
            this.router.navigate(['/', this.translate.currentLang() || 'en', 'my', 'topics']);
          },
          error: () => {
            this.isLoading.set(false);
            this.notification.error('VIEWS.TOPIC_CREATE.ERROR_SAVE_FAILED');
          }
        });
      }
    });
  }

  hasUnsavedChanges(): boolean {
    return this.hasChanges();
  }

  removeChanges() {
    const topicId = this.topicModel().id;
    if (topicId && this.isEagerlyCreated()) {
      this.topicService.delete({ id: topicId }).pipe(take(1)).subscribe();
    }
  }
}
