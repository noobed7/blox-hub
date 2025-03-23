import {inject, Injectable} from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Media } from '../model/media.model';
import { Observable } from 'rxjs';

@Injectable()
export class MediaService {
    private apiUrl = '/api/media';
    private http = inject(HttpClient);

    getMedia(): Observable<Media[]> {
        return this.http.get<Media[]>(this.apiUrl);
    }
}
