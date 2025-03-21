// src/app/pages/event-page/store/actions/event.actions.ts
import { createAction, props } from '@ngrx/store';
import { Event } from '../../model/event.model';

// Create event actions
export const submitEvent = createAction(
    '[Event] Submit Event',
    props<{ event: Event }>()
);

export const submitEventSuccess = createAction(
    '[Event] Submit Event Success',
    props<{ event: Event }>()
);

export const submitEventFailure = createAction(
    '[Event] Submit Event Failure',
    props<{ error: any }>()
);

// Fetch events actions
export const fetchEvents = createAction('[Event List] Fetch Events');

export const fetchEventsSuccess = createAction(
    '[Event List] Fetch Events Success',
    props<{ events: Event[] }>()
);

export const fetchEventsFailure = createAction(
    '[Event List] Fetch Events Failure',
    props<{ error: any }>()
);
