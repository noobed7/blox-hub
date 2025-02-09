import {TestBed} from '@angular/core/testing';
import {provideMockActions} from '@ngrx/effects/testing';
import {Observable, of, throwError} from 'rxjs';
import {PostEffects} from './post.effects';
import {
    addPost,
    addPostSuccess,
    addPostFailure,
    updatePost,
    updatePostSuccess,
    updatePostFailure, deletePost, deletePostSuccess, deletePostFailure
} from '../store/actions/post.actions';
import {provideHttpClientTesting} from '@angular/common/http/testing';
import {PostService} from "../service/post.service";
import {Post} from "../../models/post.model";
import {cold, hot} from "jasmine-marbles";
import {provideHttpClient} from "@angular/common/http";

describe('PostEffects', () => {
    let actions$: Observable<any>;
    let effects: PostEffects;
    let postService: jasmine.SpyObj<PostService>;

    beforeEach(() => {
        const postServiceSpy = jasmine.createSpyObj('PostService', ['addPost', 'updatePost', 'deletePost']);

        TestBed.configureTestingModule({
            providers: [
                PostEffects,
                provideMockActions(() => actions$),
                {provide: PostService, useValue: postServiceSpy},
                provideHttpClient(),
                provideHttpClientTesting()
            ],
        });

        effects = TestBed.inject(PostEffects);
        postService = TestBed.inject(PostService) as jasmine.SpyObj<PostService>;
    });

    it('should dispatch addPostSuccess on successful addPost', () => {
        const newPost: Post = {id: '1', title: 'Test Post', content: 'Test Content'};
        postService.addPost.and.returnValue(of(newPost));

        actions$ = hot('-a-', {a: addPost({post: newPost})});
        const expected = cold('-b-', {b: addPostSuccess({post: newPost})});

        expect(effects.addPost$).toBeObservable(expected);
    });

    it('should dispatch addPostFailure on failed addPost', () => {
        const error = new Error('Failed to add post');
        postService.addPost.and.returnValue(throwError(() => error));

        actions$ = hot('-a-', {a: addPost({post: {id: '1', title: 'Fail', content: 'Fail'}})});
        const expected = cold('-b-', {b: addPostFailure({error})});

        expect(effects.addPost$).toBeObservable(expected);
    });

    it('should dispatch updatePostSuccess on successful updatePost', () => {
        const updatedPost = { id: '1', changes: { title: 'Updated Title', content: 'Updated Content' } };
        const returnedPost = { id: '1', title: 'Updated Title', content: 'Updated Content' };

        postService.updatePost.and.returnValue(of(returnedPost));

        actions$ = hot('-a-', { a: updatePost({ post: updatedPost }) });
        const expected = cold('-b-', { b: updatePostSuccess({ post: updatedPost }) });

        expect(effects.updatePost$).toBeObservable(expected);
    });

    it('should dispatch updatePostFailure on failed updatePost', () => {
        const error = new Error('Failed to update post');
        const updatedPost = { id: '1', changes: { title: 'Updated Title' } };
        postService.updatePost.and.returnValue(throwError(() => error));

        actions$ = hot('-a-', { a: updatePost({ post: updatedPost }) });
        const expected = cold('-b-', { b: updatePostFailure({ error }) });

        expect(effects.updatePost$).toBeObservable(expected);
    });

    it('should dispatch deletePostSuccess on successful deletePost', () => {
        const postId = '1';
        postService.deletePost.and.returnValue(of(null));

        actions$ = hot('-a-', { a: deletePost({ id: postId }) });
        const expected = cold('-b-', { b: deletePostSuccess({ id: postId }) });

        expect(effects.deletePost$).toBeObservable(expected);
    });

    it('should dispatch deletePostFailure on failed deletePost', () => {
        const error = new Error('Failed to delete post');
        const postId = '1';
        postService.deletePost.and.returnValue(throwError(() => error));

        actions$ = hot('-a-', { a: deletePost({ id: postId }) });
        const expected = cold('-b-', { b: deletePostFailure({ error }) });

        expect(effects.deletePost$).toBeObservable(expected);
    });
});
