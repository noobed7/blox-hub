// effects/tree.effects.ts
import {inject, Injectable} from '@angular/core';
import {Actions, createEffect, ofType} from '@ngrx/effects';
import {catchError, map, mergeMap} from 'rxjs/operators';
import {of} from 'rxjs';
import {saveTreeFailure, saveTreeRequest, saveTreeSuccess} from "../store/actions/tree.actions";
import {TreeService} from "../service/tree.service";

@Injectable()
export class TreeEffects {

    private actions$ = inject(Actions)
    private treeService = inject(TreeService)

    saveTree$ = createEffect(() =>
        this.actions$.pipe(
            ofType(saveTreeRequest),
            mergeMap(action =>
                this.treeService.saveTree(action.tree).pipe(
                    map(() => saveTreeSuccess({tree: action.tree})),
                    catchError(error => of(saveTreeFailure({error})))
                )
            )
        )
    );
}
