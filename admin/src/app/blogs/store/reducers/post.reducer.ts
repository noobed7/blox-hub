// src/app/state/reducers/post.reducer.ts
import { createReducer, on } from '@ngrx/store';
import { EntityState, EntityAdapter, createEntityAdapter } from '@ngrx/entity';
import { Post } from '../../../models/post.model';
import * as PostActions from '../actions/post.actions';

export const featureKey = 'posts';

export interface State extends EntityState<Post> {
  posts: Post[];
}

export const adapter: EntityAdapter<Post> = createEntityAdapter<Post>({
  selectId: (post: Post) => post.id
});

export const initialState: State = adapter.getInitialState ({
  posts: []
});

export const postReducer = createReducer(
  initialState,
  on(PostActions.loadPostsSuccess, (state, { posts }) => adapter.setAll(posts, state)),
  on(PostActions.addPost, (state, { post }) => adapter.addOne(post, state)),
  on(PostActions.updatePost, (state, { post }) => adapter.updateOne(post, state)),
  on(PostActions.deletePost, (state, { id }) => adapter.removeOne(id, state))
);
