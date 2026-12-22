import { Service, inject  } from '@angular/core';
import { HttpClient, HttpResponse } from '@angular/common/http';
import { Observable, exhaustMap, shareReplay, Subject, map, tap, EMPTY, throwError } from 'rxjs';

import { Topic } from '../interfaces/topic';
import { Vote, VoteOption, VoteWithOptions } from '../interfaces/vote';
import { TopicService } from './topic.service';
import { ConfigStore } from '../state/config.store';
import { UserStore } from '../state/user.store';
import { ApiResponse } from '../interfaces/api-response';

interface VoteStatusData {
  status: string;
  message?: string;
}

interface VoteCastResponse {
  challengeID?: string;
  sessionCode?: string;
  bdocUri?: string;
  signedInfoDigest?: string;
  signedInfoHashType?: string;
  token?: string;
  [key: string]: unknown;
}

interface VoteParams { topicId: string; voteId?: string; id?: string; [key: string]: string | number | boolean | null | undefined }

@Service()
export class TopicVoteService {
  private http = inject(HttpClient);
  private configStore = inject(ConfigStore);
  private topicService = inject(TopicService);
  private userStore = inject(UserStore);

  readonly VOTE_TYPES = {
    regular: 'regular',
    multiple: 'multiple'
  };

  readonly VOTE_AUTH_TYPES = {
    soft: 'soft',
    hard: 'hard'
  };

  readonly STATUSES = this.topicService.STATUSES;

  public loadVote$ = new Subject<void>();

  private get apiUrl() {
    return this.configStore.api.baseUrl();
  }

  loadVote(params?: VoteParams): Observable<VoteWithOptions> {
    return this.loadVote$.pipe(
      exhaustMap(() => this.get(params)),
      shareReplay({ bufferSize: 1, refCount: true })
    );
  }

  reloadVote(): void {
    this.loadVote$.next();
  }

  private isValidId(value?: string | null): value is string {
    return typeof value === 'string' && value.trim().length > 0 && value !== 'undefined' && value !== 'null';
  }

  query(params: VoteParams): Observable<VoteWithOptions[]> {
    if (!this.isValidId(params?.topicId)) return EMPTY;
    const path = this.getAbsoluteUrlApi(`/topics/${params.topicId}/votes`);
    return this.http.get<ApiResponse<VoteWithOptions[]>>(path, { withCredentials: true, params: params as Record<string, string | number>, observe: 'body', responseType: 'json' })
      .pipe(map(res => res.data));
  }

  get(params?: VoteParams): Observable<VoteWithOptions> {
    const voteId = params?.voteId || params?.id;
    if (!this.isValidId(params?.topicId) || !this.isValidId(voteId)) return EMPTY;
    const path = this.getAbsoluteUrlApi(`/topics/${params.topicId}/votes/${voteId}`);
    return this.http.get<ApiResponse<VoteWithOptions>>(path, { withCredentials: true, observe: 'body', responseType: 'json' })
      .pipe(map(res => res.data));
  }

  save(data: (Partial<Vote> | Partial<VoteWithOptions>) & { topicId: string }): Observable<VoteWithOptions> {
    if (!this.isValidId(data?.topicId)) return throwError(() => new Error('Missing topicId'));
    const path = this.getAbsoluteUrlApi(`/topics/${data.topicId}/votes`);
    return this.http.post<ApiResponse<VoteWithOptions>>(path, data, { withCredentials: true, observe: 'body', responseType: 'json' })
      .pipe(map(res => res.data));
  }

  update(data: (Partial<Vote> | Partial<VoteWithOptions>) & { topicId: string; voteId?: string; id?: string }): Observable<VoteWithOptions> {
    const voteId = data.voteId || data.id;
    if (!this.isValidId(data?.topicId) || !this.isValidId(voteId)) return throwError(() => new Error('Missing topicId or voteId'));
    const path = this.getAbsoluteUrlApi(`/topics/${data.topicId}/votes/${voteId}`);
    return this.http.put<ApiResponse<VoteWithOptions>>(path, data, { withCredentials: true, observe: 'body', responseType: 'json' })
      .pipe(map(res => res.data));
  }

