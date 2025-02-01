import {Injectable, inject} from '@angular/core';
import {HttpClient} from '@angular/common/http';
import {Observable} from 'rxjs';
import {Post} from '../../models/post.model';

@Injectable()
export class PostService {
    private http = inject(HttpClient);

    // Use a test API endpoint. JSONPlaceholder is used as an example.
    private apiUrl = 'https://jsonplaceholder.typicode.com/posts';

    addPost(post: Post): Observable<Post> {
        return this.http.post<Post>(this.apiUrl, post);
    }
}
