// src/app/pages/event-page/store/reducer/event.reducer.ts
import { createReducer, on } from '@ngrx/store';
import * as EventActions from '../actions/event.actions';
import { Event } from '../../model/event.model';

export interface State {
    events: Event[];
    loadingEvents: boolean;     // For fetching events
    loadingSubmit: boolean;      // For event submission
    error: string | null;
    success: boolean;
}

export const initialState: State = {
    events: [],
    loadingEvents: false,     // For fetching events
    loadingSubmit: false,      // For event submission
    error: null,
    success: false,
};

export const eventReducer = createReducer(
    initialState,
    // Create event
    on(EventActions.submitEvent, (state) => ({
        ...state,
        loadingSubmit: true,
        error: null,
        success: false,
    })),
    on(EventActions.submitEventSuccess, (state, { event }) => ({
        ...state,
        // Optionally push the new event into the list
        events: [...state.events, event],
        loadingSubmit: false,
        success: true,
        error: null,
    })),
    on(EventActions.submitEventFailure, (state, { error }) => ({
        ...state,
        loadingSubmit: false,
        error,
        success: false,
    })),
    // Fetch events
    on(EventActions.fetchEvents, (state) => ({
        ...state,
        loadingEvents: true,
        error: null,
    })),
    on(EventActions.fetchEventsSuccess, (state, { events }) => ({
        ...state,
        events,
        loadingEvents: false,
    })),
    on(EventActions.fetchEventsFailure, (state, { error }) => ({
        ...state,
        loadingEvents: false,
        error,
    }))
);
