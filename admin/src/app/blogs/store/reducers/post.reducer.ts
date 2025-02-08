import { createReducer, on } from '@ngrx/store';
import { EntityState, EntityAdapter, createEntityAdapter } from '@ngrx/entity';
import { Post } from '../../../models/post.model';
import * as PostActions from '../actions/post.actions';

export const featureKey = 'posts';

export interface State extends EntityState<Post> {
    posts: Post[];
    loading: boolean;
    error: any;
}

export const adapter: EntityAdapter<Post> = createEntityAdapter<Post>({
    selectId: (post: Post) => post.id
});

export const initialState: State = adapter.getInitialState({
    posts: [],
    loading: false,
    error: null
});

export const postReducer = createReducer(
    initialState,

    // Set loading state to true when an API request starts
    on(
        PostActions.loadPosts,
        PostActions.addPost,
        PostActions.updatePost,
        PostActions.deletePost,
        (state) => ({ ...state, loading: true })
    ),

    // Handle successful responses and reset loading
    on(PostActions.loadPostsSuccess, (state, { posts }) =>
        adapter.setAll(posts, { ...state, loading: false })
    ),

    on(PostActions.addPostSuccess, (state, { post }) =>
        adapter.addOne(post, { ...state, loading: false })
    ),

    on(PostActions.updatePostSuccess, (state, { post }) =>
        adapter.updateOne(post, { ...state, loading: false })
    ),

    on(PostActions.deletePostSuccess, (state, { id }) =>
        adapter.removeOne(id, { ...state, loading: false })
    ),

    // Handle failures and reset loading state
    on(
        PostActions.loadPostsFailure,
        PostActions.addPostFailure,
        PostActions.updatePostFailure,
        PostActions.deletePostFailure,
        (state, { error }) => ({ ...state, loading: false, error })
    )
);
