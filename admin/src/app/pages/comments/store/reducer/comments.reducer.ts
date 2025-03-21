// src/app/pages/comments/store/reducer/comments.reducer.ts
import {createReducer, on} from '@ngrx/store';
import * as CommentsActions from '../actions/comments.actions';
import {Comment} from '../../model/comment.model';

export interface State {
    comments: Comment[];
    loading: boolean;             // For fetching comments
    submissionLoading: boolean;   // For saving a new comment (reply)
    error: string | null;
}

export const initialState: State = {
    comments: [],
    loading: false,
    submissionLoading: false,
    error: null,
};

export const commentsReducer = createReducer(
    initialState,
    // Fetch comments actions
    on(CommentsActions.fetchComments, state => ({
        ...state,
        loading: true,
        error: null
    })),
    on(CommentsActions.fetchCommentsSuccess, (state, {comments}) => ({
        ...state,
        comments,
        loading: false,
        error: null
    })),
    on(CommentsActions.fetchCommentsFailure, (state, {error}) => ({
        ...state,
        loading: false,
        error
    })),
    // Create comment actions (for replies)
    on(CommentsActions.createComment, state => ({
        ...state,
        submissionLoading: true,
        error: null
    })),
    on(CommentsActions.createCommentSuccess, (state, {comment}) => ({
        ...state,
        comments: [...state.comments, comment],
        submissionLoading: false,
        error: null
    })),
    on(CommentsActions.createCommentFailure, (state, {error}) => ({
        ...state,
        submissionLoading: false,
        error
    })),
    on(CommentsActions.createReply, state => ({
        ...state,
        submissionLoading: true,
        error: null
    })),
    on(CommentsActions.createReplySuccess, (state, {comment}) => ({
        ...state,
        comments: [...state.comments, comment],
        submissionLoading: false,
        error: null
    })),
    on(CommentsActions.createReplyFailure, (state, {error}) => ({
        ...state,
        submissionLoading: false,
        error
    }))
);
