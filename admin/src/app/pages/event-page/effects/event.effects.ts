import {inject, Injectable} from '@angular/core';
import {Actions, createEffect, ofType} from '@ngrx/effects';
import {EventService} from '../service/event.service';
import * as EventActions from '../store/actions/event.actions';
import {catchError, map, mergeMap} from 'rxjs/operators';
import {of} from 'rxjs';
import {NotificationService} from '../../../notifications/notification.service';
import {ContactService} from "../../contact-page/service/contact.service";

@Injectable()
export class EventEffects {
    private actions$ = inject(Actions);
    private eventService = inject(EventService);

    fetchEvents$ = createEffect(() =>
        this.actions$.pipe(
            ofType(EventActions.fetchEvents),
            mergeMap(() =>
                this.eventService.getEvents().pipe(
                    map((events) => EventActions.fetchEventsSuccess({ events })),
                    catchError((error) => of(EventActions.fetchEventsFailure({ error })))
                )
            )
        )
    );

    submitEvent$ = createEffect(() =>
        this.actions$.pipe(
            ofType(EventActions.submitEvent),
            mergeMap(action =>
                this.eventService.saveEvent(action.event).pipe(
                    map(event => EventActions.submitEventSuccess({event})),
                    catchError(error => of(EventActions.submitEventFailure({error})))
                )
            )
        )
    );
}