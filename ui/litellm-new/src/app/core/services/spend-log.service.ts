import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { SpendLogsResponse, SpendLogDetail } from '../models/api.types';

export interface SpendLogQuery {
  start_date?: string;
  end_date?: string;
  page?: number;
  page_size?: number;
  model?: string;
  status_filter?: string;
  api_key?: string;
  team_id?: string;
  key_alias?: string;
}

@Injectable({
  providedIn: 'root'
})
export class SpendLogService {
  constructor(private http: HttpClient) {}

  query(params: SpendLogQuery): Observable<SpendLogsResponse> {
    const queryParams = new URLSearchParams();
    if (params.start_date) queryParams.append('start_date', params.start_date + ' 00:00:00');
    if (params.end_date) queryParams.append('end_date', params.end_date + ' 23:59:59');
    queryParams.append('page', String(params.page || 1));
    queryParams.append('page_size', String(params.page_size || 50));
    if (params.model) queryParams.append('model', params.model);
    if (params.status_filter) queryParams.append('status_filter', params.status_filter);
    if (params.api_key) queryParams.append('api_key', params.api_key);
    if (params.team_id) {
      queryParams.append('team_id', params.team_id);
    }
    if (params.key_alias) {
      queryParams.append('key_alias', params.key_alias);
    }
    return this.http.get<SpendLogsResponse>(`/spend/logs/v2?${queryParams.toString()}`);
  }

  getDetail(requestId: string): Observable<SpendLogDetail> {
    return this.http.get<SpendLogDetail>(`/spend/logs/ui/${encodeURIComponent(requestId)}`);
  }
}
