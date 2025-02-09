import { postReducer, initialState, State, adapter } from './post.reducer';
import * as PostActions from '../actions/post.actions';
import { Post } from '../../../models/post.model';

describe('Post Reducer', () => {

    it('should return default state when no action is provided', () => {
        const newState = postReducer(undefined, { type: 'UNKNOWN' } as any);
        expect(newState).toEqual(initialState);
    });

    it('should load posts successfully', () => {
        const posts: Post[] = [{ id: '1', title: 'Test Post', content: 'Content' }];
        const action = PostActions.loadPostsSuccess({ posts });
        const newState = postReducer(initialState, action);

        expect(newState).toEqual(adapter.setAll(posts, initialState));
    });

    it('should add a post', () => {
        const post: Post = { id: '2', title: 'New Post', content: 'More Content' };
        const action = PostActions.addPostSuccess({ post });
        const newState = postReducer(initialState, action);

        expect(newState.entities['2']).toEqual(post);
    });

    it('should update a post', () => {
        const post: Post = { id: '3', title: 'Old Title', content: 'Old Content' };
        const stateWithPost = adapter.addOne(post, initialState);
        const updateAction = PostActions.updatePostSuccess({ post: { id: '3', changes: { title: 'Updated Title' } } });

        const newState = postReducer(stateWithPost, updateAction);

        expect(newState.entities['3']?.title).toBe('Updated Title');
    });

    it('should delete a post', () => {
        const post: Post = { id: '4', title: 'Delete Me', content: 'Content' };
        const stateWithPost = adapter.addOne(post, initialState);
        const action = PostActions.deletePostSuccess({ id: '4' });

        const newState = postReducer(stateWithPost, action);

        expect(newState.entities['4']).toBeUndefined();
    });

});
