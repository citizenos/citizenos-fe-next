import { Location } from '@angular/common';
import { Component, OnInit, signal, inject, ChangeDetectionStrategy, computed } from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { form, required } from '@angular/forms/signals';
import { ActivatedRoute, Router } from '@angular/router';
import { TranslateDirective, TranslateService } from '@ngx-translate/core';
import { TopicService } from '../../../core/services/topic.service';
import { TopicVoteService } from '../../../core/services/topic-vote.service';
import { NotificationService } from '../../../core/services/notification.service';
import { UploadService } from '../../../core/services/upload.service';
import { Topic } from '../../../core/interfaces/topic';
import { VoteWithOptions } from '../../../core/interfaces/vote';
import { StepConfig } from '../../../shared/components/step-navigator/step-navigator.component';
import { CreateWizardShellComponent } from '../../../shared/components/create-wizard-shell/create-wizard-shell.component';
import { StepTopicInfoComponent } from '../topic-create/components/step-topic-info/step-topic-info.component';
import { StepTopicSettingsComponent } from '../topic-create/components/step-topic-settings/step-topic-settings.component';
import { StepVoteSettingsComponent } from './components/step-vote-settings/step-vote-settings.component';
import { StepTopicPreviewComponent } from '../topic-create/components/step-topic-preview/step-topic-preview.component';
import { switchMap, take, of, forkJoin, catchError, map, Observable } from 'rxjs';
import { TopicMemberUser, TopicMemberUserService } from '../../../core/services/topic-member-user.service';
import { TopicInvite, TopicInviteUserService } from '../../../core/services/topic-invite-user.service';
import { GroupMemberTopicService } from '../../../core/services/group-member-topic.service';
import { GroupDetailService } from '../../../core/services/group-detail.service';
import { TopicMemberGroup } from '../../../shared/components/topic-settings-panel/topic-settings-panel.component';
import { DialogService } from '../../../shared/dialog/dialog.service';
import { TopicInviteDialogComponent } from '../topic-view/components/topic-invite-dialog/topic-invite-dialog.component';
import { MemberEditorsPanelComponent } from '../../../shared/components/member-editors-panel/member-editors-panel.component';
import { ConfirmDialogComponent } from '../../../shared/components/confirm-dialog/confirm-dialog.component';
import { PendingChangesComponent } from '../../../core/guards/pending-changes.guard';

export type VoteCreateStep = 'info' | 'settings' | 'voting' | 'preview';

@Component({
  selector: 'cos-vote-create',
  standalone: true,
  imports: [
    TranslateDirective,
    CreateWizardShellComponent,
    StepTopicInfoComponent,
    StepTopicSettingsComponent,
    StepVoteSettingsComponent,
    StepTopicPreviewComponent,
    MemberEditorsPanelComponent
    ],
    changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './vote-create.component.html',
  styleUrl: './vote-create.component.scss'
})
export class VoteCreateComponent implements OnInit, PendingChangesComponent {
  private route = inject(ActivatedRoute);
  private router = inject(Router);
  private topicService = inject(TopicService);
  private voteService = inject(TopicVoteService);
  private notification = inject(NotificationService);
  private memberUserService = inject(TopicMemberUserService);
  private inviteUserService = inject(TopicInviteUserService);
  private groupMemberTopicService = inject(GroupMemberTopicService);
  private groupDetailService = inject(GroupDetailService);
  private uploadService = inject(UploadService);
  private dialog = inject(DialogService);
  private translate = inject(TranslateService);
  private location = inject(Location);

  readonly steps: StepConfig[] = [
    { key: 'info', label: 'VIEWS.VOTE_CREATE.CREATE_TAB_1', icon: 'edit' },
    { key: 'settings', label: 'VIEWS.VOTE_CREATE.CREATE_TAB_2', icon: 'settings' },
    { key: 'voting', label: 'VIEWS.VOTE_CREATE.CREATE_TAB_3', icon: 'check' },
    { key: 'preview', label: 'VIEWS.VOTE_CREATE.CREATE_TAB_4', icon: 'eye' }
  ];

  currentStep = signal<VoteCreateStep>('info');
  isLoading = signal(false);
  isPublishing = signal(false);
  hasChanges = signal(false);
  isEagerlyCreated = signal(false);
  showHelp = signal(false);
  isNew = computed(() => !this.topicModel().status || this.topicModel().status === 'draft');

  toggleHelp() {
    this.showHelp.update(v => !v);
  }

  topicModel = signal<Partial<Topic>>({
    title: '',
    intro: '',
    description: '<html><head></head><body></body></html>',
    visibility: 'private',
    categories: [],
    status: 'draft'
  });

  topicForm = form(this.topicModel, (path) => {
    required(path.title!);
  });

  voteModel = signal<Partial<VoteWithOptions>>({
    question: '',
    type: 'regular',
    authType: 'soft',
    options: [{ value: 'Yes' }, { value: 'No' }],
    minChoices: 1,
    maxChoices: 1,
    delegationIsAllowed: false,
    autoClose: [{ value: 'allMembersVoted', enabled: false }],
    endsAt: null
  });

