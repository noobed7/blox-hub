import * as PostActions from './post.actions';
import { Post } from '../../../models/post.model';
import { Update } from '@ngrx/entity';

describe('Post Actions', () => {

    it('should create loadPosts action', () => {
        const action = PostActions.loadPosts();
        expect(action.type).toBe('[Post] Load Posts');
    });

    it('should create loadPostsSuccess action with posts', () => {
        const posts: Post[] = [{ id: '1', title: 'Test', content: 'Content' }];
        const action = PostActions.loadPostsSuccess({ posts });

        expect(action.type).toBe('[Post] Load Posts Success');
        expect(action.posts).toEqual(posts);
    });

    it('should create addPost action with a post', () => {
        const post: Post = { id: '2', title: 'New Post', content: 'More Content' };
        const action = PostActions.addPost({ post });

        expect(action.type).toBe('[Post] Add Post');
        expect(action.post).toEqual(post);
    });

    it('should create updatePost action with updated post', () => {
        const update: Update<Post> = { id: '1', changes: { title: 'Updated Title' } };
        const action = PostActions.updatePost({ post: update });

        expect(action.type).toBe('[Post] Update Post');
        expect(action.post).toEqual(update);
    });

    it('should create deletePost action with id', () => {
        const action = PostActions.deletePost({ id: '1' });

        expect(action.type).toBe('[Post] Delete Post');
        expect(action.id).toBe('1');
    });

});
