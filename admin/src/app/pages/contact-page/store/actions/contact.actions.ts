import { createAction, props } from '@ngrx/store';
import {Contact} from "../../model/contact.model";

export const submitContact = createAction(
    '[ContactModel] Submit ContactModel',
    props<{ contact: Contact }>()
);

export const submitContactSuccess = createAction(
    '[ContactModel] Submit ContactModel Success',
    props<{ contact: Contact }>()
);

export const submitContactFailure = createAction(
    '[ContactModel] Submit ContactModel Failure',
    props<{ error: any }>()
);
