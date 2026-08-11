import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { GenerateKeyRequest, GenerateKeyResponse, KeyListResponse } from '../models/api.types';

@Injectable({
  providedIn: 'root'
})
export class KeyService {
  constructor(private http: HttpClient) {}

  list(page: number = 1, size: number = 50): Observable<KeyListResponse> {
    return this.http.get<KeyListResponse>(`/key/list?page=${page}&size=${size}&return_full_object=true&include_team_keys=true&include_created_by_keys=true`);
  }

  generate(data: GenerateKeyRequest): Observable<GenerateKeyResponse> {
    return this.http.post<GenerateKeyResponse>('/key/generate', data);
  }

  delete(keys: string[]): Observable<any> {
    return this.http.post('/key/delete', { keys });
  }
}
