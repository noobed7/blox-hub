// src/app/pages/comments/effects/comments.effects.ts
import {inject, Injectable} from '@angular/core';
import { Actions, createEffect, ofType } from '@ngrx/effects';
import * as CommentsActions from '../store/actions/comments.actions';
import { CommentsService } from '../service/comments.service';
import { catchError, map, mergeMap } from 'rxjs/operators';
import { of } from 'rxjs';

@Injectable()
export class CommentsEffects {
    private actions$ = inject(Actions);
    private commentsService = inject(CommentsService);

    fetchComments$ = createEffect(() =>
        this.actions$.pipe(
            ofType(CommentsActions.fetchComments),
            mergeMap(action =>
                this.commentsService.getComments(action.blogId).pipe(
                    map(comments => CommentsActions.fetchCommentsSuccess({ comments })),
                    catchError(error => of(CommentsActions.fetchCommentsFailure({ error })))
                )
            )
        )
    );

    createComment$ = createEffect(() =>
        this.actions$.pipe(
            ofType(CommentsActions.createComment),
            mergeMap(action =>
                this.commentsService.createComment(action.comment).pipe(
                    map(comment => CommentsActions.createCommentSuccess({ comment })),
                    catchError(error => of(CommentsActions.createCommentFailure({ error })))
                )
            )
        )
    );

    createReply$ = createEffect(() =>
        this.actions$.pipe(
            ofType(CommentsActions.createReply),
            mergeMap(action =>
                this.commentsService.createComment(action.comment).pipe(
                    map(comment => CommentsActions.createReplySuccess({ comment })),
                    catchError(error => of(CommentsActions.createReplyFailure({ error })))
                )
            )
        )
    );
}
