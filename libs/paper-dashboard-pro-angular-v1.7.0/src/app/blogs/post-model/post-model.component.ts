import { Component, Input, AfterViewInit } from '@angular/core';
import { DomSanitizer, SafeHtml } from '@angular/platform-browser';
import { NgbActiveModal } from '@ng-bootstrap/ng-bootstrap';

@Component({
    selector: 'post-model',
    templateUrl: './post-model.component.html',
})

export class PostModalComponent implements AfterViewInit{
  @Input() title!: string; // Data passed to modal
  @Input() content!: string ; // Data passed to modal
  sanitizerContent: SafeHtml;

  constructor(public activeModal: NgbActiveModal,private sanitizer: DomSanitizer) {}

  closeModal() {
    this.activeModal.close('Modal closed');
  }

  ngAfterViewInit(): void {
    //Called after ngAfterContentInit when the component's view has been initialized. Applies to components only.
    //Add 'implements AfterViewInit' to the class.
    this.setContent(this.content);
  }

  setContent(htmlContent: string) {
    // Bypass sanitization and allow safe HTML content, including inline styles like text-align
    this.sanitizerContent = this.sanitizer.bypassSecurityTrustHtml(htmlContent);
  }
    
}
