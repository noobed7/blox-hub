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

        if (request.method === 'GET' && request.url.includes('/media')) {
            const mockedMedia = [
                { id: '1', type: 'image', url: './assets/img/Screen02.png', title: 'Image 1', description: 'Description 1', date: '2025-03-20T10:00:00Z' },
                { id: '2', type: 'video', url: 'https://videos.pexels.com/video-files/31219121/13334683_360_640_30fps.mp4', title: 'Video 1', description: 'Description 1', date: '2025-03-21T10:00:00Z' },
                { id: '3', type: 'image', url: 'https://images.pexels.com/photos/31223301/pexels-photo-31223301/free-photo-of-dramatic-tokyo-skyline-at-twilight-with-tokyo-tower.jpeg?auto=compress&cs=tinysrgb&w=600&lazy=load', title: 'Image 2', description: 'Description 2', date: '2025-03-22T10:00:00Z' },
                { id: '4', type: 'video', url: 'https://videos.pexels.com/video-files/30730662/13146453_640_360_25fps.mp4', title: 'Video 2', description: 'Description 3', date: '2025-03-23T10:00:00Z' },
                { id: '5', type: 'image', url: 'https://images.pexels.com/photos/13003306/pexels-photo-13003306.jpeg?auto=compress&cs=tinysrgb&w=600&lazy=load', title: 'Image 3', description: 'Description 3', date: '2025-03-24T10:00:00Z' },
                { id: '6', type: 'video', url: 'https://videos.pexels.com/video-files/31032885/13263570_640_360_25fps.mp4', title: 'Video 3', description: 'Description 3', date: '2025-03-25T10:00:00Z' },
                { id: '7', type: 'image', url: 'https://images.pexels.com/photos/31074953/pexels-photo-31074953/free-photo-of-young-woman-posing-outdoors-with-arms-raised.jpeg?auto=compress&cs=tinysrgb&w=600&lazy=load', title: 'Image 1', description: 'Description 1', date: '2025-03-20T10:00:00Z' },
                { id: '8', type: 'video', url: 'https://videos.pexels.com/video-files/31219121/13334683_360_640_30fps.mp4', title: 'Video 1', description: 'Description 1', date: '2025-03-21T10:00:00Z' },
                { id: '9', type: 'image', url: 'https://images.pexels.com/photos/31223301/pexels-photo-31223301/free-photo-of-dramatic-tokyo-skyline-at-twilight-with-tokyo-tower.jpeg?auto=compress&cs=tinysrgb&w=600&lazy=load', title: 'Image 2', description: 'Description 2', date: '2025-03-22T10:00:00Z' },
                { id: '10', type: 'video', url: 'https://videos.pexels.com/video-files/30730662/13146453_640_360_25fps.mp4', title: 'Video 2', description: 'Description 3', date: '2025-03-23T10:00:00Z' },
                { id: '11', type: 'image', url: 'https://images.pexels.com/photos/13003306/pexels-photo-13003306.jpeg?auto=compress&cs=tinysrgb&w=600&lazy=load', title: 'Image 3', description: 'Description 3', date: '2025-03-24T10:00:00Z' },
                { id: '12', type: 'video', url: 'https://videos.pexels.com/video-files/31032885/13263570_640_360_25fps.mp4', title: 'Video 3', description: 'Description 3', date: '2025-03-25T10:00:00Z' },
                { id: '1', type: 'image', url: 'https://images.pexels.com/photos/31074953/pexels-photo-31074953/free-photo-of-young-woman-posing-outdoors-with-arms-raised.jpeg?auto=compress&cs=tinysrgb&w=600&lazy=load', title: 'Image 1', description: 'Description 1', date: '2025-03-20T10:00:00Z' },
                { id: '2', type: 'video', url: 'https://videos.pexels.com/video-files/31219121/13334683_360_640_30fps.mp4', title: 'Video 1', description: 'Description 1', date: '2025-03-21T10:00:00Z' },
                { id: '3', type: 'image', url: 'https://images.pexels.com/photos/31223301/pexels-photo-31223301/free-photo-of-dramatic-tokyo-skyline-at-twilight-with-tokyo-tower.jpeg?auto=compress&cs=tinysrgb&w=600&lazy=load', title: 'Image 2', description: 'Description 2', date: '2025-03-22T10:00:00Z' },
            ];
            return of(new HttpResponse({ status: 200, body: mockedMedia })).pipe(delay(500));
        }

        if (request.method === 'POST' && request.url.includes('/comments')) {
            const mockResponse = new HttpResponse({
                status: 200,
                body: request.body
            });
            return of(mockResponse).pipe(delay(500));
        }

        if (request.method === 'GET' && request.url.includes('/posts?blogId')) {
            const mockedComments = [
                {
                    id: '1',
                    blogId: 'blog-123',
                    content: 'This is the first top-level comment.',
                    author: 'Alice',
                    date: '2025-03-15T10:00:00Z'
                },
                {
                    id: '2',
                    blogId: 'blog-123',
                    content: 'This is another insightful comment.',
                    author: 'Bob',
                    date: '2025-03-15T10:05:00Z'
                },
                {
                    id: '3',
                    blogId: 'blog-123',
                    content: 'I completely agree with the post!',
                    author: 'Charlie',
                    date: '2025-03-15T10:10:00Z',
                    parentId: '1' // Reply to comment 1
                },
                {
                    id: '4',
                    blogId: 'blog-123',
                    content: 'I have a question regarding the topic.',
                    author: 'Dave',
                    date: '2025-03-15T10:15:00Z'
                },
                {
                    id: '5',
                    blogId: 'blog-123',
                    content: 'Replying to Dave: The post already answers that question.',
                    author: 'Eve',
                    date: '2025-03-15T10:20:00Z',
                    parentId: '4' // Reply to comment 4
                },
                {
                    id: '6',
                    blogId: 'blog-123',
                    content: 'Great insights, looking forward to more!',
                    author: 'Frank',
                    date: '2025-03-15T10:25:00Z'
                }
            ];

            return of(new HttpResponse({status: 200, body: mockedComments})).pipe(delay(500));
        }

        // Check if the current environment is not production and no backend and the request is a GET to the posts endpoint
        if (request.method === 'GET' && request.url.includes('/posts')) {
            const mockedPosts = [
                {id: '1', title: 'Mock Post 1', content: 'This is the mocked content for post 1.'},
                {id: '2', title: 'Mock Post 2', content: 'This is the mocked content for post 2.'},
            ];

            // short delay to simulate network latency
            return of(new HttpResponse({status: 200, body: mockedPosts})).pipe(delay(500));
        } else if (request.method === 'GET' && request.url.includes('/events')) {
            const mockedEvents = [
                {
                    id: '1',
                    title: 'Angular Summit 2025',
                    description: 'Join us for a deep dive into the latest Angular innovations and best practices.',
                    location: 'New York, NY',
                    date: '2025-05-20',
                    time: '10:00',
                    organizerName: 'Angular Inc.',
                    organizerEmail: 'contact@angularsummit.com'
                },
                {
                    id: '2',
                    title: 'React Meetup',
                    description: 'An exciting meetup for React enthusiasts to network and learn.',
                    location: 'San Francisco, CA',
                    date: '2025-06-15',
                    time: '09:30',
                    organizerName: 'React Community',
                    organizerEmail: 'info@reactmeetup.com'
                },
                {
                    id: '3',
                    title: 'Vue.js Workshop',
                    description: 'Hands-on workshops and sessions to master Vue.js for modern web apps.',
                    location: 'Austin, TX',
                    date: '2025-07-10',
                    time: '11:00',
                    organizerName: 'Vue School',
                    organizerEmail: 'hello@vueschool.com'
                },
                {
                    id: '4',
                    title: 'Full Stack Bootcamp',
                    description: 'An intensive bootcamp covering both frontend and backend web development.',
                    location: 'Boston, MA',
                    date: '2025-08-05',
                    time: '08:00',
                    organizerName: 'Tech Bootcamp',
                    organizerEmail: 'bootcamp@tech.com'
                },
                {
                    id: '5',
                    title: 'JavaScript Conference',
                    description: 'Explore the future of JavaScript and modern web trends at this dynamic event.',
                    location: 'Los Angeles, CA',
                    date: '2025-09-01',
                    time: '10:30',
                    organizerName: 'JS Conf',
                    organizerEmail: 'contact@jsconf.com'
                },
                {
                    id: '6',
                    title: 'Mobile App Expo',
                    description: 'Discover the latest in mobile app development and innovative tech solutions.',
                    location: 'Chicago, IL',
                    date: '2025-10-12',
                    time: '09:45',
                    organizerName: 'Mobile Expo',
                    organizerEmail: 'expo@mobileapp.com'
                }
            ];

            return of(new HttpResponse({status: 200, body: mockedEvents})).pipe(delay(500));
        }


        // any other requests, let them pass through unchanged
        return next.handle(request);
    }
}
