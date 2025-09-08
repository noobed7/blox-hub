import { Component, Inject, AfterViewInit, ChangeDetectorRef } from '@angular/core';
import { MAT_DIALOG_DATA, MatDialogRef } from '@angular/material/dialog';
import { Media } from './model/media.model';

@Component({
    selector: 'app-media-full-view',
    templateUrl: './media-full-view.component.html',
    styleUrls: ['./media-full-view.component.scss']
})
export class MediaFullViewComponent implements AfterViewInit {
    constructor(
        public dialogRef: MatDialogRef<MediaFullViewComponent>,
        @Inject(MAT_DIALOG_DATA) public data: Media,
        private cdr: ChangeDetectorRef
    ) {}

    ngAfterViewInit() {
        this.dialogRef.afterOpened().subscribe(() => {
            // Delay to give the image time to load
            setTimeout(() => {
                window.dispatchEvent(new Event('resize'));
                this.cdr.detectChanges();
            }, 100); // Adjust delay as needed
        });
    }

    onClose(): void {
        this.dialogRef.close();
    }
}
