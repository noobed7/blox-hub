import * as fromPost from '../reducers/post.reducer';
import {Post} from "../../../models/post.model";
import {featureKey, selectAllPosts, selectPostState} from "./post.selectors";

describe('Post Selectors', () => {
    // some dummy posts with id, title, and content
    const posts: Post[] = [
        {id: '1', title: 'First Post', content: 'Content of the first post'},
        {id: '2', title: 'Second Post', content: 'Content of the second post'}
    ];

    // Use the NgRx entity adapter setAll to create a dummy state slice
    const postState = fromPost.adapter.setAll(posts, fromPost.initialState);

    // The overall state is organized under the feature key (e.g., 'post-data')
    // and then the key from the reducer (fromPost.featureKey) holds the actual posts state.
    const fullState = {
        [featureKey]: {
            [fromPost.featureKey]: postState
        }
    };

    it('should select the feature state using selectPostState', () => {
        // selectPostState should pick the state slice under the 'post-data' key.
        const state = selectPostState(fullState);
        expect(state).toEqual({[fromPost.featureKey]: postState});
    });

    it('should select all posts using selectAllPosts', () => {
        // selectAllPosts uses the adapter’s selectAll function to return an array of posts.
        const result = selectAllPosts(fullState);
        expect(result).toEqual(posts);
    });

    it('should return an empty array when no posts are present', () => {
        // Create an empty posts state using the adapter
        const emptyPostState = fromPost.adapter.setAll([], fromPost.initialState);
        const emptyFullState = {
            [featureKey]: {
                [fromPost.featureKey]: emptyPostState
            }
        };
        const result = selectAllPosts(emptyFullState);
        expect(result).toEqual([]);
    });
});
