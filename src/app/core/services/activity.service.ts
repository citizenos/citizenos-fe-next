import { Service, inject, signal } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { map, Observable, BehaviorSubject, exhaustMap, switchMap, shareReplay, catchError, finalize, of } from 'rxjs';
import { Router } from '@angular/router';
import { TranslateService } from '@ngx-translate/core';
import * as jsonpatch from 'fast-json-patch';
import { ConfigStore } from '../state/config.store';
import { UserStore } from '../state/user.store';
import { ApiResponse } from '../interfaces/api-response';

interface ActivityObject extends Record<string, unknown> {
  '@type'?: string;
  type?: string;
  id?: string;
  title?: string;
  name?: string;
  text?: string;
  value?: number | string | null;
  topicId?: string;
  groupId?: string;
  inviteId?: string;
  connectionId?: string;
  userName?: string;
  object?: ActivityObject;
  moderatedReasonType?: string;
}
interface JsonPatchItem { path: string; value?: unknown; op: string }

interface ActivityData {
  type: string;
  actor?: ActivityObject;
  object?: ActivityObject | ActivityObject[];
  target?: ActivityObject;
  origin?: ActivityObject;
  inReplyTo?: ActivityObject;
  result?: JsonPatchItem[];
  resultObject?: ActivityObject;
}

export interface ActivityItem {
  id: string;
  updatedAt: string;
  data: ActivityData;
  topicIds?: string[];
  groupIds?: string[];
  string?: string;
  values?: Record<string, unknown>;
  isNew?: boolean;
}

export interface ActivityGroup {
  referer: string;
  values: ActivityItem[];
}

export interface ActivityContext {
  groupId?: string;
  topicId?: string;
  include?: string | null;
}

@Service()
export class ActivityService {
  private http = inject(HttpClient);
  private configStore = inject(ConfigStore);
  private userStore = inject(UserStore);
  private translate = inject(TranslateService);
  private router = inject(Router);

  private get apiUrl() { return this.configStore.api.baseUrl(); }

  readonly filters = ['all', 'userTopics', 'userGroups', 'user', 'self'];

  private limit = 10;
  private offset = 0;
  readonly filter = signal<string>('all');
  private ctx: ActivityContext = {};
  private lastViewTime: string | null = null;

  readonly hasMore = signal(false);
  readonly isLoading = signal(false);
  private inFlight = false;

  private loadTrigger$ = new BehaviorSubject<{ offset: number; ctx: ActivityContext }>({ offset: 0, ctx: {} });
  private unreadTrigger$ = new BehaviorSubject<void>(undefined);
  private unreadStreams = new Map<string, Observable<number>>();

  loadItems(ctx?: ActivityContext): Observable<ActivityGroup[]> {
    this.ctx = ctx ?? {};
    this.offset = 0;
    this.inFlight = false;
    this.hasMore.set(false);
    this.isLoading.set(true);
    this.loadTrigger$.next({ offset: 0, ctx: this.ctx });
    return this.loadTrigger$.pipe(
      exhaustMap(({ offset, ctx: c }) => {
        this.inFlight = true;
        this.isLoading.set(true);
        return this.fetchPage({ ...c, offset }).pipe(
          catchError(() => {
            this.hasMore.set(false);
            return of([]);
          }),
          finalize(() => {
            this.inFlight = false;
            this.isLoading.set(false);
          })
        );
      }),
      shareReplay({ bufferSize: 1, refCount: true })
    );
  }

  loadMore(): void {
    if (this.inFlight || !this.hasMore()) return;
    this.inFlight = true;
    this.offset += this.limit;
    this.loadTrigger$.next({ offset: this.offset, ctx: this.ctx });
  }

  reset(): void {
    this.offset = 0;
    this.inFlight = false;
    this.lastViewTime = null;
    this.ctx = {};
    this.hasMore.set(false);
    this.isLoading.set(false);
  }

  reloadUnreadItems(): void {
    this.unreadTrigger$.next();
  }

