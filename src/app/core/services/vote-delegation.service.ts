import { Service, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { map, Observable, throwError } from 'rxjs';
import { ConfigStore } from '../state/config.store';
import { ApiResponse } from '../interfaces/api-response';

@Service()
export class VoteDelegationService {
  private http = inject(HttpClient);
  private configStore = inject(ConfigStore);

  private get baseUrl() { return this.configStore.api.baseUrl(); }

  private isValidId(value?: string | null): value is string {
    return typeof value === 'string' && value.trim().length > 0 && value !== 'undefined' && value !== 'null';
  }

  save(data: { topicId: string; voteId: string; userId: string }): Observable<unknown> {
    if (!this.isValidId(data?.topicId) || !this.isValidId(data?.voteId)) {
      return throwError(() => new Error('Missing topicId or voteId'));
    }
    return this.http.post<ApiResponse<unknown>>(
      `${this.baseUrl}/api/users/self/topics/${data.topicId}/votes/${data.voteId}/delegations`,
      data, { withCredentials: true }
    ).pipe(map(res => res.data));
  }

  delete(data: { topicId: string; voteId: string }): Observable<unknown> {
    if (!this.isValidId(data?.topicId) || !this.isValidId(data?.voteId)) {
      return throwError(() => new Error('Missing topicId or voteId'));
    }
    return this.http.delete<ApiResponse<unknown>>(
      `${this.baseUrl}/api/users/self/topics/${data.topicId}/votes/${data.voteId}/delegations`,
      { withCredentials: true }
    ).pipe(map(res => res.data));
  }
}
