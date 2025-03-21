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

            return of(new HttpResponse({ status: 200, body: mockedEvents })).pipe(delay(500));
        }


        // any other requests, let them pass through unchanged
        return next.handle(request);
    }
}