  unreadCount$(params?: { groupId?: string; topicId?: string }): Observable<number> {
    const scope = params?.groupId
      ? `g:${params.groupId}`
      : params?.topicId
        ? `t:${params.topicId}`
        : 'global';
    const key = `${this.userStore.isAuthenticated() ? 'auth' : 'pub'}:${scope}`;
    const existing = this.unreadStreams.get(key);
    if (existing) {
      return existing;
    }

    const stream$ = this.unreadTrigger$.pipe(
      switchMap(() => this.getUnreadCount(params).pipe(catchError(() => of(0)))),
      finalize(() => this.unreadStreams.delete(key)),
      shareReplay({ bufferSize: 1, refCount: true })
    );
    this.unreadStreams.set(key, stream$);
    return stream$;
  }

  private getAbsoluteUrlApi(path: string): string {
    const prefix = this.userStore.isAuthenticated() ? '/api/users/self' : '/api';
    return `${this.apiUrl}${prefix}${path}`;
  }

  getUnreadCount(params?: { groupId?: string; topicId?: string }): Observable<number> {
    if (!this.userStore.isAuthenticated()) return of(0);
    let path: string;
    if (params?.groupId) {
      path = `/groups/${params.groupId}/activities/unread`;
    } else if (params?.topicId) {
      path = `/topics/${params.topicId}/activities/unread`;
    } else {
      path = '/activities/unread';
    }
    const url = this.getAbsoluteUrlApi(path);
    return this.http.get<ApiResponse<{ count: number | string }>>(url, { withCredentials: true })
      .pipe(map(res => Number(res.data?.count ?? 0)));
  }

  private fetchPage(params: ActivityContext & { offset: number }): Observable<ActivityGroup[]> {
    let url: string;
    if (params.groupId) {
      url = this.getAbsoluteUrlApi(`/groups/${params.groupId}/activities`);
    } else if (params.topicId) {
      url = this.getAbsoluteUrlApi(`/topics/${params.topicId}/activities`);
    } else {
      if (!this.userStore.isAuthenticated()) {
        this.hasMore.set(false);
        return of([]);
      }
      url = this.getAbsoluteUrlApi('/activities');
    }
    const httpParams: { offset: number; limit: number; include?: string } = { offset: params.offset, limit: this.limit };
    if (params.include) httpParams.include = params.include;

    return this.http
      .get<ApiResponse<ActivityItem[]>>(url, { withCredentials: true, params: httpParams as Record<string, string | number> })
      .pipe(map(res => this.processActivities(res.data ?? [], params.offset, params.include ?? undefined)));
  }

