import { NgModule } from '@angular/core';
import { RouterModule } from '@angular/router';
import { CommonModule } from '@angular/common';
import { FormsModule, ReactiveFormsModule } from '@angular/forms';
import { BlogsComponent } from './blogs.component';
import { blogsRoutes } from './blogs.routing';
import { StoreModule } from '@ngrx/store';
import * as fromPost from './store/selectors/post.selectors';
import { EditorComponent } from './editor/editor.component';
import { PostModalComponent } from './post-model/post-model.component';
import { NgbToastModule } from '@ng-bootstrap/ng-bootstrap';

@NgModule({
    imports: [
        CommonModule,
        ReactiveFormsModule,
        RouterModule.forChild(blogsRoutes),
        StoreModule.forFeature({
            name: fromPost.featureKey,
            reducer: fromPost.reducers
        }),
        FormsModule,
        NgbToastModule
    ],
    declarations: [BlogsComponent, EditorComponent,PostModalComponent],
})

export class BlogsModule {}
