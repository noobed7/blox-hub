import {TestBed} from '@angular/core/testing';
import {HttpTestingController, provideHttpClientTesting} from '@angular/common/http/testing';
import {PostService} from './post.service';
import {Post} from "../../models/post.model";
import {provideHttpClient} from "@angular/common/http";

describe('PostService', () => {
    let service: PostService;
    let httpMock: HttpTestingController;

    beforeEach(() => {
        TestBed.configureTestingModule({
            providers: [PostService, provideHttpClient(), provideHttpClientTesting()],
        });

        service = TestBed.inject(PostService);
        httpMock = TestBed.inject(HttpTestingController);
    });

    afterEach(() => {
        httpMock.verify(); // no unmatched HTTP requests
    });

    it('should add a post', () => {
        const newPost: Post = {id: '1', title: 'Test Post', content: 'Test Content'};

        service.addPost(newPost).subscribe((post) => {
            expect(post).toEqual(newPost);
        });

        const req = httpMock.expectOne('https://jsonplaceholder.typicode.com/posts');
        expect(req.request.method).toBe('POST');
        req.flush(newPost); // Mock the response
    });

    it('should update a post', () => {
        const updatedPost: Post = {id: '1', title: 'Updated Post', content: 'Updated Content'};

        service.updatePost({id: '1', changes: {title: 'Updated Post'}}).subscribe((post) => {
            expect(post.title).toBe('Updated Post');
        });

        const req = httpMock.expectOne('https://jsonplaceholder.typicode.com/posts/1');
        expect(req.request.method).toBe('PATCH');
        req.flush(updatedPost);
    });

    it('should delete a post', () => {
        service.deletePost('1').subscribe((response) => {
            expect(response).toBeNull();
        });

        const req = httpMock.expectOne('https://jsonplaceholder.typicode.com/posts/1');
        expect(req.request.method).toBe('DELETE');
        req.flush(null); // Mock delete response
    });
});
