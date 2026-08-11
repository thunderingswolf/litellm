import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { SpendAnalyticsPaginatedResponse, DailySpendData, DailySpendMetadata } from '../models/api.types';

export interface TeamUsageQuery {
  start_date: string;
  end_date: string;
  team_ids?: string[];
  page?: number;
  page_size?: number;
}

@Injectable({
  providedIn: 'root'
})
export class TeamUsageService {
  constructor(private http: HttpClient) {}

  /**
   * 获取单页团队每日活动数据
   */
  query(params: TeamUsageQuery): Observable<SpendAnalyticsPaginatedResponse> {
    const queryParams = new URLSearchParams();
    queryParams.append('start_date', params.start_date);
    queryParams.append('end_date', params.end_date);
    queryParams.append('page', String(params.page || 1));
    queryParams.append('page_size', String(params.page_size || 100));
    if (params.team_ids && params.team_ids.length > 0) {
      queryParams.append('team_ids', params.team_ids.join(','));
    }
    queryParams.append('exclude_team_ids', 'litellm-dashboard');
    return this.http.get<SpendAnalyticsPaginatedResponse>(`/team/daily/activity?${queryParams.toString()}`);
  }

  /**
   * 循环拉取所有分页数据并合并
   */
  queryAll(params: TeamUsageQuery): Observable<{ results: DailySpendData[]; metadata: DailySpendMetadata }> {
    return new Observable((observer) => {
      const allResults: DailySpendData[] = [];
      let currentPage = 1;
      const pageSize = params.page_size || 100;

      const fetchPage = () => {
        this.query({ ...params, page: currentPage, page_size: pageSize }).subscribe({
          next: (res) => {
            allResults.push(...res.results);
            if (res.metadata.has_more) {
              currentPage++;
              fetchPage();
            } else {
              const mergedMetadata = this._computeMergedMetadata(allResults);
              observer.next({
                results: allResults,
                metadata: mergedMetadata
              });
              observer.complete();
            }
          },
          error: (err) => observer.error(err)
        });
      };

      fetchPage();
    });
  }

  /**
   * 从所有结果中计算合并后的 metadata
   */
  private _computeMergedMetadata(results: DailySpendData[]): DailySpendMetadata {
    const meta: DailySpendMetadata = {
      total_spend: 0,
      total_prompt_tokens: 0,
      total_completion_tokens: 0,
      total_tokens: 0,
      total_api_requests: 0,
      total_successful_requests: 0,
      total_failed_requests: 0,
      total_cache_read_input_tokens: 0,
      total_cache_creation_input_tokens: 0,
      page: 1,
      total_pages: 1,
      has_more: false
    };

    for (const day of results) {
      const m = day.metrics;
      meta.total_spend += m.spend;
      meta.total_prompt_tokens += m.prompt_tokens;
      meta.total_completion_tokens += m.completion_tokens;
      meta.total_tokens += m.total_tokens;
      meta.total_api_requests += m.api_requests;
      meta.total_successful_requests += m.successful_requests;
      meta.total_failed_requests += m.failed_requests;
      meta.total_cache_read_input_tokens += m.cache_read_input_tokens;
      meta.total_cache_creation_input_tokens += m.cache_creation_input_tokens;
    }

    return meta;
  }
}
