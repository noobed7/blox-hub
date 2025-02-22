import { Routes } from '@angular/router';
import {ContactComponent} from "./contact.component";

export const ContactRoutes: Routes = [{
    path: '',
    children: [{
        path: 'pages/contact-page',
        component: ContactComponent
    }]
}];
