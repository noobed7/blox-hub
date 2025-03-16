// src/app/pages/comments/comments.module.ts
import {NgModule} from '@angular/core';
import {CommonModule} from '@angular/common';
import {ReactiveFormsModule, FormsModule} from '@angular/forms';
import {CommentsComponent} from './comments.component';
import {ReplyCommentModalComponent} from './reply-comment-modal.component';
import {RouterModule} from '@angular/router';
import {StoreModule} from '@ngrx/store';
import {commentsReducer} from './store/reducer/comments.reducer';
import {EffectsModule} from '@ngrx/effects';
import {CommentsEffects} from './effects/comments.effects';
import {CommentsService} from './service/comments.service';
import {MatDialogModule} from '@angular/material/dialog';
import {MatButtonModule} from '@angular/material/button';
import {MatFormFieldModule} from '@angular/material/form-field';
import {MatInputModule} from '@angular/material/input';
import {CommentsRoutes} from "./comments.routing";
import {NotificationEffects} from "../../notifications/notification.effects";
import {NotificationService} from "../../notifications/notification.service";
import {MatProgressSpinner} from "@angular/material/progress-spinner";

@NgModule({
    imports: [
        CommonModule,
        FormsModule,
        ReactiveFormsModule,
        RouterModule.forChild(CommentsRoutes),
        MatDialogModule,
        MatButtonModule,
        MatFormFieldModule,
        MatInputModule,
        StoreModule.forFeature('comments', commentsReducer),
        EffectsModule.forFeature([CommentsEffects, NotificationEffects]),
        MatProgressSpinner
    ],
    providers: [CommentsService, NotificationService],
    declarations: [
        CommentsComponent,
        ReplyCommentModalComponent
    ],
})
export class CommentsModule {
}
