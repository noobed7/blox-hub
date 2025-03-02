import {inject, Injectable} from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Contact } from '../model/contact.model';
import { Observable } from 'rxjs';

@Injectable({
    providedIn: 'root',
})
export class ContactService {
    private http = inject(HttpClient);

    private apiUrl = 'https://jsonplaceholder.typicode.com/posts';

    submitContact(contact: Contact): Observable<Contact> {
        return this.http.post<Contact>(this.apiUrl, contact);
    }
}
