import {Post} from "./post.model";

describe('Post Model', () => {
    it('should create a post instance', () => {
        const post: Post = { id: '1', title: 'Test Title', content: 'Test Content' };
        expect(post.id).toBe('1');
        expect(post.title).toBe('Test Title');
        expect(post.content).toBe('Test Content');
    });
});