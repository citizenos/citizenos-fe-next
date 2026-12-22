import { Service, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable, shareReplay, switchMap, map, take, Subject, startWith } from 'rxjs';
import { Router } from '@angular/router';

import { Topic, TopicAttachment, TopicGroup } from '../interfaces/topic';
import { ApiResponse } from '../interfaces/api-response';
import { ConfigStore } from '../state/config.store';
import { UserStore } from '../state/user.store';
import { DialogService } from '../../shared/dialog/dialog.service';
import { ConfirmDialogComponent } from '../../shared/components/confirm-dialog/confirm-dialog.component';

interface ConfirmDialogTemplate {
  level?: string;
  heading: string;
  title: string;
  description: string;
  points: string[];
  closeBtn: string;
  confirmBtn: string;
}

type TopicUpdateFields = Pick<Topic, 'visibility' | 'status' | 'categories' | 'endsAt' | 'hashtag' | 'imageUrl' | 'title' | 'intro' | 'contact' | 'country' | 'language'>;
type TopicWithId = Partial<TopicUpdateFields> & { id?: string; topicId?: string };

@Service()
export class TopicService {
  private http = inject(HttpClient);
  private configStore = inject(ConfigStore);
  private userStore = inject(UserStore);
  private dialog = inject(DialogService);
  private router = inject(Router);

  public readonly CATEGORIES = {
    agriculture: "agriculture", animal_protection: "animal_protection",
    arts: "arts", business: "business", civil_society: "civil_society",
    communities: "communities", culture: "culture", defence: "defence",
    democracy: "democracy", diversity: "diversity", education: "education",
    entertainment: "entertainment", environment: "environment", equality: "equality",
    health: "health", human_rights: "human_rights", legal: "legal", media: "media",
    migration: "migration", politics: "politics", public_transportation: "public_transportation",
    religion: "religion", science: "science", social_welfare: "social_welfare",
    sports: "sports", taxes: "taxes", technology: "technology",
    urban_development: "urban_development", work: "work", youth: "youth",
  };

  public readonly STATUSES = {
    draft: 'draft',
    ideation: 'ideation',
    inProgress: 'inProgress',
    voting: 'voting',
    followUp: 'followUp',
    closed: 'closed'
  };

  public readonly VISIBILITY = {
    public: 'public',
    private: 'private'
  };

  public readonly LEVELS = {
    read: 'read',
    edit: 'edit',
    admin: 'admin'
  };

  CATEGORIES_COUNT_MAX = 3;

  public loadTopic$ = new Subject<void>();

  private get apiUrl() {
    return this.configStore.api.baseUrl();
  }

  loadTopic(id: string, params?: Record<string, string | boolean>): Observable<Topic> {
    return this.loadTopic$.pipe(
      startWith(void 0),
      switchMap(() => this.get(id, params)),
      shareReplay({ bufferSize: 1, refCount: true })
    );
  }

  reloadTopic(): void {
    this.loadTopic$.next();
  }

  get(id: string, params?: Record<string, string | boolean>): Observable<Topic> {
    const path = this.getAbsoluteUrlApi(`/topics/${id}`);
    return this.http.get<ApiResponse<Topic>>(path, { withCredentials: true, params, observe: 'body', responseType: 'json' })
      .pipe(map(res => res.data!));
  }

  count(): Observable<number> {
    const path = this.getAbsoluteUrlApi('/topics/count');
    return this.http.get<ApiResponse<number>>(path, { withCredentials: true, observe: 'body', responseType: 'json' })
      .pipe(map(res => res.data!));
  }

  save(data: Partial<Topic>): Observable<Topic> {
    const path = this.getAbsoluteUrlApi('/topics');
    return this.http.post<ApiResponse<Topic>>(path, data, { withCredentials: true, observe: 'body', responseType: 'json' })
      .pipe(map(res => res.data!));
  }

