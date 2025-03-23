import { createFeatureSelector, createSelector } from '@ngrx/store';
import * as fromMedia from '../reducer/media.reducer';

export const selectMediaState = createFeatureSelector<fromMedia.State>('media');

export const selectAllMedia = createSelector(
    selectMediaState,
    state => state.media
);

export const selectMediaLoading = createSelector(
    selectMediaState,
    state => state.loading
);

export const selectMediaError = createSelector(
    selectMediaState,
    state => state.error
);
