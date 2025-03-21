import { Routes } from '@angular/router';
import { CommentsComponent } from './comments.component';

export const CommentsRoutes: Routes = [{
    path: '',
    children: [{
        path: 'pages/comments-page',
        component: CommentsComponent
    }]
}];