  readDescription(id: string, rev?: string): Observable<Topic> {
    const path = this.getAbsoluteUrlApi(`/topics/${id}/description`);
    const params: Record<string, string> = rev ? { rev } : {};
    return this.http.get<ApiResponse<Topic>>(path, { withCredentials: true, params, observe: 'body', responseType: 'json' })
      .pipe(map(res => res.data!));
  }

  update(data: TopicWithId): Observable<Topic> {
    const updateFields: (keyof TopicUpdateFields)[] = ['visibility', 'status', 'categories', 'endsAt', 'hashtag', 'imageUrl', 'title', 'intro', 'contact', 'country', 'language'];
    const sendData: Partial<TopicUpdateFields> = {};

    updateFields.forEach((field) => {
      if (field in data) {
        (sendData as Record<string, unknown>)[field] = data[field];
      }
    });
    if (typeof sendData.intro === 'string' && !sendData.intro.trim()) {
      sendData.intro = null;
    }

    const topicId = data.id || data.topicId;
    const path = this.getAbsoluteUrlApi(`/topics/${topicId}`);

    return this.http.put<ApiResponse<Topic>>(path, sendData, { withCredentials: true, observe: 'body', responseType: 'json' })
      .pipe(map(res => {
        const responseData = res?.data || {};
        return { ...data, ...responseData } as Topic;
      }));
  }

  revert(topicId: string, rev: number): Observable<Topic> {
    const path = this.getAbsoluteUrlApi(`/topics/${topicId}/revert`);
    return this.http.post<ApiResponse<Topic>>(path, { rev }, { withCredentials: true, observe: 'body', responseType: 'json' })
      .pipe(map(res => res.data!));
  }

  patch(data: TopicWithId): Observable<Topic> {
    const updateFields: (keyof TopicUpdateFields)[] = ['title', 'visibility', 'status', 'categories', 'endsAt', 'hashtag', 'imageUrl', 'intro', 'contact', 'country', 'language'];
    const sendData: Partial<TopicUpdateFields> = {};

    updateFields.forEach((field) => {
      if (field in data) {
        (sendData as Record<string, unknown>)[field] = data[field];
      }
    });
    if (typeof sendData.intro === 'string' && !sendData.intro.trim()) {
      sendData.intro = null;
    }

    const topicId = data.id || data.topicId;
    const path = this.getAbsoluteUrlApi(`/topics/${topicId}`);

    return this.http.patch<ApiResponse<Topic>>(path, sendData, { withCredentials: true, observe: 'body', responseType: 'json' })
      .pipe(map(res => {
        const responseData = res?.data || {};
        return { ...data, ...responseData } as Topic;
      }));
  }

  delete(data: TopicWithId): Observable<unknown> {
    const topicId = data.id || data.topicId;
    const path = this.getAbsoluteUrlApi(`/topics/${topicId}`);
    return this.http.delete<ApiResponse<unknown>>(path, { withCredentials: true, observe: 'body', responseType: 'json' })
      .pipe(map(res => res.data!));
  }

  duplicate(data: TopicWithId): Observable<Topic> {
    const topicId = data.topicId || data.id;
    const payload = { ...data, topicId };
    const path = this.getAbsoluteUrlApi(`/topics/${topicId}/duplicate`);
    
    return this.http.post<ApiResponse<Topic>>(path, payload, { withCredentials: true, observe: 'body', responseType: 'json' })
      .pipe(map(res => res.data!));
  }

  addToFavourites(topicId: string): Observable<unknown> {
    const path = this.getAbsoluteUrlApi(`/topics/${topicId}/favourite`);
    return this.http.post<ApiResponse<unknown>>(path, {}, { withCredentials: true, observe: 'body', responseType: 'json' })
      .pipe(map(res => res.data));
  }

  removeFromFavourites(topicId: string): Observable<unknown> {
    const path = this.getAbsoluteUrlApi(`/topics/${topicId}/favourite`);
    return this.http.delete<ApiResponse<unknown>>(path, { withCredentials: true, observe: 'body', responseType: 'json' })
      .pipe(map(res => res.data));
  }

