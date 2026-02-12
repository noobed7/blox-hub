import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';

export interface Plugin {
  id: string;
  name: string;
  description: string;
  category: 'seo' | 'analytics' | 'social' | 'performance' | 'security' | 'content';
  enabled: boolean;
  icon: string;
  version: string;
  author: string;
  settings?: Record<string, any>;
}

interface PluginsStore {
  plugins: Plugin[];
  togglePlugin: (id: string) => void;
  updatePluginSettings: (id: string, settings: Record<string, any>) => void;
  getPluginsByCategory: (category: Plugin['category']) => Plugin[];
}

export const usePluginsStore = create(
  persist<PluginsStore>(
    (set, get) => ({
      plugins: [
        {
          id: 'seo-optimizer',
          name: 'SEO Optimizer',
          description: 'Automatically optimize your blog posts for search engines with meta tags, sitemaps, and structured data.',
          category: 'seo',
          enabled: true,
          icon: '🔍',
          version: '2.1.0',
          author: 'BlogForge Team',
        },
        {
          id: 'google-analytics',
          name: 'Google Analytics',
          description: 'Track your blog traffic and user behavior with Google Analytics integration.',
          category: 'analytics',
          enabled: true,
          icon: '📊',
          version: '1.5.2',
          author: 'Google',
          settings: {
            trackingId: 'UA-XXXXXXXXX-X',
          },
        },
        {
          id: 'social-sharing',
          name: 'Social Sharing Buttons',
          description: 'Add beautiful social sharing buttons to your blog posts for Facebook, Twitter, LinkedIn, and more.',
          category: 'social',
          enabled: true,
          icon: '📱',
          version: '3.0.1',
          author: 'BlogForge Team',
        },
        {
          id: 'image-optimizer',
          name: 'Image Optimizer',
          description: 'Automatically compress and optimize images for faster loading times without quality loss.',
          category: 'performance',
          enabled: false,
          icon: '🖼️',
          version: '1.2.0',
          author: 'BlogForge Team',
        },
        {
          id: 'lazy-loading',
          name: 'Lazy Loading',
          description: 'Improve page load speed by loading images and content only when they come into viewport.',
          category: 'performance',
          enabled: true,
          icon: '⚡',
          version: '2.0.0',
          author: 'BlogForge Team',
        },
        {
          id: 'spam-protection',
          name: 'Spam Protection',
          description: 'Protect your blog from spam comments and malicious bots with advanced filtering.',
          category: 'security',
          enabled: true,
          icon: '🛡️',
          version: '1.8.3',
          author: 'BlogForge Team',
        },
        {
          id: 'ssl-enforcer',
          name: 'SSL Enforcer',
          description: 'Automatically redirect all HTTP traffic to HTTPS for secure connections.',
          category: 'security',
          enabled: true,
          icon: '🔒',
          version: '1.0.5',
          author: 'BlogForge Team',
        },
        {
          id: 'reading-time',
          name: 'Reading Time Estimator',
          description: 'Display estimated reading time for each blog post to help readers plan their time.',
          category: 'content',
          enabled: true,
          icon: '⏱️',
          version: '1.1.0',
          author: 'BlogForge Team',
        },
        {
          id: 'related-posts',
          name: 'Related Posts',
          description: 'Show related posts at the end of each article to keep readers engaged.',
          category: 'content',
          enabled: false,
          icon: '🔗',
          version: '2.3.1',
          author: 'BlogForge Team',
        },
        {
          id: 'newsletter-popup',
          name: 'Newsletter Popup',
          description: 'Grow your email list with customizable newsletter signup popups.',
          category: 'content',
          enabled: false,
          icon: '✉️',
          version: '1.4.2',
          author: 'BlogForge Team',
        },
      ],
      togglePlugin: (id) => set((state) => ({
        plugins: state.plugins.map((plugin) =>
          plugin.id === id ? { ...plugin, enabled: !plugin.enabled } : plugin
        ),
      })),
      updatePluginSettings: (id, settings) => set((state) => ({
        plugins: state.plugins.map((plugin) =>
          plugin.id === id ? { ...plugin, settings: { ...plugin.settings, ...settings } } : plugin
        ),
      })),
      getPluginsByCategory: (category) => {
        return get().plugins.filter((plugin) => plugin.category === category);
      },
    }),
    {
      name: 'plugins-storage',
      storage: createJSONStorage(() => localStorage),
    }
  )
);
