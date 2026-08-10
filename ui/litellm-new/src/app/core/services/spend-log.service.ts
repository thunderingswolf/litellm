import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { SpendLogsResponse } from '../models/api.types';

export interface SpendLogQuery {
  start_date: string;
  end_date: string;
  page?: number;
  page_size?: number;
  model?: string;
  status_filter?: string;
  api_key?: string;
}

@Injectable({
  providedIn: 'root'
})
export class SpendLogService {
  constructor(private http: HttpClient) {}

  query(params: SpendLogQuery): Observable<SpendLogsResponse> {
    const queryParams = new URLSearchParams();
    queryParams.append('start_date', params.start_date);
    queryParams.append('end_date', params.end_date);
    queryParams.append('page', String(params.page || 1));
    queryParams.append('page_size', String(params.page_size || 50));
    if (params.model) queryParams.append('model', params.model);
    if (params.status_filter) queryParams.append('status_filter', params.status_filter);
    if (params.api_key) queryParams.append('api_key', params.api_key);
    return this.http.get<SpendLogsResponse>(`/spend/logs/v2?${queryParams.toString()}`);
  }
}
