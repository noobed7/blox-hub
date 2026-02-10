// Media Library Store - In-memory storage (can be replaced with backend API)
export interface MediaItem {
  id: string;
  name: string;
  url: string;
  type: 'image' | 'video' | 'audio' | 'document';
  size: number;
  dimensions?: { width: number; height: number };
  uploadedAt: Date;
  alt?: string;
  caption?: string;
}

class MediaStore {
  private items: MediaItem[] = [
    {
      id: '1',
      name: 'hero-banner.jpg',
      url: '/placeholder.svg',
      type: 'image',
      size: 2400000,
      dimensions: { width: 1920, height: 1080 },
      uploadedAt: new Date('2024-01-15'),
      alt: 'Hero banner',
    },
    {
      id: '2',
      name: 'blog-cover-1.jpg',
      url: '/placeholder.svg',
      type: 'image',
      size: 890000,
      dimensions: { width: 1200, height: 630 },
      uploadedAt: new Date('2024-01-14'),
      alt: 'Blog cover',
    },
    {
      id: '3',
      name: 'team-photo.png',
      url: '/placeholder.svg',
      type: 'image',
      size: 1800000,
      dimensions: { width: 800, height: 600 },
      uploadedAt: new Date('2024-01-13'),
      alt: 'Team photo',
    },
  ];

  private listeners: Set<() => void> = new Set();

  subscribe(listener: () => void) {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  private notify() {
    this.listeners.forEach(listener => listener());
  }

  getAll(): MediaItem[] {
    return [...this.items];
  }

  getByType(type: MediaItem['type']): MediaItem[] {
    return this.items.filter(item => item.type === type);
  }

  getById(id: string): MediaItem | undefined {
    return this.items.find(item => item.id === id);
  }

  add(item: Omit<MediaItem, 'id' | 'uploadedAt'>): MediaItem {
    const newItem: MediaItem = {
      ...item,
      id: `media-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`,
      uploadedAt: new Date(),
    };
    this.items.unshift(newItem);
    this.notify();
    return newItem;
  }

  update(id: string, updates: Partial<MediaItem>): MediaItem | null {
    const index = this.items.findIndex(item => item.id === id);
    if (index === -1) return null;
    
    this.items[index] = { ...this.items[index], ...updates };
    this.notify();
    return this.items[index];
  }

  delete(id: string): boolean {
    const index = this.items.findIndex(item => item.id === id);
    if (index === -1) return false;
    
    this.items.splice(index, 1);
    this.notify();
    return true;
  }

  search(query: string): MediaItem[] {
    const lowerQuery = query.toLowerCase();
    return this.items.filter(
      item =>
        item.name.toLowerCase().includes(lowerQuery) ||
        item.alt?.toLowerCase().includes(lowerQuery) ||
        item.caption?.toLowerCase().includes(lowerQuery)
    );
  }
}

export const mediaStore = new MediaStore();
