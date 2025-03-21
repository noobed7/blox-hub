// src/app/pages/comments/comments.component.ts
import { Component, OnInit } from '@angular/core';
import { Store } from '@ngrx/store';
import * as CommentsActions from './store/actions/comments.actions';
import { Observable } from 'rxjs';
import { Comment } from './model/comment.model';
import { MatDialog } from '@angular/material/dialog';
import { selectAllComments, selectCommentsLoading } from './store/selector/comments.selector';
import { ReplyCommentModalComponent } from './reply-comment-modal.component';

@Component({
    selector: 'app-comments',
    templateUrl: './comments.component.html',
    styleUrls: ['./comments.component.scss']
})
export class CommentsComponent implements OnInit {
    comments$: Observable<Comment[]>;
    loading$: Observable<boolean>;
    blogId: string = 'blog-123'; // example blog id

    constructor(private store: Store, private dialog: MatDialog) {
        this.comments$ = this.store.select(selectAllComments);
        this.loading$ = this.store.select(selectCommentsLoading);
    }

    ngOnInit(): void {
        this.store.dispatch(CommentsActions.fetchComments({ blogId: this.blogId }));
    }

    // Utility method to get top-level comments
    getTopLevelComments(comments: Comment[]): Comment[] {
        return comments.filter(comment => !comment.parentId);
    }

    // Utility method to get replies for a given comment
    getReplies(commentId: string, comments: Comment[]): Comment[] {
        return comments.filter(comment => comment.parentId === commentId);
    }

    openReplyModal(parentComment: Comment): void {
        this.dialog.open(ReplyCommentModalComponent, {
            width: '400px',
            disableClose: false,
            hasBackdrop: true,
            backdropClass: 'custom-backdrop',
            panelClass: 'custom-dialog-container',
            data: { parentComment: parentComment, blogId: this.blogId }
        });
    }

    // New function to open the modal for adding a top-level comment
    openCommentModal(): void {
        this.dialog.open(ReplyCommentModalComponent, {
            width: '400px',
            disableClose: false,
            hasBackdrop: true,
            backdropClass: 'custom-backdrop',
            panelClass: 'custom-dialog-container',
            data: { blogId: this.blogId } // no parentComment provided
        });
    }
}
