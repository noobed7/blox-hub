import {inject, Injectable} from '@angular/core';
import {HttpClient} from '@angular/common/http';
import {Comment} from '../model/comment.model';
import {Observable} from 'rxjs';

@Injectable()
export class CommentsService {
    private http = inject(HttpClient);

    // Use a test API endpoint. JSONPlaceholder is used as an example.
    private apiUrl = 'https://jsonplaceholder.typicode.com/posts';

    getComments(blogId: string): Observable<Comment[]> {
        return this.http.get<Comment[]>(`${this.apiUrl}?blogId=${blogId}`);
    }

    createComment(comment: Comment): Observable<Comment> {
        return this.http.post<Comment>(`${this.apiUrl}/comments`, comment);
    }
}
