import { createAction, props } from '@ngrx/store';
import { Comment } from '../../model/comment.model';

export const fetchComments = createAction(
    '[Comments] Fetch Comments',
    props<{ blogId: string }>()
);

export const fetchCommentsSuccess = createAction(
    '[Comments] Fetch Comments Success',
    props<{ comments: Comment[] }>()
);

export const fetchCommentsFailure = createAction(
    '[Comments] Fetch Comments Failure',
    props<{ error: any }>()
);

export const createComment = createAction(
    '[Comments] Create Comment',
    props<{ comment: Comment }>()
);

export const createCommentSuccess = createAction(
    '[Comments] Create Comment Success',
    props<{ comment: Comment }>()
);

export const createCommentFailure = createAction(
    '[Comments] Create Comment Failure',
    props<{ error: any }>()
);

export const createReply = createAction(
    '[Comments] Create Reply',
    props<{ comment: Comment }>()
);

export const createReplySuccess = createAction(
    '[Comments] Create Reply Success',
    props<{ comment: Comment }>()
);

export const createReplyFailure = createAction(
    '[Comments] Create Reply Failure',
    props<{ error: any }>()
);