// src/app/pages/comments/reply-comment-modal.component.ts
import {Component, Inject, OnInit, OnDestroy} from '@angular/core';
import {FormBuilder, FormGroup, Validators} from '@angular/forms';
import {MatDialogRef, MAT_DIALOG_DATA} from '@angular/material/dialog';
import {Store} from '@ngrx/store';
import * as CommentsActions from './store/actions/comments.actions';
import {Actions, ofType} from '@ngrx/effects';
import {Subject} from 'rxjs';
import {takeUntil} from 'rxjs/operators';
import {v4 as uuidv4} from 'uuid';

@Component({
    selector: 'app-reply-comment-modal',
    templateUrl: './reply-comment-modal.component.html',
    styleUrls: ['./reply-comment-modal.component.scss']
})
export class ReplyCommentModalComponent implements OnInit, OnDestroy {
    replyForm!: FormGroup;
    loadingSubmit = false;
    private unsubscribe$ = new Subject<void>();

    constructor(
        private fb: FormBuilder,
        private store: Store,
        private actions$: Actions,
        public dialogRef: MatDialogRef<ReplyCommentModalComponent>,
        @Inject(MAT_DIALOG_DATA)
        public data: { parentComment?: any; blogId: string } // parentComment is optional now
    ) {
    }

    ngOnInit(): void {
        this.replyForm = this.fb.group({
            id: [uuidv4()],
            content: ['', Validators.required],
            author: ['', Validators.required]
        });

        // Listen for successful comment creation
        this.actions$.pipe(
            ofType(CommentsActions.createCommentSuccess, CommentsActions.createReplySuccess),
            takeUntil(this.unsubscribe$)
        ).subscribe(() => {
            this.loadingSubmit = false;
            this.dialogRef.close('created');
        });

        // Listen for failure to optionally show an error (not closing the modal)
        this.actions$.pipe(
            ofType(CommentsActions.createCommentFailure, CommentsActions.createReplyFailure),
            takeUntil(this.unsubscribe$)
        ).subscribe(() => {
            this.loadingSubmit = false;
            // Optionally, display an error message.
        });
    }

    onSubmit(): void {
        if (this.replyForm.valid) {
            this.loadingSubmit = true;
            const comment = {
                ...this.replyForm.value,
                blogId: this.data.blogId,
                // Only set parentId if replying to a comment; if undefined, it will be a top-level comment
                parentId: this.data.parentComment ? this.data.parentComment.id : undefined,
                date: new Date().toISOString()
            };
            if (this.data.parentComment) {
                this.store.dispatch(CommentsActions.createReply({comment}));
            } else {
                this.store.dispatch(CommentsActions.createComment({comment}));
            }
            // Do not close immediately—wait for the success action
        } else {
            this.replyForm.markAllAsTouched();
        }
    }

    ngOnDestroy(): void {
        this.unsubscribe$.next();
        this.unsubscribe$.complete();
    }
}
