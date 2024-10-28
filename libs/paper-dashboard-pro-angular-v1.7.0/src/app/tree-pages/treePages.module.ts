import { NgModule } from '@angular/core';
import { RouterModule } from '@angular/router';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { treePagesRoutes } from './treePages.routing';
import { TreeComponent } from './tree/tree.component';
import * as fromTree from './store/selectors/tree.selectors';
import { StoreModule } from '@ngrx/store';
import { NgbToastModule } from '@ng-bootstrap/ng-bootstrap';

@NgModule({
    imports: [
        CommonModule,
        RouterModule.forChild(treePagesRoutes),
        FormsModule,
        StoreModule.forFeature({
            name: fromTree.featureKey,
            reducer: fromTree.reducers
          }),
        NgbToastModule
    ],
    declarations: [TreeComponent]
})

export class TreePagesModule {}
