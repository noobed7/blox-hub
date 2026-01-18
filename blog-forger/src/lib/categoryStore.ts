// Category Store - In-memory storage for blog categories
export interface Category {
  id: string;
  name: string;
  slug: string;
  description?: string;
  image?: string;
  color?: string;
  postCount?: number;
  createdAt: Date;
}

class CategoryStore {
  private categories: Category[] = [
    {
      id: '1',
      name: 'Безглутенови',
      slug: 'bezglutenovi',
      description: 'Gluten-free recipes',
      color: '#10b981',
      postCount: 45,
      createdAt: new Date('2024-01-01'),
    },
    {
      id: '2',
      name: 'Основни',
      slug: 'osnovni',
      description: 'Main course recipes',
      color: '#3b82f6',
      postCount: 32,
      createdAt: new Date('2024-01-02'),
    },
    {
      id: '3',
      name: 'Десерти',
      slug: 'deserti',
      description: 'Dessert recipes',
      color: '#ec4899',
      postCount: 28,
      createdAt: new Date('2024-01-03'),
    },
    {
      id: '4',
      name: 'Салати',
      slug: 'salati',
      description: 'Salad recipes',
      color: '#22c55e',
      postCount: 18,
      createdAt: new Date('2024-01-04'),
    },
    {
      id: '5',
      name: 'Супи',
      slug: 'supi',
      description: 'Soup recipes',
      color: '#f59e0b',
      postCount: 15,
      createdAt: new Date('2024-01-05'),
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

  getAll(): Category[] {
    return [...this.categories].sort((a, b) => a.name.localeCompare(b.name));
  }

  getById(id: string): Category | undefined {
    return this.categories.find(cat => cat.id === id);
  }

  getBySlug(slug: string): Category | undefined {
    return this.categories.find(cat => cat.slug === slug);
  }

  add(category: Omit<Category, 'id' | 'createdAt' | 'postCount'>): Category {
    const newCategory: Category = {
      ...category,
      id: `cat-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`,
      postCount: 0,
      createdAt: new Date(),
    };
    this.categories.push(newCategory);
    this.notify();
    return newCategory;
  }

  update(id: string, updates: Partial<Category>): Category | null {
    const index = this.categories.findIndex(cat => cat.id === id);
    if (index === -1) return null;
    
    this.categories[index] = { ...this.categories[index], ...updates };
    this.notify();
    return this.categories[index];
  }

  delete(id: string): boolean {
    const index = this.categories.findIndex(cat => cat.id === id);
    if (index === -1) return false;
    
    this.categories.splice(index, 1);
    this.notify();
    return true;
  }

  search(query: string): Category[] {
    const lowerQuery = query.toLowerCase();
    return this.categories.filter(
      cat =>
        cat.name.toLowerCase().includes(lowerQuery) ||
        cat.slug.toLowerCase().includes(lowerQuery) ||
        cat.description?.toLowerCase().includes(lowerQuery)
    );
  }
}

export const categoryStore = new CategoryStore();
