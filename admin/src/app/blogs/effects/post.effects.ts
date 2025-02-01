import {inject, Injectable} from '@angular/core';
import {Actions, createEffect, ofType} from '@ngrx/effects';
import {mergeMap, map, catchError, tap} from 'rxjs/operators';
import {of} from 'rxjs';
import {Post} from 'app/models/post.model';
import {addPost, addPostFailure, addPostSuccess} from "../store/actions/post.actions";
import {PostService} from "../service/post.service";

@Injectable()
export class PostEffects {

    private actions$ = inject(Actions);
    private postService = inject(PostService);

    // Listen for the addPost action, call the API via the service,
    // and dispatch addPostSuccess or addPostFailure accordingly.
    addPost$ = createEffect(() =>
        this.actions$.pipe(
            ofType(addPost),
            mergeMap(action =>
                this.postService.addPost(action.post).pipe(
                    map((postFromApi: Post) => addPostSuccess({post: {...postFromApi, id: action.post.id}})),
                    catchError(error => of(addPostFailure({error})))
                )
            )
        )
    );
}
