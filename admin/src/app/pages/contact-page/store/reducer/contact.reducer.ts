import { createReducer, on } from '@ngrx/store';
import * as ContactActions from '../actions/contact.actions';
import { Contact } from '../../model/contact.model';

export interface State {
    contact: Contact | null;
    loading: boolean;
    error: string | null;
    success: boolean;
}

export const initialState: State = {
    contact: null,
    loading: false,
    error: null,
    success: false,
};

export const contactReducer = createReducer(
    initialState,
    on(ContactActions.submitContact, (state) => ({
        ...state,
        loading: true,
        error: null,
        success: false,
    })),
    on(ContactActions.submitContactSuccess, (state, { contact }) => ({
        ...state,
        contact,
        loading: false,
        success: true,
        error: null,
    })),
    on(ContactActions.submitContactFailure, (state, { error }) => ({
        ...state,
        loading: false,
        error,
        success: false,
    }))
);