  getDownloadUrl(topicId: string): string {
    const prefix = this.userStore.isAuthenticated() ? '/api/users/self' : '/api';
    return `${this.apiUrl}${prefix}/topics/${topicId}/download`;
  }

  toggleFavourite(topic: Topic) {
    if (!topic.favourite) {
      return this.addToFavourites(topic.id).pipe(take(1)).subscribe(() => {
        topic.favourite = true;
      });
    } else {
      return this.removeFromFavourites(topic.id).pipe(take(1)).subscribe(() => {
        topic.favourite = false;
      });
    }
  }

  isPrivate(topic: Topic): boolean {
    return topic && topic.visibility === this.VISIBILITY.private;
  }

  canUpdate(topic: Topic | Partial<Topic>): boolean {
    return !!topic && !!topic.permission && topic.permission.level === this.LEVELS.admin && topic.status !== this.STATUSES.closed;
  }

  canEdit(topic: Topic | Partial<Topic>): boolean {
    return !!topic && !!topic.permission && [this.LEVELS.admin, this.LEVELS.edit].indexOf(topic.permission.level) > -1 && topic.status !== this.STATUSES.closed;
  }

  canEditDescription(topic: Topic | Partial<Topic>): boolean {
    return !!topic.status && this.canEdit(topic) && [this.STATUSES.ideation, this.STATUSES.inProgress, this.STATUSES.draft].indexOf(topic.status) > -1;
  }

  canDelete(topic: Topic | Partial<Topic>): boolean {
    return !!topic && topic.permission?.level === this.LEVELS.admin;
  }

  canSendToFollowUp(topic: Topic): boolean {
    return this.canUpdate(topic) && !!topic.voteId && topic.status !== this.STATUSES.followUp;
  }

  canSendToVote(topic: Topic): boolean {
    return this.canUpdate(topic) && [this.STATUSES.voting, this.STATUSES.followUp, this.STATUSES.closed].indexOf(topic.status) < 0;
  }

  canLeave(): boolean {
    return this.userStore.isAuthenticated();
  }

  canShare(topic: Topic): boolean {
    return topic && (!this.isPrivate(topic) || this.canUpdate(topic));
  }

  canModerate(topic: Topic): boolean {
    return !!(topic?.report?.type && !topic.report?.moderatedReasonType);
  }

  canReview(topic: Topic): boolean {
    return !!(topic?.report?.moderatedReasonType);
  }

  canResolve(topic: Topic): boolean {
    return !!(topic?.report?.type && !topic.report?.moderatedReasonType);
  }

  changeState(topic: Topic, state: keyof typeof this.STATUSES, _stateSuccess?: string) {
    const templates: Record<string, ConfirmDialogTemplate> = {
      closed: {
        level: 'delete',
        heading: 'MODALS.TOPIC_CLOSE_CONFIRM_HEADING_CLOSE_TOPIC',
        title: 'MODALS.TOPIC_CLOSE_CONFIRM_TXT_ARE_YOU_SURE',
        description: 'MODALS.TOPIC_CLOSE_CONFIRM_TXT_NO_UNDO',
        points: ['MODALS.TOPIC_CLOSE_CONFIRM_TXT_NO_EDIT', 'MODALS.TOPIC_CLOSE_CONFIRM_TXT_NO_VOTE'],
        closeBtn: 'MODALS.TOPIC_CLOSE_CONFIRM_BTN_NO',
        confirmBtn: 'MODALS.TOPIC_CLOSE_CONFIRM_BTN_YES'
      },
      vote: {
        heading: 'MODALS.TOPIC_SEND_TO_VOTE_CONFIRM_HEADING',
        title: 'MODALS.TOPIC_SEND_TO_VOTE_CONFIRM_TXT_ARE_YOU_SURE',
        description: 'MODALS.USER_DELETE_CONFIRM_TXT_NO_UNDO',
        points: ['MODALS.TOPIC_SEND_TO_VOTE_CONFIRM_TXT_NO_EDIT'],
        confirmBtn: 'MODALS.TOPIC_SEND_TO_VOTE_CONFIRM_BTN_YES',
        closeBtn: 'MODALS.TOPIC_SEND_TO_VOTE_CONFIRM_BTN_NO'
      }
    };

    if (templates[state]) {
      const confirm = this.dialog.open(ConfirmDialogComponent, {
        data: templates[state]
      });
      confirm.afterClosed().subscribe((res) => {
        if (res === true) {
          this.executeChangeState(topic, state);
        }
      });
    } else {
      this.executeChangeState(topic, state);
    }
  }

