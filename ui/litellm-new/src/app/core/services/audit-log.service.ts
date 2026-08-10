import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { AuditLogsResponse } from '../models/api.types';

export interface AuditLogQuery {
  page?: number;
  page_size?: number;
  action?: string;
  table_name?: string;
  changed_by?: string;
  start_date?: string;
  end_date?: string;
}

@Injectable({
  providedIn: 'root'
})
export class AuditLogService {
  constructor(private http: HttpClient) {}

  query(params: AuditLogQuery): Observable<AuditLogsResponse> {
    const queryParams = new URLSearchParams();
    queryParams.append('page', String(params.page || 1));
    queryParams.append('page_size', String(params.page_size || 50));
    if (params.action) queryParams.append('action', params.action);
    if (params.table_name) queryParams.append('table_name', params.table_name);
    if (params.changed_by) queryParams.append('changed_by', params.changed_by);
    if (params.start_date) queryParams.append('start_date', params.start_date);
    if (params.end_date) queryParams.append('end_date', params.end_date);
    return this.http.get<AuditLogsResponse>(`/ui/audit?${queryParams.toString()}`);
  }
}
