// Settings Store - In-memory storage for site settings
export interface SiteSettings {
  // General
  siteTitle: string;
  tagline: string;
  siteIcon?: string;
  language: string;
  timezone: string;
  
  // Reading
  postsPerPage: number;
  
  // Discussion
  emailOnComment: boolean;
  emailOnSpam: boolean;
  emailOnLike: boolean;
  requireApproval: boolean;
  requirePreviousApproval: boolean;
  
  // Date & Time
  dateFormat: string;
  timeFormat: string;
  
  // Social Media
  facebookUrl?: string;
  instagramUrl?: string;
  twitterUrl?: string;
  youtubeUrl?: string;
  
  // SEO
  metaDescription?: string;
  keywords?: string;
}

class SettingsStore {
  private settings: SiteSettings = {
    siteTitle: 'My Blog',
    tagline: 'Just another blog',
    language: 'en',
    timezone: 'UTC',
    postsPerPage: 10,
    emailOnComment: true,
    emailOnSpam: true,
    emailOnLike: false,
    requireApproval: false,
    requirePreviousApproval: true,
    dateFormat: 'MMMM d, yyyy',
    timeFormat: 'HH:mm',
  };

  private listeners: Set<() => void> = new Set();

  subscribe(listener: () => void) {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  private notify() {
    this.listeners.forEach(listener => listener());
  }

  get(): SiteSettings {
    return { ...this.settings };
  }

  update(updates: Partial<SiteSettings>): SiteSettings {
    this.settings = { ...this.settings, ...updates };
    this.notify();
    return this.get();
  }

  reset(): SiteSettings {
    this.settings = {
      siteTitle: 'My Blog',
      tagline: 'Just another blog',
      language: 'en',
      timezone: 'UTC',
      postsPerPage: 10,
      emailOnComment: true,
      emailOnSpam: true,
      emailOnLike: false,
      requireApproval: false,
      requirePreviousApproval: true,
      dateFormat: 'MMMM d, yyyy',
      timeFormat: 'HH:mm',
    };
    this.notify();
    return this.get();
  }
}

export const settingsStore = new SettingsStore();