  private processActivities(data: ActivityItem[], offset = 0, include?: string): ActivityGroup[] {
    const parsed: ActivityItem[] = [];
    let nonViewCount = 0;
    const currentUserId = this.userStore.isAuthenticated() ? this.userStore.user?.()?.id : undefined;
    const isSelfOnly = include === 'self';

    // 1. First, check if there is a View activity in this incoming batch.
    // If so, update lastViewTime (which represents the time of the previous view).
    data.forEach((activity: ActivityItem) => {
      if (
        activity.data?.type === 'View' &&
        activity.data?.object &&
        ((activity.data.object as ActivityObject)['@type'] === 'Activity' || (activity.data.object as ActivityObject)['type'] === 'Activity')
      ) {
        if (!this.lastViewTime || activity.updatedAt > this.lastViewTime) {
          this.lastViewTime = activity.updatedAt;
        }
      }
    });

    data.forEach((activity: ActivityItem) => {
      if (!activity.data) return;

      // Filter out USER_VIEW_ACTIVITY from the list - it is only used for lastViewTime tracking
      if (
        activity.data.type === 'View' &&
        activity.data.object &&
        ((activity.data.object as ActivityObject)['@type'] === 'Activity' || (activity.data.object as ActivityObject)['type'] === 'Activity')
      ) {
        return;
      }

      nonViewCount++;

      const obj = activity.data.object;
      const objFirst = Array.isArray(obj) ? obj[0] : obj;

      if (
        activity.data.type === 'Create' &&
        !activity.data.target &&
        obj &&
        (objFirst?.['@type'] === 'Vote' ||
          (Array.isArray(obj) && (obj[0] as ActivityObject)?.['@type'] === 'VoteOption'))
      ) {
        return;
      }

      if (
        !isSelfOnly &&
        currentUserId &&
        activity.data.actor?.['id'] === currentUserId &&
        (objFirst?.['@type'] === 'CommentVote' || objFirst?.['@type'] === 'IdeaVote')
      ) {
        return;
      }

      if (activity.data.type === 'Update' && Array.isArray(activity.data.result)) {
        if (activity.data.origin?.['@type'] === 'Topic') {
          (activity.data.origin as Record<string, unknown>)['description'] = null;
        }
        const resultObject = Object.assign({}, activity.data.origin);
        if ((resultObject as Record<string, unknown>)['demographicsConfig'] === null) {
          (resultObject as Record<string, unknown>)['demographicsConfig'] = {};
        }
        try {
          activity.data.resultObject = jsonpatch.applyPatch(resultObject, activity.data.result as jsonpatch.Operation[]).newDocument as ActivityObject;
        } catch {
          activity.data.resultObject = resultObject;
        }

        const resultItems: JsonPatchItem[] = [];
        activity.data.result.forEach((item: JsonPatchItem) => {
          const field = item.path.split('/')[1];
          if (['deletedById', 'deletedByReportId', 'edits'].indexOf(field) > -1) return;
          const existing = resultItems.find((r: JsonPatchItem) => r.path.indexOf(field) > -1);
          if (!existing) {
            resultItems.push(item);
          } else if (item.value) {
            if (!Array.isArray(existing.value)) existing.value = [existing.value];
            (existing.value as unknown[]).push(item.value);
          }
        });
        activity.data.result = resultItems;

        resultItems.forEach((change: JsonPatchItem) => {
          const act = { ...activity, data: { ...activity.data, result: [change] } };
          act.id = activity.id + '_' + change.path;
          this.buildActivityString(act);
          parsed.push(this.getActivityValues(act));
        });
      } else {
        this.buildActivityString(activity);
        parsed.push(this.getActivityValues(activity));
      }
    });

    const groups = this.activitiesToGroups(parsed);
    groups.forEach((group: ActivityGroup) => {
      group.values.forEach((activity: ActivityItem) => {
        activity.isNew = Boolean(!this.lastViewTime || activity.updatedAt > this.lastViewTime);
      });
    });

    this.hasMore.set(data.length > 0 && (offset > 0 || nonViewCount > 0));
    return groups;
  }

  buildActivityString(activity: ActivityItem): void {
    const parts = ['ACTIVITY'];
    const keys = Object.keys(activity.data);
    ['actor', 'type', 'object', 'origin', 'target', 'inReplyTo'].forEach(key => {
      if (!keys.includes(key)) return;
      const value = (activity.data as unknown as Record<string, unknown>)[key] as ActivityObject | ActivityObject[] | string;
      switch (key) {
        case 'actor': parts.push((value as ActivityObject)['type'] as string); break;
        case 'type': parts.push(value as string); break;
        case 'target': parts.push((value as ActivityObject)['@type'] as string); break;
        case 'inReplyTo': parts.push('IN_REPLY_TO', (value as ActivityObject)['@type'] as string); break;
        case 'object': {
          const v = value as ActivityObject | ActivityObject[];
          parts.push(Array.isArray(v) ? (v[0] as ActivityObject)['@type'] as string : ((v['@type'] || v['type']) as string));
          if (!Array.isArray(v) && v['object']) parts.push(((v['object'] as ActivityObject)['@type']) as string);
          break;
        }
        case 'origin': {
          const v = value as ActivityObject | ActivityObject[];
          const vType = Array.isArray(v) ? v[0]['@type'] as string : v['@type'] as string;
          if (!parts.includes(vType)) {
            parts.push(vType);
          }
          if (
            (activity.data.object as ActivityObject | undefined)?.['@type'] &&
            activity.data.result?.[0]?.path.includes('level') &&
            activity.data.result[0].value === 'none'
          ) {
            parts.push('none');
          }
          break;
        }
      }
    });

    if (
      (activity.data.object as ActivityObject | undefined)?.['@type'] === 'CommentVote' &&
      activity.data.type !== 'Delete'
    ) {
      const res = activity.data.resultObject;
      const obj = Array.isArray(activity.data.object) ? activity.data.object[0] : activity.data.object;
      let val = 'up';
      if ((res && res['value'] === -1) || (!res && obj?.['value'] === -1)) val = 'down';
      if (res && res['value'] === 0) val = 'remove';
      parts.push(val);
    }

    activity.string = 'ACTIVITY_FEED.' + parts.join('_').toUpperCase();
  }

