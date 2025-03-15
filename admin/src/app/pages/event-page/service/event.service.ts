// src/app/pages/event-page/service/event.service.ts
import {inject, Injectable} from '@angular/core';
import {HttpClient} from '@angular/common/http';
import {Event} from '../model/event.model';
import {Observable} from 'rxjs';

@Injectable()
export class EventService {
    private http = inject(HttpClient);

    private apiUrl = 'https://jsonplaceholder.typicode.com/posts';
    private apiEventsUrl = 'https://jsonplaceholder.typicode.com/events';

    getEvents(): Observable<Event[]> {
        return this.http.get<Event[]>(this.apiEventsUrl);
    }

    saveEvent(event: Event): Observable<Event> {
        return this.http.post<Event>(this.apiUrl, event);
    }
}
