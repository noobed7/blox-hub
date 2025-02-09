import {inject, Injectable} from '@angular/core';
import {Actions, createEffect, ofType} from '@ngrx/effects';
import {mergeMap, map, catchError, tap} from 'rxjs/operators';
import {of} from 'rxjs';
import {Post} from 'app/models/post.model';
import {
    addPost,
    addPostFailure,
    addPostSuccess, deletePost, deletePostFailure, deletePostSuccess, loadPosts, loadPostsFailure, loadPostsSuccess,
    updatePost,
    updatePostFailure,
    updatePostSuccess
} from "../store/actions/post.actions";
import {PostService} from "../service/post.service";
import Swal from "sweetalert2";

@Injectable()
export class PostEffects {

    private actions$ = inject(Actions);
    private postService = inject(PostService);

    // Effect for loading the posts
    loadPosts$ = createEffect(() =>
        this.actions$.pipe(
            ofType(loadPosts),
            mergeMap(() =>
                this.postService.loadPosts().pipe(
                    map((posts: Post[]) => loadPostsSuccess({ posts })),
                    catchError(error => of(loadPostsFailure({ error })))
                )
            )
        )
    );

    // Effect for adding a post
    addPost$ = createEffect(() =>
        this.actions$.pipe(
            ofType(addPost),
            mergeMap(action =>
                this.postService.addPost(action.post).pipe(
                    map((postFromApi: Post) => addPostSuccess({ post: { ...postFromApi, id: action.post.id } })),
                    catchError(error => of(addPostFailure({ error })))
                )
            )
        )
    );

    // Effect for updating a post
    updatePost$ = createEffect(() =>
        this.actions$.pipe(
            ofType(updatePost),
            mergeMap(action =>
                this.postService.updatePost(action.post).pipe(
                    map(() => updatePostSuccess({ post: action.post })),
                    catchError(error => of(updatePostFailure({ error })))
                )
            )
        )
    );

    // Effect for deleting a post
    deletePost$ = createEffect(() =>
        this.actions$.pipe(
            ofType(deletePost),
            mergeMap(action =>
                this.postService.deletePost(action.id).pipe(
                    map(() => deletePostSuccess({ id: action.id })),
                    catchError(error => of(deletePostFailure({ error })))
                )
            )
        )
    );
}
