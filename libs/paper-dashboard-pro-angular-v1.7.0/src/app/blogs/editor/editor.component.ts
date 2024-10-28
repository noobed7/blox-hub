import { Component, AfterViewInit, OnDestroy, ViewChild, ElementRef, Input, Output, EventEmitter, signal, HostListener, Renderer2 } from '@angular/core';
import { config } from './editor.config';
declare const Jodit: any;

@Component({
  selector: "app-editor",
  templateUrl: "./editor.component.html",
  styleUrls: ["./editor.component.css"],
})
export class EditorComponent implements AfterViewInit, OnDestroy {
  @Input() content: string = "";
  @Output() updatedContent = new EventEmitter<string>();
  @ViewChild("editorPro", { static: true }) editorPro: ElementRef;
  isLoading = signal<boolean>(true); // Initialize loading state
  private jodit: any;


  ngAfterViewInit() {
    this.jodit = Jodit.make(this.editorPro.nativeElement, {
      ...config,
      language: "en",
      extraPlugins: [
        "autocomplete",
        "backup",
        "change-case",
        "color-picker",
        "emoji",
        "finder",
        "google-search",
        "paste-code",
        "show-blocks",
      ],
      license: "CB17M-2SG42-BTNLL-SI6MY",
      autofocus: false,
      width: 1000,
    });
    this.jodit.events.on("afterInit", () => {
      this.setContent();
      this.isLoading.set(false); // Hide loader after editor initialization
    });

    // Handle content changes
    this.jodit.events.on("change", (newContent: string) => {
      this.updatedContent.emit(newContent);
      this.content = newContent;
    });
  }

  ngOnDestroy() {
    if (this.jodit) {
      this.jodit.destruct(); // Clean up the editor on component destroy
    }
  }


  getContent() {
    const content = this.jodit.value; // Get the content directly from the jodit instance
    return content;
  }

  setContent() {
    this.jodit.value = this.content;
  }
}
