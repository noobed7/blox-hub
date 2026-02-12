// Stats Store - In-memory storage for analytics data
export interface StatsData {
  pageViews: { date: string; views: number }[];
  topPosts: { title: string; views: number; slug: string }[];
  referrers: { source: string; visits: number }[];
  countries: { country: string; visits: number }[];
  devices: { device: string; percentage: number }[];
  totalViews: number;
  totalVisitors: number;
  avgTimeOnSite: string;
  bounceRate: string;
}

class StatsStore {
  private stats: StatsData = {
    pageViews: [
      { date: '2026-01-11', views: 245 },
      { date: '2026-01-12', views: 312 },
      { date: '2026-01-13', views: 289 },
      { date: '2026-01-14', views: 356 },
      { date: '2026-01-15', views: 423 },
      { date: '2026-01-16', views: 398 },
      { date: '2026-01-17', views: 467 },
      { date: '2026-01-18', views: 512 },
    ],
    topPosts: [
      { title: 'Печен праз', views: 1234, slug: 'roasted-leeks' },
      { title: 'Салата Коледен венец', views: 987, slug: 'christmas-wreath-salad' },
      { title: 'Сечуанско пиле', views: 856, slug: 'szechuan-chicken' },
      { title: 'Буябес', views: 743, slug: 'bouillabaisse' },
      { title: 'Аспержи със сос Грибиш', views: 621, slug: 'asparagus-gribiche' },
    ],
    referrers: [
      { source: 'Google', visits: 2456 },
      { source: 'Facebook', visits: 1234 },
      { source: 'Instagram', visits: 987 },
      { source: 'Direct', visits: 756 },
      { source: 'Twitter', visits: 432 },
    ],
    countries: [
      { country: 'Bulgaria', visits: 3421 },
      { country: 'United States', visits: 1234 },
      { country: 'United Kingdom', visits: 876 },
      { country: 'Germany', visits: 654 },
      { country: 'France', visits: 432 },
    ],
    devices: [
      { device: 'Mobile', percentage: 58 },
      { device: 'Desktop', percentage: 32 },
      { device: 'Tablet', percentage: 10 },
    ],
    totalViews: 12456,
    totalVisitors: 8234,
    avgTimeOnSite: '3m 42s',
    bounceRate: '42.3%',
  };

  private listeners: Set<() => void> = new Set();

  subscribe(listener: () => void) {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  private notify() {
    this.listeners.forEach(listener => listener());
  }

  get(): StatsData {
    return { ...this.stats };
  }

  refresh(): StatsData {
    // Simulate refreshing stats with slight variations
    this.stats = {
      ...this.stats,
      totalViews: this.stats.totalViews + Math.floor(Math.random() * 100),
      totalVisitors: this.stats.totalVisitors + Math.floor(Math.random() * 50),
    };
    this.notify();
    return this.get();
  }
}

export const statsStore = new StatsStore();
