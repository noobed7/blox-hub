// src/app/state/actions/post.actions.ts
import { createAction, props } from '@ngrx/store';
import { Post } from '../../../models/post.model';
import { Update } from '@ngrx/entity';

export const loadPosts = createAction('[Post] Load Posts');
export const loadPostsSuccess = createAction('[Post] Load Posts Success', props<{ posts: Post[] }>());

export const addPost = createAction('[Post] Add Post', props<{ post: Post }>());
export const updatePost = createAction('[Post] Update Post', props<{ post: Update<Post> }>());
export const deletePost = createAction('[Post] Delete Post', props<{ id: string }>());
