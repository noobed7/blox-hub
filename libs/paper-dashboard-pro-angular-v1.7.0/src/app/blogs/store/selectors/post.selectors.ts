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

export const selectPostState = createFeatureSelector<CustomerState>(featureKey);

const selectState = createSelector(
  selectPostState,
  (state) => state[fromPost.featureKey],
);

export const selectAllPosts = createSelector(
  selectState,
  fromPost.adapter.getSelectors().selectAll
);
