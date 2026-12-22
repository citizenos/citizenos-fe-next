import { Service, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { map, Observable } from 'rxjs';
import { ConfigStore } from '../state/config.store';
import { UserStore } from '../state/user.store';
import { ApiResponse } from '../interfaces/api-response';
import { Topic } from '../interfaces/topic';

export interface GroupTopicRequest {
  id: string;
  groupId: string;
  topicId: string;
  level: string;
  topic: Topic;
  Topic?: Topic;
  creator?: { id: string; name: string; company?: string };
  text?: string;
}

export type TopicRequest = GroupTopicRequest;

function normalizeRequest(raw: GroupTopicRequest): GroupTopicRequest {
  const topic = raw.topic ?? raw.Topic;
  if (topic && !raw.topic) {
    return { ...raw, topic };
  }
  return raw;
}

function unpackRequestsResponse(data: GroupTopicRequest[] | { count?: number; rows?: GroupTopicRequest[] } | null | undefined): { rows: GroupTopicRequest[]; count: number } {
  if (Array.isArray(data)) {
    const rows = data.map(normalizeRequest);
    return { rows, count: rows.length };
  }
  if (data && Array.isArray(data.rows)) {
    const rows = data.rows.map(normalizeRequest);
    return { rows, count: data.count ?? rows.length };
  }
  return { rows: [], count: 0 };
}

@Service()
export class GroupRequestTopicService {
  private http = inject(HttpClient);
  private configStore = inject(ConfigStore);
  private userStore = inject(UserStore);

  private get baseUrl() { return this.configStore.api.baseUrl(); }

  private getAbsoluteUrlApi(path: string): string {
    const prefix = this.userStore.isAuthenticated() ? '/api/users/self' : '/api';
    return `${this.baseUrl}${prefix}${path}`;
  }

  loadItems(groupId: string): Observable<GroupTopicRequest[]> {
    return this.http.get<ApiResponse<GroupTopicRequest[] | { count?: number; rows?: GroupTopicRequest[] }>>(
      this.getAbsoluteUrlApi(`/groups/${groupId}/requests/topics`),
      { withCredentials: true }
    ).pipe(map(res => unpackRequestsResponse(res.data).rows));
  }

  getRequests(groupId: string): Observable<{ rows: GroupTopicRequest[]; count: number }> {
    return this.http.get<ApiResponse<GroupTopicRequest[] | { count?: number; rows?: GroupTopicRequest[] }>>(
      this.getAbsoluteUrlApi(`/groups/${groupId}/requests/topics`),
      { withCredentials: true }
    ).pipe(map(res => unpackRequestsResponse(res.data)));
  }

  save(groupId: string, topicId: string, level: string, text?: string): Observable<unknown> {
    return this.http.post<ApiResponse<unknown>>(
      this.getAbsoluteUrlApi(`/groups/${groupId}/requests/topics`),
      { topicId, level, text }, { withCredentials: true }
    ).pipe(map(res => res.data));
  }

  request(groupId: string, topicId: string, level: string, text?: string): Observable<unknown> {
    return this.save(groupId, topicId, level, text);
  }

  get(params: { groupId: string; requestId: string }): Observable<GroupTopicRequest> {
    return this.http.get<ApiResponse<GroupTopicRequest>>(
      this.getAbsoluteUrlApi(`/groups/${params.groupId}/requests/topics/${params.requestId}`),
      { withCredentials: true }
    ).pipe(map(res => normalizeRequest(res.data!)));
  }

  accept(groupId: string, requestId: string): Observable<unknown> {
    return this.http.post<ApiResponse<unknown>>(
      this.getAbsoluteUrlApi(`/groups/${groupId}/requests/topics/${requestId}/accept`),
      {}, { withCredentials: true }
    ).pipe(map(res => res.data));
  }

  reject(groupId: string, requestId: string): Observable<unknown> {
    return this.http.post<ApiResponse<unknown>>(
      this.getAbsoluteUrlApi(`/groups/${groupId}/requests/topics/${requestId}/reject`),
      {}, { withCredentials: true }
    ).pipe(map(res => res.data));
  }
}
