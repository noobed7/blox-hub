import {inject, Injectable} from '@angular/core';
import { Actions, createEffect, ofType } from '@ngrx/effects';
import * as MediaActions from '../store/actions/media.actions';
import { mergeMap, map, catchError } from 'rxjs/operators';
import { of } from 'rxjs';
import { MediaService } from '../service/media.service';

@Injectable()
export class MediaEffects {
    private actions$ = inject(Actions);
    private mediaService = inject(MediaService);

    fetchMedia$ = createEffect(() =>
        this.actions$.pipe(
            ofType(MediaActions.fetchMedia),
            mergeMap(() =>
                this.mediaService.getMedia().pipe(
                    map(media => MediaActions.fetchMediaSuccess({ media })),
                    catchError(error => of(MediaActions.fetchMediaFailure({ error })))
                )
            )
        )
    );
}
