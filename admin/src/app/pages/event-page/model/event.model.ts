export interface Event {
    id?: string;
    title: string;
    description: string;
    location: string;
    date: string;       // ISO string date
    time: string;       // HH:mm format
    organizerName: string;
    organizerEmail: string;
}