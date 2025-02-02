import { createSelector, createFeatureSelector, combineReducers, Action } from '@ngrx/store';
import * as fromPost from '../reducers/post.reducer';

export const featureKey = 'post-data';

export interface CustomerState {
  [fromPost.featureKey]: fromPost.State;
}

export function reducers(state: CustomerState | undefined, action: Action) {
  return combineReducers({
    [fromPost.featureKey]: fromPost.postReducer,
  })(state, action);
}

// Select the feature state
export const selectPostState = createFeatureSelector<CustomerState>(featureKey);

// Select the post reducer state from feature state
const selectState = createSelector(
    selectPostState,
    (state) => state[fromPost.featureKey]
);

// Select all posts
export const selectAllPosts = createSelector(
    selectState,
    fromPost.adapter.getSelectors().selectAll
);

// Select loading state
export const selectLoading = createSelector(
    selectState,
    (state) => state.loading
);

// Select error state
export const selectError = createSelector(
    selectState,
    (state) => state.error
);
