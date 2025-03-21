// src/app/pages/event-page/filter.pipe.ts
import { Pipe, PipeTransform } from '@angular/core';
import { Event } from '../model/event.model';

@Pipe({
    name: 'filter'
})
export class FilterPipe implements PipeTransform {
    transform(events: Event[], searchText: string): Event[] {
        if (!events || !searchText) {
            return events;
        }
        searchText = searchText.toLowerCase();
        return events.filter(event =>
            event.title.toLowerCase().includes(searchText) ||
            event.description.toLowerCase().includes(searchText) ||
            event.location.toLowerCase().includes(searchText)
        );
    }
}
