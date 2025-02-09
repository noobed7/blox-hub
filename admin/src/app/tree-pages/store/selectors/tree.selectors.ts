import {Action, combineReducers, createFeatureSelector, createSelector} from '@ngrx/store';
import * as fromTree from '../reducers/tree.reducer';

export const featureKey = 'tree';

export interface CustomerState {
    [fromTree.featureKey]: fromTree.State;
}

export function reducers(state: CustomerState | undefined, action: Action) {
    return combineReducers({
        [fromTree.featureKey]: fromTree.taskTreeReducer,
    })(state, action);
}

export const selectTreeState = createFeatureSelector<CustomerState>(featureKey);
const selectState = createSelector(
    selectTreeState,
    (state) => state[fromTree.featureKey],
);

export const selectTreeData = createSelector(
    selectState,
    fromTree.adapter.getSelectors().selectAll
);

export const selectLoading = createSelector(
    selectState,
    (state) => state.loading
);
