import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { Credential, CreateCredentialRequest } from '../models/api.types';

@Injectable({
  providedIn: 'root'
})
export class CredentialService {
  constructor(private http: HttpClient) {}

  list(): Observable<{ credentials: Credential[] }> {
    return this.http.get<{ credentials: Credential[] }>('/credentials');
  }

  create(data: CreateCredentialRequest): Observable<{ success: boolean; message: string }> {
    return this.http.post<{ success: boolean; message: string }>('/credentials', data);
  }

  delete(credentialName: string): Observable<{ success: boolean; message: string }> {
    return this.http.delete<{ success: boolean; message: string }>(`/credentials/${encodeURIComponent(credentialName)}`);
  }
}
