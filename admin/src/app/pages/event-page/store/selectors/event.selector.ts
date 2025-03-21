// src/app/pages/event-page/store/selectors/event.selector.ts
import { createFeatureSelector, createSelector } from '@ngrx/store';
import * as fromEvent from '../reducer/event.reducer';

export const selectEventState = createFeatureSelector<fromEvent.State>('event');

export const selectEventsLoading = createSelector(
    selectEventState,
    (state) => state.loadingEvents
);

export const eventSubmittingLoading = createSelector(
    selectEventState,
    (state) => state.loadingSubmit
);

export const selectEventError = createSelector(
    selectEventState,
    (state) => state.error
);

export const selectEventSuccess = createSelector(
    selectEventState,
    (state) => state.success
);

export const selectAllEvents = createSelector(
    selectEventState,
    (state) => state.events
);
