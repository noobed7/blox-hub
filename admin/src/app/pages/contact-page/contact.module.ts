import {NgModule} from "@angular/core";
import {CommonModule} from "@angular/common";
import {RouterModule} from "@angular/router";
import {ReactiveFormsModule} from "@angular/forms";
import {ContactComponent} from "./contact.component";
import {ContactRoutes} from "./contact.routing";
import {StoreModule} from "@ngrx/store";
import {EffectsModule} from "@ngrx/effects";
import {NotificationEffects} from "../../notifications/notification.effects";
import {NotificationService} from "../../notifications/notification.service";
import {ContactService} from "./service/contact.service";
import {ContactEffects} from "./effects/contact.effects";
import {contactReducer} from "./store/reducer/contact.reducer";
import {GoogleMapsModule} from "@angular/google-maps";

@NgModule({
    imports: [
        CommonModule,
        RouterModule.forChild(ContactRoutes),
        ReactiveFormsModule,
        GoogleMapsModule,
        StoreModule.forFeature('contact', contactReducer),
        EffectsModule.forFeature([ContactEffects, NotificationEffects])
    ],
    providers: [ContactService, NotificationService],
    declarations: [ContactComponent]
})
export class ContactModule {
}