  getActivityValues(activity: ActivityItem): ActivityItem {
    const values: Record<string, unknown> = {};
    if (activity.data.object) {
      this.getActivityUsers(activity, values);
      values['topicTitle'] = this.getActivityTopicTitle(activity) ?? '';
      values['className'] = this.getActivityClassName(activity);
      values['description'] = this.getActivityDescription(activity);
      values['groupName'] = this.getActivityGroupName(activity);
      values['attachmentName'] = this.getActivityAttachmentName(activity);
      values['connectionName'] = this.getActivityUserConnectionName(activity);
      this.getActivityUserLevel(activity, values);

      let obj = activity.data.object;
      if (Array.isArray(obj)) obj = obj[0] as ActivityObject;
      if (obj && obj['@type'] === 'CommentVote' && activity.data.type === 'Create') {
        const str = 'ACTIVITY_FEED.ACTIVITY_COMMENTVOTE_FIELD_VALUE_';
        let val = 'UP';
        if (obj['value'] === -1) val = 'DOWN';
        else if (obj['value'] === 0) val = 'REMOVE';
        values['reaction'] = this.translate.instant(str + val);
      }
    }
    activity.values = values;
    if (activity.data.type === 'Update') this.getUpdatedTranslations(activity);
    return activity;
  }

  activitiesToGroups(activities: ActivityItem[]): ActivityGroup[] {
    const final: Record<string, ActivityItem[]> = {};
    activities.forEach(activity => { final[activity.id] = [activity]; });
    const result = Object.entries(final).map(([referer, values]) => ({ referer, values }));
    result.sort((a: ActivityGroup, b: ActivityGroup) => {
      const ta = a.values[0]?.updatedAt ?? '';
      const tb = b.values[0]?.updatedAt ?? '';
      return ta < tb ? 1 : ta > tb ? -1 : 0;
    });
    return result;
  }

  showActivityUpdateVersions(activity: ActivityItem): boolean {
    if (activity.data.type !== 'Update') return false;
    const obj = Array.isArray(activity.data.object) ? activity.data.object[0] : activity.data.object;
    const result = activity.data.result;
    if (result && (obj?.['@type'] === 'Topic' && result[0]?.path.includes('description'))) return false;
    if (obj?.['@type'] === 'UserNotificationSettings') return false;
    if (obj?.['@type'] === 'CommentVote' && activity.data.resultObject?.['value'] === 0) return false;
    if (obj?.['@type'] === 'TopicMemberUser' && result?.[0]?.path.includes('level') && result[0].value === 'none') return false;
    return true;
  }

  showActivityDescription(activity: ActivityItem): boolean {
    const obj = activity.data?.object;
    const target = activity.data?.target;
    const objFirst = Array.isArray(obj) ? obj[0] : obj;
    if (obj && (Array.isArray(obj) && obj[0]['@type'] === 'Comment' || objFirst?.['@type'] === 'Comment' || objFirst?.['text'])) return true;
    if (target?.['@type'] === 'Comment') return true;
    return false;
  }

  private resolveActivityTopicId(
    activity: ActivityItem,
    object?: ActivityObject,
    target?: ActivityObject,
    origin?: ActivityObject
  ): string | undefined {
    const candidates = [
      object?.['topicId'],
      target?.['@type'] === 'Topic' ? target?.['id'] : target?.['topicId'],
      origin?.['@type'] === 'Topic' ? origin?.['id'] : origin?.['topicId'],
      activity.topicIds?.[0],
    ];
    for (const c of candidates) {
      if (typeof c === 'string' && c.trim() && c !== 'undefined' && c !== 'null') {
        return c;
      }
    }
    return undefined;
  }

