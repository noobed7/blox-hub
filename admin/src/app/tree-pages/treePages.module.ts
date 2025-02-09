import {NgModule} from '@angular/core';
import {RouterModule} from '@angular/router';
import {CommonModule} from '@angular/common';
import {FormsModule} from '@angular/forms';
import {treePagesRoutes} from './treePages.routing';
import {TreeComponent} from './tree/tree.component';
import * as fromTree from './store/selectors/tree.selectors';
import {StoreModule} from '@ngrx/store';
import {NgbToastModule} from '@ng-bootstrap/ng-bootstrap';
import {EffectsModule} from "@ngrx/effects";
import {NotificationEffects} from "../blogs/notifications/notification.effects";
import {TreeEffects} from "./effects/tree.effects";
import {TreeService} from "./service/tree.service";
import {NotificationService} from "../blogs/notifications/notification.service";

@NgModule({
    imports: [
        CommonModule,
        RouterModule.forChild(treePagesRoutes),
        FormsModule,
        StoreModule.forFeature({
            name: fromTree.featureKey,
            reducer: fromTree.reducers
        }),
        NgbToastModule,
        EffectsModule.forFeature([TreeEffects, NotificationEffects])
    ],
    declarations: [TreeComponent],
    providers: [TreeService, NotificationService]
})

export class TreePagesModule {
}
