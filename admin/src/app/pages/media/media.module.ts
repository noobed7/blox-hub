import {NgModule} from '@angular/core';
import {CommonModule} from '@angular/common';
import {MediaComponent} from './media.component';
import {RouterModule} from '@angular/router';
import {MediaRoutes} from './media.routing';
import {StoreModule} from '@ngrx/store';
import {EffectsModule} from '@ngrx/effects';
import {mediaReducer} from './store/reducer/media.reducer';
import {MediaService} from './service/media.service';
import {MatProgressSpinnerModule} from '@angular/material/progress-spinner';
import {MediaEffects} from "./effects/media.effects";
import {MediaFullViewComponent} from "./media-full-view.component";
import {MatDialogModule} from "@angular/material/dialog";
import {MatButtonModule} from "@angular/material/button";
import {MatIcon, MatIconModule} from "@angular/material/icon";
import {NgxPanZoomModule} from "ngx-panzoom";
import {NgxImageZoomModule} from "ngx-image-zoom";

@NgModule({
    declarations: [
        MediaComponent,
        MediaFullViewComponent
    ],
    imports: [
        CommonModule,
        RouterModule.forChild(MediaRoutes),
        StoreModule.forFeature('media', mediaReducer),
        EffectsModule.forFeature([MediaEffects]),
        MatProgressSpinnerModule,
        MatDialogModule,
        MatButtonModule,
        MatIcon,
        MatIconModule,
        NgxPanZoomModule,
        NgxImageZoomModule
    ],
    providers: [MediaService]
})
export class MediaModule {
}