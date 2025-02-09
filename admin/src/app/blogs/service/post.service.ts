import {Injectable, inject} from '@angular/core';
import {HttpClient} from '@angular/common/http';
import {Observable} from 'rxjs';
import {Post} from '../../models/post.model';
import {Update} from "@ngrx/entity";

@Injectable()
export class PostService {
    private http = inject(HttpClient);

    // Use a test API endpoint. JSONPlaceholder is used as an example.
    private apiUrl = 'https://jsonplaceholder.typicode.com/posts';

    loadPosts(): Observable<Post[]> {
        return this.http.get<Post[]>(this.apiUrl);
    }

    addPost(post: Post): Observable<Post> {
        return this.http.post<Post>(this.apiUrl, post);
    }

    updatePost(post: Update<Post>): Observable<Post> {
        return this.http.patch<Post>(`${this.apiUrl}/${post.id}`, post.changes);
    }

    deletePost(id: string): Observable<any> {
        return this.http.delete(`${this.apiUrl}/${id}`);
    }
}
