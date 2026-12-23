import { Component, OnInit, signal, inject, ChangeDetectionStrategy, computed } from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { Location } from '@angular/common';
import { form, required } from '@angular/forms/signals';
import { ActivatedRoute, Router } from '@angular/router';
import { TranslateDirective, TranslateService } from '@ngx-translate/core';
import { TopicService } from '../../../core/services/topic.service';
import { TopicIdeationService } from '../../../core/services/topic-ideation.service';
import { UploadService } from '../../../core/services/upload.service';
import { NotificationService } from '../../../core/services/notification.service';
import { Topic, TopicAttachment, TopicGroup } from '../../../core/interfaces/topic';
import { Ideation } from '../../../core/interfaces/ideation';
import { StepConfig } from '../../../shared/components/step-navigator/step-navigator.component';
import { CreateWizardShellComponent } from '../../../shared/components/create-wizard-shell/create-wizard-shell.component';
import { StepTopicInfoComponent } from '../topic-create/components/step-topic-info/step-topic-info.component';
import { StepTopicSettingsComponent } from '../topic-create/components/step-topic-settings/step-topic-settings.component';
import { StepIdeationSettingsComponent } from './components/step-ideation-settings/step-ideation-settings.component';
import { StepTopicPreviewComponent } from '../topic-create/components/step-topic-preview/step-topic-preview.component';
import { take, of, forkJoin, catchError, switchMap, map, Observable } from 'rxjs';
import { TopicMemberUser, TopicMemberUserService } from '../../../core/services/topic-member-user.service';
import { TopicInvite, TopicInviteUserService } from '../../../core/services/topic-invite-user.service';
import { TopicAttachmentService } from '../../../core/services/topic-attachment.service';
import { TopicMemberGroupService, TopicMemberGroup as TopicServiceMemberGroup } from '../../../core/services/topic-member-group.service';
import { GroupMemberTopicService } from '../../../core/services/group-member-topic.service';
import { GroupDetailService } from '../../../core/services/group-detail.service';
import { TopicMemberGroup } from '../../../shared/components/topic-settings-panel/topic-settings-panel.component';
import { DialogService } from '../../../shared/dialog/dialog.service';
import { TopicInviteDialogComponent } from '../topic-view/components/topic-invite-dialog/topic-invite-dialog.component';
import { MemberEditorsPanelComponent } from '../../../shared/components/member-editors-panel/member-editors-panel.component';
import { TopicInfoSidebarComponent } from '../topic-view/components/topic-info-sidebar/topic-info-sidebar.component';
import { AnyPipe } from '../../../shared/pipes/any.pipe';
import { ConfirmDialogComponent } from '../../../shared/components/confirm-dialog/confirm-dialog.component';
import { PendingChangesComponent } from '../../../core/guards/pending-changes.guard';

export type IdeationCreateStep = 'info' | 'settings' | 'ideation' | 'preview';

