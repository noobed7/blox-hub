import { createReducer, on } from '@ngrx/store';
import * as MediaActions from '../actions/media.actions';
import { Media } from '../../model/media.model';

export interface State {
    media: Media[];
    loading: boolean;
    error: string | null;
}

export const initialState: State = {
    media: [],
    loading: false,
    error: null,
};

export const mediaReducer = createReducer(
    initialState,
    on(MediaActions.fetchMedia, state => ({
        ...state,
        loading: true,
        error: null
    })),
    on(MediaActions.fetchMediaSuccess, (state, { media }) => ({
        ...state,
        media,
        loading: false,
        error: null
    })),
    on(MediaActions.fetchMediaFailure, (state, { error }) => ({
        ...state,
        loading: false,
        error
    }))
);
