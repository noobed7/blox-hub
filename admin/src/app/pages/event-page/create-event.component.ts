// src/app/pages/event-page/create-event-modal.component.ts
import {Component, OnDestroy, OnInit} from '@angular/core';
import {FormBuilder, FormGroup, Validators} from '@angular/forms';
import {Store} from '@ngrx/store';
import * as EventActions from './store/actions/event.actions';
import {MatDialogRef} from '@angular/material/dialog';
import {Subject, takeUntil} from 'rxjs';
import {Actions, ofType} from "@ngrx/effects";

@Component({
    selector: 'app-create-event-modal',
    templateUrl: './create-event.component.html',
    styleUrls: ['./create-event.component.scss']
})
export class CreateEventModalComponent implements OnInit, OnDestroy {
    eventForm: FormGroup;
    loadingSubmit = false;
    private unsubscribe$ = new Subject<void>();

    constructor(
        private fb: FormBuilder,
        private store: Store,
        public dialogRef: MatDialogRef<CreateEventModalComponent>,
        private actions$: Actions
    ) {
    }

    ngOnInit(): void {
        this.eventForm = this.fb.group({
            title: ['', [Validators.required, Validators.minLength(3), Validators.maxLength(100)]],
            description: ['', [Validators.required, Validators.minLength(10)]],
            location: ['', Validators.required],
            date: ['', Validators.required],
            time: ['', Validators.required],
            organizerName: ['', [Validators.required, Validators.minLength(2)]],
            organizerEmail: ['', [Validators.required, Validators.email]]
        });

        // Listen for successful submission
        this.actions$.pipe(
            ofType(EventActions.submitEventSuccess),
            takeUntil(this.unsubscribe$)
        ).subscribe(() => {
            // Clear the form, stop loading, and close the modal with a result.
            this.eventForm.reset();
            this.loadingSubmit = false;
            this.dialogRef.close('created');
        });

        // Listen for submission failure (to stop the loading indicator)
        this.actions$.pipe(
            ofType(EventActions.submitEventFailure),
            takeUntil(this.unsubscribe$)
        ).subscribe(() => {
            // Optionally, show an error message.
            this.loadingSubmit = false;
        });
    }

    onSubmit() {
        if (this.eventForm.valid) {
            this.loadingSubmit = true;
            this.store.dispatch(EventActions.submitEvent({ event: this.eventForm.value }));
        } else {
            this.eventForm.markAllAsTouched();
        }
    }

    ngOnDestroy(): void {
        this.unsubscribe$.next();
        this.unsubscribe$.complete();
    }
}
