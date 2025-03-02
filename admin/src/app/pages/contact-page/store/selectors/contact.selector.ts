import { createSelector, createFeatureSelector } from '@ngrx/store';
import * as fromContact from '../reducer/contact.reducer';

export const selectContactState = createFeatureSelector<fromContact.State>('contact');

export const selectContactLoading = createSelector(
    selectContactState,
    (state) => state.loading
);

export const selectContactError = createSelector(
    selectContactState,
    (state) => state.error
);

export const selectContactSuccess = createSelector(
    selectContactState,
    (state) => state.success
);