  voteForm = form(this.voteModel, (path) => {
    required(path.question!);
  });

  addedGroups = signal<TopicMemberGroup[]>([]);
  groupsToRemove = signal<TopicMemberGroup[]>([]);
  sourceGroupId = signal<string | null>(null);
  lockedVisibility = signal<'public' | 'private' | null>(null);
  imageFile = signal<File | null>(null);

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
        if (topic.voteId) {
          this.voteService.get({ topicId: topic.id, voteId: topic.voteId }).subscribe({
            next: (vote: VoteWithOptions) => {
              const options = Array.isArray(vote.options) ? vote.options : (vote.options?.rows || []);
              this.voteModel.set({
                ...vote,
                question: (vote.description || '').trim() || undefined,
                options
              });
            },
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
          intro: current.intro || savedTopic.intro
        }));
        this.membersResource.reload();
        this.invitesResource.reload();
        const voteData = {
          ...this.voteModel(),
          topicId: savedTopic.id,
          description: this.voteModel().question || ' '
        };
        return this.voteService.save(voteData);
      })
    ).subscribe({
      next: (savedVote: VoteWithOptions) => {
        const options = Array.isArray(savedVote.options) ? savedVote.options : (savedVote.options?.rows || []);
        this.voteModel.set({
          ...savedVote,
          question: (savedVote.description || '').trim() || undefined,
          options
        });
        this.isLoading.set(false);
        this.isEagerlyCreated.set(true);
        this.hasChanges.set(true);
        const createdId = savedVote.topicId || this.topicModel().id;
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
    if (step === 'preview' && !this.isVoteValid()) return;
    const prevStep = this.currentStep();
    const targetStep = step as VoteCreateStep;
    if (!skipPersist && prevStep !== targetStep) {
      this.persistStepChanges(prevStep);
    }
    this.currentStep.set(targetStep);
    if (step === 'preview') {
      const currentOptions = this.getCleanVoteOptions();
      this.voteModel.update(v => ({ ...v, options: currentOptions }));
      this.loadDescription();
    }
  }

  private persistStepChanges(step: VoteCreateStep) {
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
      forkJoin([
        this.savePendingGroups(t.id),
        this.topicService.patch(t as Partial<Topic> & { id: string })
      ]).pipe(take(1), catchError(() => of(null))).subscribe(() => {
        this.groupsToRemove.set([]);
      });
    } else if (step === 'voting') {
      this.saveVoteDraft(t.id).pipe(take(1), catchError(() => of(null))).subscribe();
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

  private saveVoteDraft(topicId: string): Observable<VoteWithOptions | null> {
    const currentVote = this.voteModel();
    const trimmedQuestion = (currentVote.question || '').trim();
    const cleanOptions = this.getCleanVoteOptions();
    if (!currentVote.id && !trimmedQuestion) {
      return of(null);
    }
    const voteData: Partial<VoteWithOptions> & { topicId: string } = {
      ...currentVote,
      topicId,
      options: cleanOptions,
      type: currentVote.type === 'ideation' ? 'multiple' : currentVote.type,
    };
    if (trimmedQuestion) {
      voteData.description = trimmedQuestion;
    } else {
      delete voteData.description;
    }
    const request = currentVote.id ? this.voteService.update(voteData) : this.voteService.save(voteData);
    return request.pipe(
      take(1),
      map((savedVote) => {
        if (savedVote?.id) {
          this.voteModel.update(v => ({ ...v, id: savedVote.id }));
        }
        return savedVote;
      })
    );
  }

  private transitionToPreview() {
    const t = this.topicModel();
    if (!t.id || !this.isVoteValid()) return;
    this.isLoading.set(true);
    this.saveVoteDraft(t.id).pipe(
      catchError(() => of(null))
    ).subscribe(() => {
      this.isLoading.set(false);
      this.onStepChange('preview', true);
    });
  }

  onImageFileUpdate(file: File | null) {
    this.imageFile.set(file);
    this.hasChanges.set(true);
  }

  private getCleanVoteOptions() {
    const v = this.voteModel();
    const options = Array.isArray(v.options) ? v.options : (v.options?.rows || []);
    return options
      .map((o) => ({ ...o, value: (o.value || '').trim() }))
      .filter((o) => o.value.length > 0);
  }

  private isVoteValid(): boolean {
    const v = this.voteModel();
    if (!v.question?.trim()) return false;
    const options = Array.isArray(v.options) ? v.options : (v.options?.rows || []);
    const hasOverlong = options.some((o: { value?: string }) => (o.value || '').trim().length > 200);
    if (hasOverlong) return false;
    const validOptionsCount = options.filter((o: { value?: string }) => {
      const len = (o.value || '').trim().length;
      return len > 0 && len <= 200;
    }).length;
    return validOptionsCount >= 2;
  }

  private loadDescription() {
    const id = this.topicModel().id;
    if (!id) return;

    this.topicService.readDescription(id).pipe(take(1)).subscribe({
      next: (topic) => {
        this.topicModel.update((t) => ({ ...t, description: topic.description }));
      }
    });
  }

  isFooterNextDisabled(): boolean {
    if (this.isLoading()) return true;
    if (this.currentStep() === 'info') return !this.topicModel().title?.trim();
    if (this.currentStep() === 'voting') {
      return !this.isVoteValid();
    }
    if (this.currentStep() === 'preview') {
      return !this.topicModel().title?.trim() || !this.isVoteValid();
    }
    return false;
  }

  handleFooterContinue() {
    switch (this.currentStep()) {
      case 'info': this.saveToSettings(); break;
      case 'settings': this.saveGroupsAndContinue(); break;
      case 'voting': this.transitionToPreview(); break;
      case 'preview': this.onPublish(); break;
    }
  }

  private saveGroupsAndContinue() {
    const topicId = this.topicModel().id;
    if (!topicId) return;

    this.isLoading.set(true);
    const addOps = this.addedGroups().map(g => this.groupMemberTopicService.addTopic(g.id, topicId, g.level || 'read'));
    const removeOps = this.groupsToRemove().map(g => this.groupMemberTopicService.removeTopicFromGroup(g.id, topicId));

    forkJoin([...addOps, ...removeOps, this.topicService.patch(this.topicModel() as Partial<Topic> & { id: string })]).pipe(
      catchError(() => of(null))
    ).subscribe(() => {
      this.isLoading.set(false);
      this.groupsToRemove.set([]);
      this.onStepChange('voting', true);
    });
  }

  handleFooterBack() {
    const order = this.steps.map(s => s.key);
    const idx = order.indexOf(this.currentStep());
    if (idx > 0) this.currentStep.set(order[idx - 1] as VoteCreateStep);
  }

  onTopicUpdate(updates: Partial<Topic>) {
    this.topicModel.update((t) => ({ ...t, ...updates }));
    this.hasChanges.set(true);
    if (updates.id) {
      this.membersResource.reload();
      this.invitesResource.reload();
    }
  }

  onVoteUpdate(updates: Partial<VoteWithOptions>) {
    this.voteModel.update((v) => ({ ...v, ...updates }));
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

  saveToSettings() {
    const t = this.topicModel();
    if (!t.id) {
      this.createEagerly();
      return;
    }
    this.isLoading.set(true);
    this.topicService.patch(t).pipe(
      switchMap((updated) => {
        this.topicModel.set(updated);
        return this.uploadPendingImage(updated.id || t.id!);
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

  private savePendingGroups(topicId: string) {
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
    if (!t.id) return;
    this.isLoading.set(true);

    this.topicService.patch(t).pipe(
      take(1),
      switchMap((updated) => this.uploadPendingImage(updated?.id || t.id!)),
      switchMap(() => this.savePendingGroups(t.id!)),
      switchMap(() => this.saveVoteDraft(t.id!))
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
          this.router.navigate(['/', lang, 'topics', t.id]);
        }
      },
      error: () => {
        this.isLoading.set(false);
        this.notification.error('VIEWS.TOPIC_CREATE.ERROR_SAVE_FAILED');
      }
    });
  }

  onPublish() {
    if (this.isPublishing()) return;
    const t = this.topicModel();
    if (!t.id || !t.title?.trim() || !this.isVoteValid()) return;
    this.isPublishing.set(true);
    this.isLoading.set(true);

    const currentVote = this.voteModel();
    const cleanOptions = this.getCleanVoteOptions();
    const voteData = {
      ...currentVote,
      topicId: t.id,
      description: currentVote.question!.trim(),
      options: cleanOptions,
      type: currentVote.type === 'ideation' ? 'multiple' : currentVote.type
    };

    const request = currentVote.id ? this.voteService.update(voteData) : this.voteService.save(voteData);

    request.pipe(
      take(1),
      switchMap((savedVote) => {
        this.voteModel.update(v => ({ ...v, id: savedVote.id }));
        return this.uploadPendingImage(t.id!).pipe(
          switchMap(() => this.savePendingGroups(t.id!)),
          switchMap(() => this.topicService.patch({ ...t, status: 'voting' }).pipe(take(1)))
        );
      })
    ).subscribe({
      next: (savedTopic) => {
        this.isLoading.set(false);
        this.notification.success('VIEWS.TOPIC_CREATE.NOTIFICATION_SUCCESS_MESSAGE');
        this.hasChanges.set(false);
        if (this.dialog.hasOpenDialog?.(TopicInviteDialogComponent)) {
          this.router.navigate(['/', this.translate.currentLang() || 'en', 'topics', savedTopic.id]).finally(() => {
            this.isPublishing.set(false);
          });
          return;
        }
        this.dialog.open(TopicInviteDialogComponent, {
          data: { topic: savedTopic }
        }).afterClosed().subscribe(() => {
          this.router.navigate(['/', this.translate.currentLang() || 'en', 'topics', savedTopic.id]).finally(() => {
            this.isPublishing.set(false);
          });
        });
      },
      error: () => {
        this.isLoading.set(false);
        this.isPublishing.set(false);
        this.notification.error('VIEWS.TOPIC_CREATE.ERROR_PUBLISH_FAILED');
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

