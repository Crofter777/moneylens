
import type { Timestamp } from 'firebase/firestore';

export interface Transaction {
  id: string; // Document ID from Firestore
  type: 'income' | 'expense'; // Determined based on amount sign usually
  amount: number; // Positive for income, negative for expense
  category: string;
  description?: string; // Made optional as per common usage
  date: Timestamp; // Firestore Timestamp for the transaction date
  userId: string;
  createdAt: Timestamp; // Firestore Timestamp for record creation
}

export interface Budget {
  id: string;
  category: string;
  limit: number;
  spent?: number; // Optional: Calculated or updated separately
  period: 'monthly' | 'weekly' | 'yearly'; // Added yearly
  userId: string;
  createdAt: Timestamp; // Add createdAt timestamp
  // Optional: Add start/end dates for the period
  startDate?: Timestamp;
  endDate?: Timestamp;
}

export interface Milestone {
    id: string;
    description: string;
    targetDate?: Timestamp;
    achievedDate?: Timestamp;
    targetAmount?: number; // For amount-based milestones
}

export interface Goal {
  id: string;
  title: string;
  targetAmount: number;
  currentAmount: number;
  deadline?: Timestamp; // Made optional
  milestones?: Milestone[]; // Made optional
  userId: string;
  createdAt: Timestamp;
  // Optional: Add goal category, priority, associated account etc.
  category?: string;
  priority?: 'low' | 'medium' | 'high';
}
