import {Routes} from '@angular/router';

import {RegisterComponent} from './register/register.component';
import {LockComponent} from './lock/lock.component';
import {LoginComponent} from './login/login.component';
import {ContactComponent} from "./contact-page/contact.component";
import {EventListComponent} from "./event-page/event-list.component";
import {CommentsComponent} from "./comments/comments.component";
import {MediaComponent} from "./media/media.component";

export const PagesRoutes: Routes = [{
    path: '',
    children: [{
        path: 'login',
        component: LoginComponent
    }, {
        path: 'lock',
        component: LockComponent
    }, {
        path: 'register',
        component: RegisterComponent
    },
        {path: 'contact-page', component: ContactComponent},
        {path: 'event-page', component: EventListComponent},
        {path: 'comments-page', component: CommentsComponent},
        {path: 'media', component: MediaComponent}
    ]
}];