  handleActivityRedirect(activity: ActivityItem): void {
    if (!activity.data) return;
    const lang = (this.translate.currentLang() || 'en');
    const { type: activityType } = activity.data;
    const object = this.getActivityObject(activity);
    const objectType = object?.['@type'] as string | undefined;
    const target = activity.data.target;
    const origin = activity.data.origin;
    const topicId = this.resolveActivityTopicId(activity, object, target, origin);
    const isValidId = (v: unknown): v is string => typeof v === 'string' && v.trim().length > 0 && v !== 'undefined' && v !== 'null';

    let state: string[] = [lang];
    let queryParams: Record<string, string> | undefined;

    const currentUserId = this.userStore.isAuthenticated() ? this.userStore.user?.()?.id : undefined;
    if (activityType === 'Invite' && target?.['@type'] === 'User' && objectType === 'Topic' && isValidId(object?.['id'])) {
      state = (currentUserId && currentUserId === target['id'] && isValidId(target['inviteId']))
        ? [lang, 'topics', object['id'], 'invites', 'users', target['inviteId']]
        : [lang, 'topics', object['id']];
    } else if (activityType === 'Invite' && target?.['@type'] === 'User' && objectType === 'Group' && isValidId(object?.['id'])) {
      state = (currentUserId && currentUserId === target['id'] && isValidId(target['inviteId']))
        ? [lang, 'groups', object['id'], 'invites', 'users', target['inviteId']]
        : [lang, 'groups', object['id']];
    } else if (objectType === 'Topic' && isValidId(object?.['id'])) {
      state = [lang, 'topics', object['id']];
    } else if (objectType === 'TopicMemberUser' && isValidId(object?.['topicId'])) {
      state = [lang, 'topics', object['topicId']];
    } else if (['Idea', 'IdeaVote'].includes(objectType || '')) {
      if (topicId) {
        state = [lang, 'topics', topicId];
        const ideaId = objectType === 'Idea' ? object?.['id'] : (object?.['ideaId'] || target?.['id']);
        if (activityType !== 'Delete' && isValidId(ideaId)) {
          queryParams = { ideaId };
        }
      }
    } else if (['Comment', 'CommentVote'].includes(objectType || '')) {
      if (topicId) {
        state = [lang, 'topics', topicId];
        if (target?.['@type'] === 'Idea' && isValidId(target['id'])) {
          queryParams = { ideaId: target['id'] };
        } else {
          const commentId = object?.['commentId'] || object?.['id'];
          if (activityType !== 'Delete' && isValidId(commentId)) {
            queryParams = { commentId };
          }
        }
      }
    } else if (['Vote', 'VoteList'].includes(objectType || '') && target?.['@type'] === 'Topic') {
      const targetTopicId = isValidId(target?.['topicId']) ? target['topicId'] : (isValidId(target?.['id']) ? target['id'] : topicId);
      if (targetTopicId) {
        state = [lang, 'topics', targetTopicId];
      }
    } else if (['Group', 'TopicMemberGroup'].includes(objectType || '')) {
      const groupId = isValidId(object?.['id']) ? object['id'] : (isValidId(object?.['groupId']) ? object['groupId'] : undefined);
      if (groupId) state = [lang, 'groups', groupId];
    } else if (['Vote', 'VoteFinalContainer'].includes(objectType || '')) {
      if (topicId) state = [lang, 'topics', topicId];
    } else if (target?.['@type'] === 'Topic' || target?.['topicId']) {
      if (topicId) state = [lang, 'topics', topicId];
    }

    if (target?.['@type'] === 'Group' && activityType !== 'Invite' && isValidId(target['id'])) {
      state = [lang, 'groups', target['id']];
      queryParams = undefined;
    }

    if (state.length === 1 && origin?.['@type'] === 'Topic' && activityType !== 'Invite' && isValidId(origin['id'])) {
      state = [lang, 'topics', origin['id']];
    }

    if (state.length === 1 && topicId) {
      state = [lang, 'topics', topicId];
    }

    if (state.length > 1) {
      if (queryParams) {
        this.router.navigate(state, { queryParams });
      } else {
        this.router.navigate(state);
      }
    }
  }

  private getActivityObject(activity: ActivityItem): ActivityObject | undefined {
    const obj = (activity.data.object as ActivityObject)?.['object'] ?? activity.data.object;
    return Array.isArray(obj) ? obj[0] : obj;
  }

