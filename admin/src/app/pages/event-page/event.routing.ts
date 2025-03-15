import {Routes} from "@angular/router";
import {EventListComponent} from "./event-list.component";

export const EventRoutes: Routes = [{
    path: '',
    children: [{
        path: 'pages/event-page',
        component: EventListComponent
    }]
}];