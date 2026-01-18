// Template Store - In-memory storage for blog templates
import { BlogComponent } from "@/components/blog-builder/types";

export interface SavedTemplate {
  id: string;
  name: string;
  description?: string;
  thumbnail?: string;
  components: BlogComponent[];
  theme?: string;
  createdAt: Date;
  updatedAt: Date;
}

class TemplateStore {
  private templates: SavedTemplate[] = [];
  private listeners: Set<() => void> = new Set();

  subscribe(listener: () => void) {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  private notify() {
    this.listeners.forEach(listener => listener());
  }

  getAll(): SavedTemplate[] {
    return [...this.templates].sort((a, b) => b.updatedAt.getTime() - a.updatedAt.getTime());
  }

  getById(id: string): SavedTemplate | undefined {
    return this.templates.find(t => t.id === id);
  }

  create(template: Omit<SavedTemplate, 'id' | 'createdAt' | 'updatedAt'>): SavedTemplate {
    const now = new Date();
    const newTemplate: SavedTemplate = {
      ...template,
      id: `template-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`,
      createdAt: now,
      updatedAt: now,
    };
    this.templates.push(newTemplate);
    this.notify();
    return newTemplate;
  }

  update(id: string, updates: Partial<Omit<SavedTemplate, 'id' | 'createdAt'>>): SavedTemplate | null {
    const index = this.templates.findIndex(t => t.id === id);
    if (index === -1) return null;
    
    this.templates[index] = {
      ...this.templates[index],
      ...updates,
      updatedAt: new Date(),
    };
    this.notify();
    return this.templates[index];
  }

  delete(id: string): boolean {
    const index = this.templates.findIndex(t => t.id === id);
    if (index === -1) return false;
    
    this.templates.splice(index, 1);
    this.notify();
    return true;
  }

  search(query: string): SavedTemplate[] {
    const lowerQuery = query.toLowerCase();
    return this.templates.filter(
      t =>
        t.name.toLowerCase().includes(lowerQuery) ||
        t.description?.toLowerCase().includes(lowerQuery)
    );
  }
}

export const templateStore = new TemplateStore();
