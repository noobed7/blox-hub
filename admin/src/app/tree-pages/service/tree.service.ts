// services/tree.service.ts
import {inject, Injectable} from '@angular/core';
import {Observable} from 'rxjs';
import {TreeNode} from 'app/tree-pages/models/tree.model';
import {HttpClient} from '@angular/common/http';

@Injectable()
export class TreeService {
    private apiUrl = 'https://jsonplaceholder.typicode.com/posts';
    private http = inject(HttpClient);

    // Save the entire tree in the backend
    saveTree(tree: TreeNode[]): Observable<TreeNode[]> {
        return this.http.post<TreeNode[]>(this.apiUrl, {tree});
    }
}
