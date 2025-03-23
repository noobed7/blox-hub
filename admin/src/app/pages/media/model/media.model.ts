export interface Media {
    id: string;
    type: 'image' | 'video';
    url: string;
    title: string;
    description?: string;
    date: string; // ISO date string
    category?: string;
}
