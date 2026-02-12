import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';

export interface Comment {
  id: string;
  postId: string;
  postTitle: string;
  author: string;
  email: string;
  content: string;
  date: string;
  status: 'approved' | 'pending' | 'spam';
  parentId?: string; // For replies
  replies?: Comment[];
}

interface CommentsStore {
  comments: Comment[];
  addComment: (comment: Omit<Comment, 'id' | 'date'>) => void;
  addReply: (parentId: string, replyContent: string) => void;
  updateComment: (id: string, updates: Partial<Comment>) => void;
  deleteComment: (id: string) => void;
  approveComment: (id: string) => void;
  markAsSpam: (id: string) => void;
  getCommentsByPost: (postId: string) => Comment[];
  getCommentsByStatus: (status: Comment['status']) => Comment[];
}

export const useCommentsStore = create(
  persist<CommentsStore>(
    (set, get) => ({
      comments: [
        {
          id: 'comment-1',
          postId: 'post-1',
          postTitle: 'Печен праз',
          author: 'Maria Ivanova',
          email: 'maria@example.com',
          content: 'Страхотна рецепта! Опитах я вчера и семейството ми я обожа!',
          date: '2026-01-15T10:30:00Z',
          status: 'approved',
          replies: [
            {
              id: 'reply-1',
              postId: 'post-1',
              postTitle: 'Печен праз',
              author: 'Admin',
              email: 'admin@blog.com',
              content: 'Благодаря ви много, Мария! Радвам се, че рецептата ви хареса! 😊',
              date: '2026-01-15T11:00:00Z',
              status: 'approved',
              parentId: 'comment-1',
            },
          ],
        },
        {
          id: 'comment-2',
          postId: 'post-1',
          postTitle: 'Печен праз',
          author: 'Georgi Petrov',
          email: 'georgi@example.com',
          content: 'Колко време трябва да се пече?',
          date: '2026-01-16T14:20:00Z',
          status: 'pending',
        },
        {
          id: 'comment-3',
          postId: 'post-2',
          postTitle: 'Салата Коледен венец',
          author: 'Elena Dimitrova',
          email: 'elena@example.com',
          content: 'Много красива салата! Перфектна за празниците.',
          date: '2026-01-14T09:15:00Z',
          status: 'approved',
        },
        {
          id: 'comment-4',
          postId: 'post-3',
          postTitle: 'Сечуанско пиле',
          author: 'Spam Bot',
          email: 'spam@spam.com',
          content: 'Buy cheap products here! Click this link...',
          date: '2026-01-17T22:45:00Z',
          status: 'spam',
        },
        {
          id: 'comment-5',
          postId: 'post-2',
          postTitle: 'Салата Коледен венец',
          author: 'Ivan Stoyanov',
          email: 'ivan@example.com',
          content: 'Може ли да се използва друг вид сирене?',
          date: '2026-01-18T11:00:00Z',
          status: 'pending',
        },
      ],
      addComment: (comment) => set((state) => ({
        comments: [
          ...state.comments,
          {
            ...comment,
            id: `comment-${Date.now()}`,
            date: new Date().toISOString(),
          },
        ],
      })),
      addReply: (parentId, replyContent) => set((state) => {
        const parentComment = state.comments.find(c => c.id === parentId);
        if (!parentComment) return state;

        const newReply: Comment = {
          id: `reply-${Date.now()}`,
          postId: parentComment.postId,
          postTitle: parentComment.postTitle,
          author: 'Admin', // In a real app, this would be the logged-in user
          email: 'admin@blog.com',
          content: replyContent,
          date: new Date().toISOString(),
          status: 'approved',
          parentId: parentId,
        };

        return {
          comments: state.comments.map((comment) =>
            comment.id === parentId
              ? { 
                  ...comment, 
                  replies: [...(comment.replies || []), newReply] 
                }
              : comment
          ),
        };
      }),
      updateComment: (id, updates) => set((state) => ({
        comments: state.comments.map((comment) =>
          comment.id === id ? { ...comment, ...updates } : comment
        ),
      })),
      deleteComment: (id) => set((state) => ({
        comments: state.comments.filter((comment) => comment.id !== id),
      })),
      approveComment: (id) => set((state) => ({
        comments: state.comments.map((comment) =>
          comment.id === id ? { ...comment, status: 'approved' as const } : comment
        ),
      })),
      markAsSpam: (id) => set((state) => ({
        comments: state.comments.map((comment) =>
          comment.id === id ? { ...comment, status: 'spam' as const } : comment
        ),
      })),
      getCommentsByPost: (postId) => {
        return get().comments.filter((comment) => comment.postId === postId);
      },
      getCommentsByStatus: (status) => {
        return get().comments.filter((comment) => comment.status === status);
      },
    }),
    {
      name: 'comments-storage',
      storage: createJSONStorage(() => localStorage),
    }
  )
);
