import {inject, Injectable} from '@angular/core';
import { Actions, createEffect, ofType } from '@ngrx/effects';
import * as ContactActions from '../store/actions/contact.actions';
import { catchError, map, mergeMap, of } from 'rxjs';
import { ContactService } from '../service/contact.service';

@Injectable()
export class ContactEffects {
    private actions$ = inject(Actions);
    private contactService = inject(ContactService);

    submitContact$ = createEffect(() =>
        this.actions$.pipe(
            ofType(ContactActions.submitContact),
            mergeMap(({ contact }) =>
                this.contactService.submitContact(contact).pipe(
                    map((responseContact) =>
                        ContactActions.submitContactSuccess({ contact: responseContact })
                    ),
                    catchError((error) =>
                        of(ContactActions.submitContactFailure({ error: error.message || 'Submission failed' }))
                    )
                )
            )
        )
    );
}
