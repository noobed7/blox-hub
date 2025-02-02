import {Component, Input, AfterViewInit, ChangeDetectorRef} from '@angular/core';
import {DomSanitizer, SafeHtml} from '@angular/platform-browser';
import {NgbActiveModal} from '@ng-bootstrap/ng-bootstrap';

@Component({
    selector: 'post-model',
    templateUrl: './post-model.component.html',
})

export class PostModalComponent implements AfterViewInit {
    @Input() title!: string;
    @Input() content!: string;
    sanitizerContent: SafeHtml;

    constructor(
        public activeModal: NgbActiveModal,
        private sanitizer: DomSanitizer,
        private cdr: ChangeDetectorRef
    ) {}

    closeModal() {
        this.activeModal.close('Modal closed');
    }

    ngAfterViewInit(): void {
        this.setContent(this.content);
        // Force change detection
        this.cdr.detectChanges();
    }

    setContent(htmlContent: string) {
        this.sanitizerContent = this.sanitizer.bypassSecurityTrustHtml(htmlContent);
    }
}
