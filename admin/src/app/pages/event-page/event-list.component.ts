// src/app/pages/event-page/event-list.component.ts
import { Component, OnInit } from '@angular/core';
import { Store } from '@ngrx/store';
import { Observable } from 'rxjs';
import * as EventActions from './store/actions/event.actions';
import { selectAllEvents, selectEventsLoading } from './store/selectors/event.selector';
import { Event } from './model/event.model';
import { MatDialog } from '@angular/material/dialog';
import { CreateEventModalComponent } from './create-event.component';

@Component({
    selector: 'app-event-list',
    templateUrl: './event-list.component.html',
    styleUrls: ['./event-list.component.scss']
})
export class EventListComponent implements OnInit {
    events$: Observable<Event[]>;
    loadingEvents$: Observable<boolean>;
    searchText: string = '';

    constructor(private store: Store, public dialog: MatDialog) {
        this.events$ = this.store.select(selectAllEvents);
        this.loadingEvents$ = this.store.select(selectEventsLoading);
    }

    ngOnInit(): void {
        this.store.dispatch(EventActions.fetchEvents());
    }

    openCreateEventModal(): void {
        this.dialog.open(CreateEventModalComponent, {
            width: '600px',
            disableClose: false,                // Allow closing when clicking outside
            hasBackdrop: true,                  // Show a backdrop
            backdropClass: 'custom-backdrop',   // Custom backdrop class for a darker background
            panelClass: 'custom-dialog-container' // Custom panel class to center the dialog
        });
    }

    onSearchChange(searchValue: string): void {
        this.searchText = searchValue;
    }
}
