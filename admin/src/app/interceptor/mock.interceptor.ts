import {Injectable} from '@angular/core';
import {HttpEvent, HttpHandler, HttpInterceptor, HttpRequest, HttpResponse} from '@angular/common/http';
import {Observable, of} from 'rxjs';
import {delay} from 'rxjs/operators';
import {environment} from "../../environments/environment";

@Injectable()
export class MockHttpInterceptor implements HttpInterceptor {
    intercept(request: HttpRequest<any>, next: HttpHandler): Observable<HttpEvent<any>> {

        if (environment.production || environment.backend) {
            return next.handle(request);
        }

        // Check if the current environment is not production and no backend and the request is a GET to the posts endpoint
        if (request.method === 'GET' && request.url.includes('/posts')) {
            const mockedPosts = [
                {id: '1', title: 'Mock Post 1', content: 'This is the mocked content for post 1.'},
                {id: '2', title: 'Mock Post 2', content: 'This is the mocked content for post 2.'},
            ];

            // short delay to simulate network latency
            return of(new HttpResponse({status: 200, body: mockedPosts})).pipe(delay(500));
        }

        // any other requests, let them pass through unchanged
        return next.handle(request);
    }
}