@Component({
  selector: 'cos-ideation-create',
  standalone: true,
  imports: [
    TranslateDirective,
    CreateWizardShellComponent,
    StepTopicInfoComponent,
    StepTopicSettingsComponent,
    StepIdeationSettingsComponent,
    StepTopicPreviewComponent,
    MemberEditorsPanelComponent,
    TopicInfoSidebarComponent,
    AnyPipe
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './ideation-create.component.html',
  styleUrl: './ideation-create.component.scss'
})
export class IdeationCreateComponent implements OnInit, PendingChangesComponent {
  showHelp = signal(false);

  toggleHelp() {
    this.showHelp.update(v => !v);
  }
  private route = inject(ActivatedRoute);
  private router = inject(Router);
  private topicService = inject(TopicService);
  private ideationService = inject(TopicIdeationService);
  private uploadService = inject(UploadService);
  private notification = inject(NotificationService);
  private memberUserService = inject(TopicMemberUserService);
  private inviteUserService = inject(TopicInviteUserService);
  private topicAttachmentService = inject(TopicAttachmentService);
  private topicMemberGroupService = inject(TopicMemberGroupService);
  private groupMemberTopicService = inject(GroupMemberTopicService);
  private groupDetailService = inject(GroupDetailService);
  private dialog = inject(DialogService);
  private location = inject(Location);
  private translate = inject(TranslateService);

  private get currentLang(): string {
    return this.translate.currentLang() || 'en';
  }

  readonly steps: StepConfig[] = [
    { key: 'info', label: 'VIEWS.IDEATION_CREATE.CREATE_TAB_1', icon: 'edit' },
    { key: 'settings', label: 'VIEWS.IDEATION_CREATE.CREATE_TAB_2', icon: 'settings' },
    { key: 'ideation', label: 'VIEWS.IDEATION_CREATE.CREATE_TAB_3', icon: 'activity' },
    { key: 'preview', label: 'VIEWS.IDEATION_CREATE.CREATE_TAB_4', icon: 'eye' }
  ];

  currentStep = signal<IdeationCreateStep>('info');
  imageFile = signal<File | null>(null);
  isLoading = signal(false);
  isPublishing = signal(false);
  hasChanges = signal(false);
  isEagerlyCreated = signal(false);
  isNew = computed(() => !this.topicModel().status || this.topicModel().status === 'draft');

  topicModel = signal<Partial<Topic>>({
    title: '',
    intro: '',
    description: '<html><head></head><body></body></html>',
    visibility: 'private',
    categories: [],
    status: 'draft'
  });

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  topicForm = form(this.topicModel, (path: any) => {
    required(path.title);
  });

  ideationModel = signal<Partial<Ideation>>({
    question: '',
    allowAnonymous: false,
    disableReplies: false
  });

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  ideationForm = form(this.ideationModel, (path: any) => {
    required(path.question);
  });

  addedGroups = signal<TopicMemberGroup[]>([]);
  groupsToRemove = signal<TopicMemberGroup[]>([]);
  sourceGroupId = signal<string | null>(null);
  lockedVisibility = signal<'public' | 'private' | null>(null);

  private membersResource = rxResource<TopicMemberUser[], string | undefined>({
    params: () => this.topicModel().id,
    stream: ({ params: id }: { params: string | undefined }) => {
      if (id) return this.memberUserService.loadItems(id);
      return of([]);
    }
  });
  members = computed(() => this.membersResource.value() ?? []);

  private invitesResource = rxResource<TopicInvite[], string | undefined>({
    params: () => this.topicModel().id,
    stream: ({ params: id }: { params: string | undefined }) => {
      if (id) return this.inviteUserService.loadItems(id);
      return of([]);
    }
  });
  invites = computed(() => this.invitesResource.value() ?? []);

  private attachmentsResource = rxResource<TopicAttachment[], string | undefined>({
    params: () => this.topicModel().id,
    stream: ({ params: id }: { params: string | undefined }) => {
      if (id) {
        return this.topicAttachmentService.getItems({ topicId: id, page: 1, limit: 100, offset: 0 }).pipe(
          map(res => res.rows),
          catchError(() => of([]))
        );
      }
      return of([]);
    }
  });
  attachments = computed(() => this.attachmentsResource.value() ?? []);

  private topicGroupsResource = rxResource<TopicServiceMemberGroup[], string | undefined>({
    params: () => this.topicModel().id,
    stream: ({ params: id }: { params: string | undefined }) => {
      if (id) return this.topicMemberGroupService.loadItems(id).pipe(catchError(() => of([] as TopicServiceMemberGroup[])));
      return of([] as TopicServiceMemberGroup[]);
    }
  });
  previewGroups = computed<TopicGroup[]>(() => {
    const removedIds = new Set(this.groupsToRemove().map(g => g.id));
    const merged = new Map<string, TopicGroup>();
    for (const g of this.topicGroupsResource.value() ?? []) {
      if (g.id && !removedIds.has(g.id)) merged.set(g.id, { ...g } as TopicGroup);
    }
    for (const g of this.addedGroups()) {
      if (g.id && !removedIds.has(g.id)) merged.set(g.id, g);
    }
    return Array.from(merged.values());
  });

  ngOnInit() {
    const topicId = this.route.snapshot.params['topicId'];
    this.route.queryParams?.pipe(take(1)).subscribe({
      next: (params) => {
        const grId = params['groupId'];
        if (grId) {
          this.sourceGroupId.set(grId);
          this.groupDetailService.loadGroup(grId).pipe(take(1), catchError(() => of(null))).subscribe({
            next: (group) => {
              if (group) {
                const vis = group.visibility === 'public' ? 'public' : 'private';
                this.lockedVisibility.set(vis);
                this.onGroupsAdded([{ ...group, level: 'read' }]);
                this.onTopicUpdate({ visibility: vis });
              }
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
      this.createEagerly();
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
        if (topic.ideationId && topic.ideationId !== 'undefined') {
          this.ideationService.get({ topicId: topic.id, ideationId: topic.ideationId }).subscribe({
            next: (ideation) => {
              this.ideationModel.set({
                ...ideation,
                question: (ideation.question || '').trim()
              });
            },
            error: (err) => console.error('Failed to load ideation:', err)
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

  private createEagerly() {
    this.isLoading.set(true);
    const initialPayload = {
      description: '<html><head></head><body></body></html>',
      status: 'draft',
      visibility: 'private'
    };
    this.topicService.save(initialPayload).pipe(
      take(1),
      switchMap((savedTopic) => {
        this.topicModel.update(current => ({
          ...savedTopic,
          title: current.title || savedTopic.title,
          intro: current.intro || savedTopic.intro,
          visibility: this.lockedVisibility() ?? savedTopic.visibility
        }));
        this.membersResource.reload();
        this.invitesResource.reload();
        const ideationData = { ...this.ideationModel(), topicId: savedTopic.id || '', question: ' ' };
        return this.ideationService.save(ideationData);
      })
    ).subscribe({
      next: (savedIdeation) => {
        this.ideationModel.set({
          ...savedIdeation,
          question: (savedIdeation.question || '').trim()
        });
        this.isLoading.set(false);
        this.isEagerlyCreated.set(true);
        this.hasChanges.set(true);
        const createdId = this.topicModel().id;
        const grId = this.sourceGroupId();
        if (grId && createdId) {
          this.groupMemberTopicService.addTopic(grId, createdId, 'read').pipe(take(1), catchError(() => of(null))).subscribe();
        }
        this.router.navigate([createdId], { relativeTo: this.route, replaceUrl: true, queryParamsHandling: 'preserve', state: { eagerlyCreated: true } });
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
      const targetStep = step as IdeationCreateStep;
      if (!skipPersist && prevStep !== targetStep) {
        this.persistStepChanges(prevStep);
      }
      this.currentStep.set(targetStep);
      if (step === 'preview') {
        this.loadDescription();
        this.attachmentsResource.reload();
        this.topicGroupsResource.reload();
      }
    }
  }

  private persistStepChanges(step: IdeationCreateStep) {
    const t = this.topicModel();
    if (!t.id) return;
    if (step === 'info') {
      this.topicService.patch(this.buildTopicPatchPayload()).pipe(
        take(1),
        switchMap((updated) => {
          if (updated) {
            this.topicModel.update(current => ({
              ...updated,
              visibility: this.lockedVisibility() ?? current.visibility ?? updated.visibility
            }));
          }
          return this.uploadPendingImage(updated?.id || t.id!);
        }),
        catchError(() => of(null))
      ).subscribe();
    } else if (step === 'settings') {
      forkJoin([
        this.savePendingGroups(t.id),
        this.topicService.patch(this.buildTopicPatchPayload() as Topic)
      ]).pipe(take(1), catchError(() => of(null))).subscribe(() => {
        this.addedGroups.set([]);
        this.groupsToRemove.set([]);
      });
    } else if (step === 'ideation') {
      this.saveIdeation().pipe(take(1), catchError(() => of(null))).subscribe();
    }
  }

  private saveIdeation(): Observable<Ideation | null> {
    const t = this.topicModel();
    if (!t.id) return of(null);
    const hasId = Boolean(this.ideationModel().id && this.ideationModel().id !== 'undefined');
    const payload = this.buildIdeationPayload(t.id, hasId);
    if (!hasId && !(payload.question || '').trim()) {
      return of(null);
    }
    const req$ = hasId
      ? this.ideationService.update(payload)
      : this.ideationService.save(payload);
    return req$.pipe(
      map((saved) => {
        if (saved) {
          this.ideationModel.set({
            ...this.ideationModel(),
            ...saved,
            question: (saved.question || '').trim()
          });
        }
        return saved;
      })
    );
  }

  private transitionToPreview() {
    this.isLoading.set(true);
    this.saveIdeation().pipe(
      take(1),
      catchError(() => of(null))
    ).subscribe(() => {
      this.isLoading.set(false);
      this.onStepChange('preview', true);
    });
  }

  private loadDescription() {
    const id = this.topicModel().id;
    if (!id) return;

    this.topicService.readDescription(id).pipe(take(1)).subscribe({
      next: (topic) => {
        this.topicModel.update((t: Partial<Topic>) => ({ ...t, description: topic.description }));
      }
    });
  }

  canNavigateTo(step: string): boolean {
    if (step === 'info') return true;
    if (!this.topicModel().title) return false;
    if (step === 'preview' && !this.ideationModel().question?.trim()) return false;
    return true;
  }

  isFooterNextDisabled(): boolean {
    if (this.isLoading()) return true;
    if (this.currentStep() === 'info' && !this.topicModel().title?.trim()) return true;
    if (this.currentStep() === 'ideation' && !this.ideationModel().question?.trim()) return true;
    if (this.currentStep() === 'preview' && (!this.topicModel().title?.trim() || !this.ideationModel().question?.trim())) return true;
    return false;
  }

  handleFooterContinue() {
    switch (this.currentStep()) {
      case 'info': this.saveToSettings(); break;
      case 'settings': this.saveGroupsAndContinue(); break;
      case 'ideation': this.transitionToPreview(); break;
      case 'preview': this.onPublish(); break;
    }
  }

  private buildTopicPatchPayload(overrides: Partial<Topic> = {}): Partial<Topic> {
    const merged: Partial<Topic> = { ...this.topicModel(), ...overrides };
    if (typeof merged.intro === 'string' && !merged.intro.trim()) {
      merged.intro = null;
    }
    return merged;
  }

  private savePendingGroups(topicId: string): Observable<unknown> {
    const addOps = this.addedGroups().map(g => this.groupMemberTopicService.addTopic(g.id, topicId, g.level || 'read'));
    const removeOps = this.groupsToRemove().map(g => this.groupMemberTopicService.removeTopicFromGroup(g.id, topicId));
    if (addOps.length === 0 && removeOps.length === 0) {
      return of(null);
    }
    return forkJoin([...addOps, ...removeOps]).pipe(
      catchError(() => of(null))
    );
  }

  private saveGroupsAndContinue() {
    const topicId = this.topicModel().id;
    if (!topicId) return;

    this.isLoading.set(true);
    forkJoin([
      this.savePendingGroups(topicId),
      this.topicService.patch(this.buildTopicPatchPayload() as Topic)
    ]).pipe(
      catchError(() => of(null))
    ).subscribe(() => {
      this.isLoading.set(false);
      this.addedGroups.set([]);
      this.groupsToRemove.set([]);
      this.onStepChange('ideation', true);
    });
  }

  onFooterClose() {
    const topicId = this.topicModel().id;
    if (topicId) {
      void this.router.navigate(['/', this.currentLang, 'topics', topicId]);
    } else {
      void this.router.navigate(['/', this.currentLang, 'my', 'topics']);
    }
  }

  handleFooterBack() {
    const order = this.steps.map(s => s.key);
    const idx = order.indexOf(this.currentStep());
    if (idx > 0) this.currentStep.set(order[idx - 1] as IdeationCreateStep);
  }

  onTopicUpdate(updates: Partial<Topic>) {
    this.topicModel.update((t: Partial<Topic>) => ({ ...t, ...updates }));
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

  onIdeationUpdate(updates: Partial<Ideation>) {
    this.ideationModel.update((i: Partial<Ideation>) => ({ ...i, ...updates }));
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
            this.topicModel.set(uploaded as Partial<Topic>);
          }
        }
        this.imageFile.set(null);
        return uploaded;
      }),
      catchError(() => of(null))
    );
  }

  saveToSettings() {
    const t = this.topicModel();
    if (!t.id) {
      this.createEagerly();
      return;
    }

    this.isLoading.set(true);
    this.topicService.patch(this.buildTopicPatchPayload()).pipe(
      switchMap((updated) => {
        this.topicModel.set(updated);
        return this.uploadPendingImage(updated.id || t.id || '');
      })
    ).subscribe({
      next: () => {
        this.isLoading.set(false);
        this.onStepChange('settings', true);
      },
      error: () => {
        this.isLoading.set(false);
        this.notification.showRaw('error', 'VIEWS.TOPIC_CREATE.ERROR_SAVE_FAILED');
      }
    });
  }

  private normalizeDemographicsConfig(
    allowAnonymous?: boolean,
    config?: Ideation['demographicsConfig'],
    forUpdate = false
  ): Ideation['demographicsConfig'] {
    if (!allowAnonymous || !config) {
      return forUpdate ? {} : null;
    }

    const allowedKeys = ['age', 'gender', 'residence'];
    const normalized: NonNullable<Ideation['demographicsConfig']> = {};
    for (const key of allowedKeys) {
      if (config[key]?.required === true) {
        normalized[key] = { required: true };
      }
    }

    if (Object.keys(normalized).length === 0) {
      return forUpdate ? {} : null;
    }
    return normalized;
  }

  private buildIdeationPayload(topicId: string, forUpdate: boolean) {
    const current = this.ideationModel();
    const trimmedQuestion = (current.question || '').trim();
    const payload: {
      topicId: string;
      id?: string;
      ideationId?: string;
      question?: string;
      deadline: string | Date | null;
      allowAnonymous: boolean;
      disableReplies: boolean;
      template: string;
      demographicsConfig: Ideation['demographicsConfig'];
    } = {
      topicId,
      deadline: current.deadline || null,
      allowAnonymous: !!current.allowAnonymous,
      disableReplies: !!current.disableReplies,
      template: current.template ?? '',
      demographicsConfig: this.normalizeDemographicsConfig(current.allowAnonymous, current.demographicsConfig, forUpdate)
    };
    if (forUpdate && current.id && current.id !== 'undefined') {
      payload.id = current.id;
      payload.ideationId = current.id;
    }
    if (trimmedQuestion) {
      payload.question = trimmedQuestion;
    } else if (!forUpdate) {
      payload.question = ' ';
    }
    return payload;
  }

  saveAsDraft() {
    const t = this.topicModel();
    if (!t.id) return;
    this.isLoading.set(true);
    this.topicService.patch(this.buildTopicPatchPayload()).pipe(
      take(1),
      switchMap((updated) => this.uploadPendingImage(updated?.id || t.id || '')),
      switchMap(() => this.savePendingGroups(t.id || '')),
      switchMap(() => {
        const hasId = Boolean(this.ideationModel().id && this.ideationModel().id !== 'undefined');
        const payload = this.buildIdeationPayload(t.id || '', hasId);
        if (hasId) {
          return this.ideationService.update(payload).pipe(take(1));
        }
        if ((payload.question || '').length > 0) {
          return this.ideationService.save(payload).pipe(take(1));
        }
        return of(null);
      })
    ).subscribe({
      next: () => {
        this.isLoading.set(false);
        this.notification.success(
          'VIEWS.TOPIC_CREATE.NOTIFICATION_DRAFT_SUCCESS_MESSAGE',
          'VIEWS.TOPIC_CREATE.NOTIFICATION_DRAFT_SUCCESS_TITLE'
        );
        this.hasChanges.set(false);
        const grId = this.sourceGroupId();
        if (grId) {
          void this.router.navigate(['/', this.currentLang, 'groups', grId]);
        } else {
          void this.router.navigate(['/', this.currentLang, 'topics', t.id]);
        }
      },
      error: () => {
        this.isLoading.set(false);
        this.notification.showRaw('error', 'VIEWS.TOPIC_CREATE.ERROR_SAVE_FAILED');
      }
    });
  }

  onPublish() {
    if (this.isPublishing()) return;
    const t = this.topicModel();
    if (!t.id || !t.title?.trim() || !this.ideationModel().question?.trim()) return;
    const isDraft = !t.status || t.status === 'draft';
    this.isPublishing.set(true);
    this.isLoading.set(true);
    const hasId = Boolean(this.ideationModel().id && this.ideationModel().id !== 'undefined');
    const payload = this.buildIdeationPayload(t.id, hasId);
    const ideationRequest$ = hasId
      ? this.ideationService.update(payload)
      : this.ideationService.save(payload);

    ideationRequest$.pipe(
      take(1),
      switchMap((savedIdeation) => {
        if (savedIdeation) {
          this.ideationModel.set({
            ...this.ideationModel(),
            ...savedIdeation,
            question: (savedIdeation.question || '').trim()
          });
        }
        return this.uploadPendingImage(t.id || '');
      }),
      switchMap(() => this.savePendingGroups(t.id || '')),
      switchMap(() => this.topicService.patch(this.buildTopicPatchPayload({ status: 'ideation' })).pipe(take(1)))
    ).subscribe({
      next: (savedTopic) => {
        const topicId = savedTopic?.id || t.id;
        const publishedTopic = { ...this.topicModel(), ...savedTopic, status: 'ideation' } as Topic;
        this.topicModel.set(publishedTopic);
        this.isLoading.set(false);
        this.hasChanges.set(false);
        this.addedGroups.set([]);
        this.groupsToRemove.set([]);
        this.topicService.reloadTopic();
        this.notification.success(
          isDraft ? 'VIEWS.TOPIC_CREATE.NOTIFICATION_SUCCESS_MESSAGE' : 'VIEWS.TOPIC_EDIT.NOTIFICATION_SUCCESS_MESSAGE',
          isDraft ? 'VIEWS.TOPIC_CREATE.NOTIFICATION_SUCCESS_TITLE' : 'VIEWS.TOPIC_EDIT.NOTIFICATION_SUCCESS_TITLE'
        );
        void this.router.navigate(['/', this.currentLang, 'topics', topicId]).then(() => {
          this.isPublishing.set(false);
          if (isDraft && !this.dialog.hasOpenDialog?.(TopicInviteDialogComponent)) {
            this.dialog.open(TopicInviteDialogComponent, {
              data: { topic: publishedTopic }
            });
          }
        }, () => {
          this.isPublishing.set(false);
        });
      },
      error: (err: { error?: { status?: { message?: string } } }) => {
        this.isLoading.set(false);
        this.isPublishing.set(false);
        const apiMsg = err?.error?.status?.message;
        if (typeof apiMsg === 'string' && apiMsg.trim()) {
          this.notification.showRaw('error', apiMsg);
        } else {
          this.notification.error('MSG_ERROR_50000');
        }
      }
    });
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
            void this.router.navigate(['/', this.currentLang, 'my', 'topics']);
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

