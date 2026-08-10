import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { Deployment } from '../models/api.types';

@Injectable({
  providedIn: 'root'
})
export class ModelService {
  constructor(private http: HttpClient) {}

  list(): Observable<{ data: Deployment[] }> {
    return this.http.get<{ data: Deployment[] }>('/model/info');
  }

  create(data: Deployment): Observable<any> {
    return this.http.post('/model/new', data);
  }

  delete(modelId: string): Observable<any> {
    return this.http.post('/model/delete', { id: modelId });
  }
}