  private getActivityTopicTitle(activity: ActivityItem): string | undefined {
    const obj = this.getActivityObject(activity);
    if (!obj) return undefined;
    if (['Topic', 'VoteFinalContainer'].includes(obj['@type'] as string)) return obj['title'] as string;
    if (obj['topicTitle']) return obj['topicTitle'] as string;
    if (activity.data.target?.['title']) return activity.data.target['title'] as string;
    if (activity.data.target?.['topicTitle']) return activity.data.target['topicTitle'] as string;
    if (activity.data.origin?.['title']) return activity.data.origin['title'] as string;
    if (activity.data.origin?.['topicTitle']) return activity.data.origin['topicTitle'] as string;
    return undefined;
  }

  private getActivityClassName(activity: ActivityItem): string {
    const obj = this.getActivityObject(activity);
    const { type, actor, target } = activity.data;
    const rawObj = Array.isArray(activity.data.object) ? activity.data.object[0] : activity.data.object;
    const objectType = (obj?.['@type'] || rawObj?.['@type']) as string | undefined;
    const targetType = target?.['@type'] as string | undefined;

    if (type === 'Accept' || type === 'Invite' || type === 'Offer' || (type === 'Add' && actor?.['type'] === 'User' && rawObj?.['@type'] === 'User' && targetType === 'Group')) return 'invite';
    if (type === 'Join') {
      return objectType === 'Group' ? 'group' : 'invite';
    }
    if (type === 'Leave') {
      return 'personal';
    }
    if (['Vote', 'VoteList', 'VoteUserContainer', 'VoteFinalContainer', 'VoteOption', 'VoteDelegation'].includes(objectType || '')) return 'vote';
    if (objectType === 'Discussion') return 'discussion';
    if (['Comment', 'CommentVote'].includes(objectType || '')) return 'comment';
    if (['Ideation', 'Idea', 'IdeaVote', 'Folder', 'FolderIdea'].includes(objectType || '')) return 'ideation';
    if (['Group', 'TopicMemberGroup'].includes(objectType || '') || obj?.['groupName']) return 'group';
    if (['User', 'UserConnection'].includes(objectType || '')) return 'personal';
    if (['Topic', 'TopicMemberUser', 'Attachment', 'TopicFavourite', 'TopicEvent'].includes(objectType || '') || targetType === 'Topic') return 'topic';
    if (obj?.['text']) return 'personal';
    return 'topic';
  }

  private getActivityDescription(activity: ActivityItem): string | undefined {
    const obj = this.getActivityObject(activity);
    if (obj?.['@type'] === 'Comment' || obj?.['text']) return obj?.['text'] as string;
    if (activity.data.target?.['@type'] === 'Comment') return activity.data.target['text'] as string;
    return undefined;
  }

  private getActivityGroupName(activity: ActivityItem): string | undefined {
    const obj = this.getActivityObject(activity);
    const { target, origin } = activity.data;
    if (obj?.['@type'] === 'Group') return obj['name'] as string;
    if (obj?.['groupName']) return obj['groupName'] as string;
    if (target?.['@type'] === 'Group') return target['name'] as string;
    if (target?.['groupName']) return target['groupName'] as string;
    if (origin?.['@type'] === 'Group') return origin['name'] as string;
    if (origin?.['groupName']) return origin['groupName'] as string;
    return undefined;
  }

  private getActivityAttachmentName(activity: ActivityItem): string | undefined {
    let obj = activity.data.object;
    if (Array.isArray(obj)) obj = obj[0];
    if (obj?.['@type'] === 'Attachment' || obj?.['name']) return obj?.['name'] as string;
    return undefined;
  }

  private getActivityUserConnectionName(activity: ActivityItem): string | undefined {
    let obj = activity.data.object;
    if (Array.isArray(obj)) obj = obj[0] as ActivityObject;
    if (obj?.['@type'] !== 'UserConnection') return undefined;
    const key = ('ACTIVITY_FEED.ACTIVITY_USERCONNECTION_CONNECTION_NAME_' + obj['connectionId']).toUpperCase();
    const t = this.translate.instant(key);
    const connId = obj['connectionId'] as string;
    return !t || t === key
      ? connId.charAt(0).toUpperCase() + connId.slice(1)
      : t;
  }

