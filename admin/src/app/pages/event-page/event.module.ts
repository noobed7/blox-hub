// src/app/pages/event-page/event.module.ts
import { NgModule } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterModule } from '@angular/router';
import { ReactiveFormsModule, FormsModule } from '@angular/forms';
import { EventListComponent } from './event-list.component';
import { CreateEventModalComponent } from './create-event.component';
import { EventRoutes } from './event.routing';
import { StoreModule } from '@ngrx/store';
import { EffectsModule } from '@ngrx/effects';
import { NotificationEffects } from '../../notifications/notification.effects';
import { NotificationService } from '../../notifications/notification.service';
import { EventService } from './service/event.service';
import { EventEffects } from './effects/event.effects';
import { eventReducer } from './store/reducer/event.reducer';

import { MatDialogModule } from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatButtonModule } from '@angular/material/button';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import {MatIcon, MatIconModule} from '@angular/material/icon';

import { FilterPipe } from './filter/filter.pipe';
import {MatCard, MatCardContent, MatCardHeader} from "@angular/material/card";
import {ToolbarModule} from "primeng/toolbar";
import {ProgressSpinnerModule} from "primeng/progressspinner";
import {CardModule} from "primeng/card";
import {ButtonDirective} from "primeng/button";
import {InputTextModule} from "primeng/inputtext";
import {TextFieldModule} from "@angular/cdk/text-field";

@NgModule({
    imports: [
        CommonModule,
        RouterModule.forChild(EventRoutes),
        ReactiveFormsModule,
        FormsModule,
        MatDialogModule,
        MatFormFieldModule,
        MatInputModule,
        MatButtonModule,
        MatProgressSpinnerModule,
        StoreModule.forFeature('event', eventReducer),
        EffectsModule.forFeature([EventEffects, NotificationEffects]),
        MatIcon,
        MatCard,
        MatCardHeader,
        MatCardContent,
        ToolbarModule,
        ProgressSpinnerModule,
        CardModule,
        ButtonDirective,
        InputTextModule,
        TextFieldModule,
    ],
    providers: [EventService, NotificationService],
    declarations: [
        EventListComponent,
        CreateEventModalComponent,
        FilterPipe
    ]
})
export class EventModule {}
