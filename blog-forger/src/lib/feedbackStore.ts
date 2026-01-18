import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';

export interface FeedbackMessage {
  id: string;
  name: string;
  email: string;
  subject: string;
  message: string;
  date: string;
  status: 'new' | 'read' | 'replied' | 'archived';
  reply?: string;
  replyDate?: string;
}

interface FeedbackStore {
  messages: FeedbackMessage[];
  addMessage: (message: Omit<FeedbackMessage, 'id' | 'date' | 'status'>) => void;
  updateMessage: (id: string, updates: Partial<FeedbackMessage>) => void;
  deleteMessage: (id: string) => void;
  markAsRead: (id: string) => void;
  replyToMessage: (id: string, reply: string) => void;
  archiveMessage: (id: string) => void;
  getMessagesByStatus: (status: FeedbackMessage['status']) => FeedbackMessage[];
}

export const useFeedbackStore = create(
  persist<FeedbackStore>(
    (set, get) => ({
      messages: [
        {
          id: 'feedback-1',
          name: 'Elena Petrova',
          email: 'elena@example.com',
          subject: 'Въпрос относно рецептата за праз',
          message: 'Здравейте! Много ми хареса рецептата за печен праз. Може ли да използвам друг вид сирене вместо кашкавал?',
          date: '2026-01-17T10:30:00Z',
          status: 'new',
        },
        {
          id: 'feedback-2',
          name: 'Ivan Georgiev',
          email: 'ivan@example.com',
          subject: 'Благодарност',
          message: 'Искам да ви благодаря за всички чудесни рецепти! Семейството ми обожава всичко, което правя по вашите рецепти.',
          date: '2026-01-16T14:20:00Z',
          status: 'read',
          reply: 'Благодаря ви много за хубавите думи! Радвам се, че рецептите ви харесват!',
          replyDate: '2026-01-16T15:00:00Z',
        },
        {
          id: 'feedback-3',
          name: 'Maria Dimitrova',
          email: 'maria@example.com',
          subject: 'Предложение за нова рецепта',
          message: 'Бихте ли могли да споделите рецепта за безглутенов хляб? Това би било страхотно!',
          date: '2026-01-15T09:15:00Z',
          status: 'replied',
          reply: 'Благодаря за предложението! Скоро ще публикувам рецепта за безглутенов хляб.',
          replyDate: '2026-01-15T10:30:00Z',
        },
        {
          id: 'feedback-4',
          name: 'Georgi Stoyanov',
          email: 'georgi@example.com',
          subject: 'Проблем с рецептата',
          message: 'Опитах рецептата за сечуанско пиле, но излезе твърде люто. Има ли начин да намаля пикантността?',
          date: '2026-01-14T16:45:00Z',
          status: 'new',
        },
        {
          id: 'feedback-5',
          name: 'Desislava Ivanova',
          email: 'desi@example.com',
          subject: 'Поздравления',
          message: 'Поздравления за новия дизайн на сайта! Изглежда много по-модерно и лесно за навигация.',
          date: '2026-01-13T11:00:00Z',
          status: 'archived',
        },
      ],
      addMessage: (message) => set((state) => ({
        messages: [
          ...state.messages,
          {
            ...message,
            id: `feedback-${Date.now()}`,
            date: new Date().toISOString(),
            status: 'new',
          },
        ],
      })),
      updateMessage: (id, updates) => set((state) => ({
        messages: state.messages.map((message) =>
          message.id === id ? { ...message, ...updates } : message
        ),
      })),
      deleteMessage: (id) => set((state) => ({
        messages: state.messages.filter((message) => message.id !== id),
      })),
      markAsRead: (id) => set((state) => ({
        messages: state.messages.map((message) =>
          message.id === id ? { ...message, status: 'read' as const } : message
        ),
      })),
      replyToMessage: (id, reply) => set((state) => ({
        messages: state.messages.map((message) =>
          message.id === id
            ? {
                ...message,
                status: 'replied' as const,
                reply,
                replyDate: new Date().toISOString(),
              }
            : message
        ),
      })),
      archiveMessage: (id) => set((state) => ({
        messages: state.messages.map((message) =>
          message.id === id ? { ...message, status: 'archived' as const } : message
        ),
      })),
      getMessagesByStatus: (status) => {
        return get().messages.filter((message) => message.status === status);
      },
    }),
    {
      name: 'feedback-storage',
      storage: createJSONStorage(() => localStorage),
    }
  )
);
