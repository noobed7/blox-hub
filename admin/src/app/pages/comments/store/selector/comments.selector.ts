// src/app/pages/comments/store/selectors/comments.selector.ts
import { createFeatureSelector, createSelector } from '@ngrx/store';
import * as fromComments from '../reducer/comments.reducer';

export const selectCommentsState = createFeatureSelector<fromComments.State>('comments');

export const selectAllComments = createSelector(
    selectCommentsState,
    state => state.comments
);

export const selectCommentsLoading = createSelector(
    selectCommentsState,
    state => state.loading
);

export const selectCommentsSubmissionLoading = createSelector(
    selectCommentsState,
    state => state.submissionLoading
);

export const selectCommentsError = createSelector(
    selectCommentsState,
    state => state.error
);