  private getActivityUsers(activity: ActivityItem, values: Record<string, unknown>): void {
    let obj = activity.data.object;
    if (Array.isArray(obj)) obj = obj[0] as ActivityObject;
    if (activity.data.actor?.['name']) values['userName'] = activity.data.actor['name'];
    if (obj?.['@type'] === 'User') {
      values['userName2'] = obj['name'];
    } else if (obj?.['userName']) {
      values['userName2'] = obj['userName'];
    } else if (activity.data.target?.['@type'] === 'User') {
      values['userName2'] = activity.data.target['name'];
    } else if (activity.data.target?.['userName']) {
      values['userName2'] = activity.data.target['userName'];
    } else if (activity.data.actor?.['type'] === 'Moderator') {
      values['userName'] = '';
    }
  }

  private getActivityUserLevel(activity: ActivityItem, values: Record<string, unknown>): void {
    const prefix = 'ACTIVITY_FEED.ACTIVITY_TOPIC_LEVELS_';
    let key: string | undefined;
    if (activity.data.actor?.['level']) key = prefix + activity.data.actor['level'];
    else if (activity.data.target?.['level']) key = prefix + activity.data.target['level'];
    if (key && key !== prefix) values['accessLevel'] = this.translate.instant(key.toUpperCase());
  }

  private getUpdatedTranslations(activity: ActivityItem): void {
    if (!activity.data.result?.length) return;
    const fieldName = activity.data.result[0].path.split('/')[1];
    activity.values!['fieldName'] = fieldName;
    const originType = activity.data.origin?.['@type'] as string | undefined;
    let prevValue = activity.data.origin?.[fieldName];
    let newValue = activity.data.resultObject?.[fieldName];

    if (Array.isArray(prevValue) && prevValue.length === 0) prevValue = '';

    const toKey = (prefix: string, val: string) => prefix + val.toUpperCase();

    if (originType === 'Topic' || originType === 'Comment' || originType === 'Group' || originType === 'Idea') {
      const fieldKey = `ACTIVITY_FEED.ACTIVITY_${originType.toUpperCase()}_FIELD_${fieldName.toUpperCase()}`;
      activity.values!['fieldName'] = this.translate.instant(fieldKey);
    }

    if (originType === 'Topic') {
      if (fieldName === 'status' || fieldName === 'visibility') {
        if (prevValue) prevValue = this.translate.instant(toKey(`ACTIVITY_FEED.ACTIVITY_TOPIC_FIELD_${fieldName.toUpperCase()}_`, prevValue as string));
        if (newValue) newValue = this.translate.instant(toKey(`ACTIVITY_FEED.ACTIVITY_TOPIC_FIELD_${fieldName.toUpperCase()}_`, newValue as string));
      }
      if (fieldName === 'categories') {
        if (prevValue) prevValue = this.getCategoryKeys(prevValue as string[] | string).map(k => this.translate.instant(k)).join(', ');
        if (newValue) newValue = this.getCategoryKeys(newValue as string[] | string).map(k => this.translate.instant(k)).join(', ');
      }
    }

    if (originType === 'CommentVote' && fieldName === 'value') {
      const mapVal = (v: number) => v === 1 ? 'UP' : v === -1 ? 'DOWN' : 'REMOVE';
      if (prevValue !== undefined) prevValue = this.translate.instant('ACTIVITY_FEED.ACTIVITY_COMMENTVOTE_FIELD_VALUE_' + mapVal(prevValue as number));
      if (newValue !== undefined) newValue = this.translate.instant('ACTIVITY_FEED.ACTIVITY_COMMENTVOTE_FIELD_VALUE_' + mapVal(newValue as number));
    }

    if ((originType === 'Comment' || originType === 'Idea') && fieldName === 'deletedReasonType') {
      newValue = this.translate.instant('ACTIVITY_FEED.ACTIVITY_COMMENT_FIELD_DELETEDREASONTYPE_' + (newValue as string)?.toUpperCase());
    }

    activity.values!['previousValue'] = prevValue;
    activity.values!['newValue'] = newValue;
  }

  private getCategoryKeys(cats: string[] | string): string[] {
    return Array.isArray(cats)
      ? cats.map(c => 'TXT_TOPIC_CATEGORY_' + c.toUpperCase())
      : ['TXT_TOPIC_CATEGORY_' + cats.toUpperCase()];
  }
}
