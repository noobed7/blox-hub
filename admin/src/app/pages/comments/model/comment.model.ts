export interface Comment {
    id?: string;
    blogId: string;
    content: string;
    author: string;
    date: string;       // ISO date string
    parentId?: string;  // Optional: if present, this is a reply to another comment
}