  delete(data: { topicId: string; voteId?: string; id?: string }): Observable<unknown> {
    const voteId = data.voteId || data.id;
    if (!this.isValidId(data?.topicId) || !this.isValidId(voteId)) return throwError(() => new Error('Missing topicId or voteId'));
    const path = this.getAbsoluteUrlApi(`/topics/${data.topicId}/votes/${voteId}`);
    return this.http.delete<ApiResponse<unknown>>(path, { withCredentials: true, observe: 'body', responseType: 'json' })
      .pipe(map(res => res.data));
  }

  cast(data: { topicId: string; voteId?: string; id?: string; options?: VoteOption[]; [key: string]: unknown }): Observable<VoteCastResponse> {
    const voteId = data.voteId || data.id;
    if (!this.isValidId(data?.topicId) || !this.isValidId(voteId)) return throwError(() => new Error('Missing topicId or voteId'));
    const path = this.getAbsoluteUrlApi(`/topics/${data.topicId}/votes/${voteId}`);

    return this.http.post<ApiResponse<VoteCastResponse>>(path, data, { withCredentials: true, observe: 'response', responseType: 'json' })
      .pipe(
        tap((res: HttpResponse<ApiResponse<VoteCastResponse>>) => {
          if (res.status === 205) {
            window.location.reload();
          }
        }),
        map((res: HttpResponse<ApiResponse<VoteCastResponse>>) => res?.body?.data ?? res.body as unknown as VoteCastResponse)
      );
  }

  status(params: { topicId: string; voteId?: string; id?: string; token: string }): Observable<ApiResponse<VoteStatusData>> {
    const voteId = params.voteId || params.id;
    if (!this.isValidId(params?.topicId) || !this.isValidId(voteId)) return throwError(() => new Error('Missing topicId or voteId'));
    const path = this.getAbsoluteUrlApi(`/topics/${params.topicId}/votes/${voteId}/status`);
    return this.http.get<ApiResponse<VoteStatusData>>(path, { params: { token: params.token }, withCredentials: true, observe: 'body', responseType: 'json' });
  }

  sign(data: { topicId: string; voteId?: string; id?: string; [key: string]: unknown }): Observable<VoteCastResponse> {
    const voteId = data.voteId || data.id;
    if (!this.isValidId(data?.topicId) || !this.isValidId(voteId)) return throwError(() => new Error('Missing topicId or voteId'));
    const path = this.getAbsoluteUrlApi(`/topics/${data.topicId}/votes/${voteId}/sign`);
    return this.http.post<ApiResponse<VoteCastResponse>>(path, data, { withCredentials: true, observe: 'body', responseType: 'json' })
      .pipe(map(res => res.data));
  }

  getVoteCountTotal(vote: VoteWithOptions): number {
    let voteCountTotal = 0;
    const options = vote?.options;
    const rows = (options as { rows: VoteOption[] })?.rows ?? (Array.isArray(options) ? options : []);
    for (const option of rows) {
      if (option.voteCount) {
        voteCountTotal += option.voteCount;
      }
    }
    return voteCountTotal;
  }

  hasVoteEnded(topic: Topic, vote: { endsAt?: string | Date | null } | null | undefined): boolean {
    if ([this.STATUSES.followUp, this.STATUSES.closed].indexOf(topic.status) > -1) {
      return true;
    }
    return !!(vote && vote.endsAt && new Date() > new Date(vote.endsAt));
  }

  hasVoteEndedExpired(topic: Topic, vote: { endsAt?: string | Date | null } | null | undefined): boolean {
    return [this.STATUSES.followUp, this.STATUSES.closed].indexOf(topic.status) > -1 || !!(vote?.endsAt && new Date() > new Date(vote.endsAt));
  }

  canVote(topic: Topic): boolean {
    return !!topic.vote && ((topic.permission.level !== 'none' || (topic.visibility === this.topicService.VISIBILITY.public)) && topic.status === this.STATUSES.voting);
  }

  canDelegate(topic: Topic): boolean {
    return this.canVote(topic) && topic.vote?.['delegationIsAllowed'] === true;
  }

  private getAbsoluteUrlApi(path: string): string {
    const prefix = this.userStore.isAuthenticated() ? '/api/users/self' : '/api';
    return `${this.apiUrl}${prefix}${path}`;
  }
}
