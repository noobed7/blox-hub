import {Routes} from '@angular/router';

import {AdminLayoutComponent} from './layouts/admin/admin-layout.component';
import {AuthLayoutComponent} from './layouts/auth/auth-layout.component';

export const AppRoutes: Routes = [{
    path: '',
    redirectTo: 'dashboard',
    pathMatch: 'full',
}, {
    path: '',
    component: AdminLayoutComponent,
    children: [
        {
            path: '',
            loadChildren: () => import('./dashboard/dashboard.module').then(x => x.DashboardModule)
        },
        {
            path: 'components',
            loadChildren: () => import('./components/components.module').then(x => x.ComponentsModule)
        }, {
            path: 'forms',
            loadChildren: () => import('./form/form.module').then(x => x.FormModule)
        }, {
            path: 'tables',
            loadChildren: () => import( './tables/tables.module').then(x => x.TablesModule)
        }, {
            path: 'maps',
            loadChildren: () => import( './maps/maps.module').then(x => x.MapsModule)
        }, {
            path: 'charts',
            loadChildren: () => import( './charts/charts.module').then(x => x.ChartsModule)
        }, {
            path: 'calendar',
            loadChildren: () => import( './calendar/calendar.module').then(x => x.CalendarModule)
        },
        {path: 'blogs', loadChildren: () => import('./blogs/blogs.module').then(m => m.BlogsModule)},
        {
            path: '',
            loadChildren: () => import( './userpage/user.module').then(x => x.UserModule)
        }, {
            path: '',
            loadChildren: () => import( './timeline/timeline.module').then(x => x.TimelineModule)
        }, {
            path: '',
            loadChildren: () => import( './widgets/widgets.module').then(x => x.WidgetsModule)
        }, {
            path: 'blog',
            loadChildren: () => import( './blogs/blogs.module').then(x => x.BlogsModule)
        }, {
            path: 'treePages',
            loadChildren: () => import( './tree-pages/treePages.module').then(x => x.TreePagesModule)
        }, {
            path: '',
            loadChildren: () => import('./pages/contact-page/contact.module').then(x => x.ContactModule)
        }, {
            path: '',
            loadChildren: () => import('./pages/comments/comments.module').then(x => x.CommentsModule)
        }, {
            path: '',
            loadChildren: () => import('./pages/event-page/event.module').then(x => x.EventModule)
        }, {
            path: '',
            loadChildren: () => import('./pages/media/media.module').then(x => x.MediaModule)
        }]
}, {
    path: '',
    component: AuthLayoutComponent,
    children: [{
        path: 'pages',
        loadChildren: () => import( './pages/pages.module').then(x => x.PagesModule)
    }]
},
];