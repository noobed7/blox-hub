import { Component, OnInit } from '@angular/core';
import { Store } from '@ngrx/store';
import { Observable, BehaviorSubject, combineLatest } from 'rxjs';
import { map } from 'rxjs/operators';
import { Media } from './model/media.model';
import * as MediaActions from './store/actions/media.actions';
import { selectAllMedia, selectMediaLoading } from './store/selectors/media.selectors';
import { MediaFullViewComponent } from './media-full-view.component';
import { MatDialog } from '@angular/material/dialog';
import {MatIconRegistry} from "@angular/material/icon";

@Component({
    selector: 'app-media',
    templateUrl: './media.component.html',
    styleUrls: ['./media.component.scss']
})
export class MediaComponent implements OnInit {
    // Original media and loading observables
    private matIconReg: MatIconRegistry
    media$: Observable<Media[]>;
    loading$: Observable<boolean>;

    // Category filter observables
    categories: string[] = ['All', 'Photos', 'Videos'];
    private selectedCategory$ = new BehaviorSubject<string>('All');

    // Derived observable of filtered media
    filteredMedia$: Observable<Media[]>;

    // this for display in template if needed
    selectedCategory: string = 'All';

    sideMenuOpen = true;

    constructor(private store: Store, private dialog: MatDialog) {
        this.media$ = this.store.select(selectAllMedia);
        this.loading$ = this.store.select(selectMediaLoading);
    }

    ngOnInit(): void {
        this.store.dispatch(MediaActions.fetchMedia());
        // Combine media list and selected category to create a filtered stream
        this.filteredMedia$ = combineLatest([this.media$, this.selectedCategory$]).pipe(
            map(([media, category]) => {
                if (category === 'All') {
                    return media;
                } else if (category === 'Photos') {
                    return media.filter(item => item.type === 'image');
                } else if (category === 'Videos') {
                    return media.filter(item => item.type === 'video');
                }
                return media;
            })
        );
    }

    filterByCategory(category: string): void {
        this.selectedCategory = category; // for non-observable bindings if needed
        this.selectedCategory$.next(category);
    }

    toggleSideMenu(): void {
        this.sideMenuOpen = !this.sideMenuOpen;
    }

    openFullView(item: Media): void {
        this.dialog.open(MediaFullViewComponent, {
            width: '90%',
            maxWidth: '800px',
            panelClass: 'custom-full-view-dialog',
            data: item
        });
    }
}
