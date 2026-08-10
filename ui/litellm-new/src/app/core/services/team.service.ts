import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { Team, CreateTeamRequest } from '../models/api.types';

@Injectable({
  providedIn: 'root'
})
export class TeamService {
  constructor(private http: HttpClient) {}

  list(): Observable<Team[]> {
    return this.http.get<Team[]>('/team/list');
  }

  info(teamId: string): Observable<any> {
    return this.http.get(`/team/info?team_id=${teamId}`);
  }

  create(data: CreateTeamRequest): Observable<Team> {
    return this.http.post<Team>('/team/new', data);
  }

  update(data: Partial<Team> & { team_id: string }): Observable<Team> {
    return this.http.post<Team>('/team/update', data);
  }

  delete(teamIds: string[]): Observable<any> {
    return this.http.post('/team/delete', { team_ids: teamIds });
  }
}
