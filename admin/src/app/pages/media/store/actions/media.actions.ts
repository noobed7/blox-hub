import { createAction, props } from '@ngrx/store';
import { Media } from '../../model/media.model';

export const fetchMedia = createAction('[Media] Fetch Media');

export const fetchMediaSuccess = createAction(
    '[Media] Fetch Media Success',
    props<{ media: Media[] }>()
);

export const fetchMediaFailure = createAction(
    '[Media] Fetch Media Failure',
    props<{ error: any }>()
);