  private executeChangeState(topic: Topic, state: string) {
    this.patch({ id: topic.id, status: this.STATUSES[state as keyof typeof this.STATUSES] })
      .pipe(take(1))
      .subscribe({
        next: () => {
          if (state === 'voting' && !topic.voteId && !topic.vote?.id) {
            this.router.navigate(['/topics', topic.id, 'votes', 'create']);
          }
          this.reloadTopic();
          if (state === 'followUp') {
            this.router.navigate(['/topics', topic.id], { fragment: 'followUp' });
          }
          this.dialog.closeAll();
        },
        error: (err) => console.error(err)
      });
  }

  doDeleteTopic(topic: Topic, redirect: string[]) {
    const deleteDialog = this.dialog.open(ConfirmDialogComponent, {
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

    deleteDialog.afterClosed().subscribe(result => {
      if (result === true) {
        this.delete(topic)
          .pipe(take(1))
          .subscribe(() => {
            this.router.navigate(redirect);
          });
      }
    });
  }

  joinPublic(topicId: string): Observable<{ userLevel: string }> {
    return this.http.post<ApiResponse<{ userLevel: string }>>(
      this.getAbsoluteUrlApi(`/topics/${topicId}/join`, true),
      {}, { withCredentials: true }
    ).pipe(map(res => res.data!));
  }

  loadGroups(topicId: string): Observable<TopicGroup[]> {
    return this.http.get<ApiResponse<{ rows: TopicGroup[] }>>(
      this.getAbsoluteUrlApi(`/topics/${topicId}/members/groups`, true),
      { withCredentials: true }
    ).pipe(map(res => res.data?.rows ?? []));
  }

  loadAttachments(topicId: string): Observable<TopicAttachment[]> {
    return this.http.get<ApiResponse<{ rows: TopicAttachment[] }>>(
      this.getAbsoluteUrlApi(`/topics/${topicId}/attachments`, true),
      { withCredentials: true }
    ).pipe(map(res => res.data?.rows ?? []));
  }

  saveAttachment(topicId: string, attachment: Partial<TopicAttachment>): Observable<TopicAttachment> {
    return this.http.post<ApiResponse<TopicAttachment>>(
      this.getAbsoluteUrlApi(`/topics/${topicId}/attachments`, true),
      attachment,
      { withCredentials: true }
    ).pipe(map(res => res.data!));
  }

  updateAttachment(topicId: string, attachment: TopicAttachment): Observable<TopicAttachment> {
    return this.http.put<ApiResponse<TopicAttachment>>(
      this.getAbsoluteUrlApi(`/topics/${topicId}/attachments/${attachment.id}`),
      attachment,
      { withCredentials: true }
    ).pipe(map(res => res.data!));
  }

  deleteAttachment(topicId: string, attachmentId: string): Observable<unknown> {
    return this.http.delete<ApiResponse<unknown>>(
      this.getAbsoluteUrlApi(`/topics/${topicId}/attachments/${attachmentId}`),
      { withCredentials: true }
    ).pipe(map(res => res.data));
  }

  private getAbsoluteUrlApi(path: string, forceAuthorized = false): string {
    const isPublicPath = !forceAuthorized && (
      path.includes('/members/users') ||
      path.includes('/members/groups') ||
      path.includes('/attachments') ||
      path.includes('/events') ||
      path.includes('/mentions')
    );

    const prefix = (this.userStore.isAuthenticated() && !isPublicPath) ? '/api/users/self' : '/api';
    return `${this.apiUrl}${prefix}${path}`;
  }
}
