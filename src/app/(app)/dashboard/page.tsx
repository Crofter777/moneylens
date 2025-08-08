
"use client";

import React, { useEffect, useMemo, useState, useRef } from 'react';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { ChartContainer, ChartTooltip, ChartTooltipContent, ChartConfig } from "@/components/ui/chart";
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, PieChart, Pie, Cell, ResponsiveContainer, LineChart, Line, AreaChart, Area } from 'recharts';
import { Button } from '@/components/ui/button';
import { Progress } from '@/components/ui/progress';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { motion } from "framer-motion";
import { AddTransactionDialog } from '@/components/add-transaction-dialog';
import Link from 'next/link';
import { Skeleton } from '@/components/ui/skeleton';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { collection, query, where, orderBy, limit, Timestamp, getDocs, onSnapshot } from 'firebase/firestore'; // Import firestore date functions
import { db } from '@/lib/firebase';
import { useAuth } from '@/context/auth-context';
import type { Transaction, Budget, Goal } from '@/types'; // Import Budget and Goal types
import { format, startOfMonth, endOfMonth, eachMonthOfInterval, parseISO, subMonths } from 'date-fns'; // Use date-fns for client-side date manipulation
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Info, AlertTriangle, TrendingUp, TrendingDown, Target as GoalIcon, PlusCircle, BrainCircuit, Sparkles, Loader2 } from 'lucide-react'; // Added BrainCircuit, Sparkles, Loader2
import { analyzeFinancials, FinancialAnalysisInput, FinancialAnalysisOutput } from '@/ai/flows/analyze-financials-flow'; // Import the Genkit flow
import { CircularProgress } from '@/components/ui/circular-progress'; // Assuming a circular progress component exists
import { expenseCategories } from '@/constants/categories';


const MotionCard = motion(Card);

const initialMonthlyChartConfig = {
  income: { label: "Income", color: "hsl(var(--chart-1))" },
  expenses: { label: "Expenses", color: "hsl(var(--chart-2))" },
} satisfies ChartConfig;

// Colors for Budget Pie Chart
const BUDGET_COLORS = [
    'hsl(var(--chart-1))',
    'hsl(var(--chart-2))',
    'hsl(var(--chart-3))',
    'hsl(var(--chart-4))',
    'hsl(var(--chart-5))',
    'hsl(150, 70%, 50%)',
    'hsl(280, 70%, 60%)',
];

// Normalize category labels for consistent matching
const normalizeCategory = (val?: string) => (val || 'Uncategorized').toString().trim().toLowerCase();


// --- Firestore Fetch Functions ---
// Fetch Recent Transactions (e.g., last 5)
const fetchRecentTransactions = async (userId: string): Promise<Transaction[]> => {
    console.log(`fetchRecentTransactions called: userId=${userId}`);
    const q = query(
        collection(db, 'transactions'),
        where('userId', '==', userId),
        orderBy('date', 'desc'),
        limit(5)
    );
    const querySnapshot = await getDocs(q);
    console.log(`fetchRecentTransactions: Fetched ${querySnapshot.docs.length} documents.`);
    return querySnapshot.docs.map(doc => ({
        id: doc.id,
        ...doc.data(),
        date: doc.data().date instanceof Timestamp ? doc.data().date : Timestamp.fromDate(new Date())
    } as Transaction));
};

// Fetch All Transactions (can be large, consider pagination for performance later)
const fetchAllTransactions = async (userId: string): Promise<Transaction[]> => {
    console.log(`fetchAllTransactions called: userId=${userId}`);
    const q = query(
        collection(db, 'transactions'),
        where('userId', '==', userId),
        orderBy('date', 'asc') // Ascending for balance calculation
    );
    const querySnapshot = await getDocs(q);
    console.log(`fetchAllTransactions: Fetched ${querySnapshot.docs.length} documents.`);
     return querySnapshot.docs.map(doc => {
        const data = doc.data();
        let date = data.date;
         // Robust date handling
         if (date && typeof date.toDate === 'function') { // Check if it's a Firestore Timestamp-like object
             date = Timestamp.fromDate(date.toDate());
         } else if (typeof date === 'string' || date instanceof Date) { // Handle ISO string or JS Date
             date = Timestamp.fromDate(new Date(date));
         } else if (!(date instanceof Timestamp)) { // Fallback for invalid types
             console.warn(`Invalid date format for transaction ${doc.id}:`, data.date);
             date = Timestamp.now(); // Fallback to now
         }
         // Ensure amount is a number
         const amount = typeof data.amount === 'number' ? data.amount : 0;

         return { id: doc.id, ...data, date: date, amount: amount } as Transaction;
    });
};

// Fetch Current Month Budgets with Spent Data
const fetchCurrentMonthBudgetsWithSpent = async (userId: string): Promise<Budget[]> => {
    console.log(`fetchCurrentMonthBudgetsWithSpent called: userId=${userId}`);
    const now = new Date();
    const monthStart = startOfMonth(now);
    const monthEnd = endOfMonth(now);

    // 1. Fetch Budgets
    const budgetQuery = query(collection(db, 'budgets'), where('userId', '==', userId));
    const budgetSnapshot = await getDocs(budgetQuery);
    const budgets = budgetSnapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as Budget));
     console.log(`fetchCurrentMonthBudgetsWithSpent: Fetched ${budgets.length} budgets.`);

     if (budgets.length === 0) return []; // No budgets, no need to fetch transactions

    // 2. Fetch Current Month's Expense Transactions
    const transQuery = query(
        collection(db, 'transactions'),
        where('userId', '==', userId),
        where('date', '>=', Timestamp.fromDate(monthStart)),
        where('date', '<=', Timestamp.fromDate(monthEnd)),
        orderBy('date', 'asc')
        // Filtering for expenses (amount < 0) will happen client-side now
    );
    const transSnapshot = await getDocs(transQuery);
    const currentMonthTransactions = transSnapshot.docs.map(doc => {
        const data = doc.data();
        let date = data.date;
         // Robust date handling
         if (date && typeof date.toDate === 'function') { // Check if it's a Firestore Timestamp-like object
             date = Timestamp.fromDate(date.toDate());
         } else if (typeof date === 'string' || date instanceof Date) { // Handle ISO string or JS Date
             date = Timestamp.fromDate(new Date(date));
         } else if (!(date instanceof Timestamp)) { // Fallback for invalid types
             console.warn(`Invalid date format for transaction ${doc.id}:`, data.date);
             date = Timestamp.now();
         }
         const amount = typeof data.amount === 'number' ? data.amount : 0;
         return { id: doc.id, ...data, date: date, amount: amount } as Transaction;
    });

    console.log(`fetchCurrentMonthBudgetsWithSpent: Fetched ${currentMonthTransactions.length} total transactions for the month.`);

    // 3. Calculate Spent Amount per Category (only expenses)
    const expensesByCategory: { [category: string]: number } = {};
    currentMonthTransactions
        .filter(tx => tx.amount < 0) // Filter for expenses here
        .forEach(tx => {
            const categoryKey = normalizeCategory(typeof tx.category === 'string' ? tx.category : 'Uncategorized');
            expensesByCategory[categoryKey] = (expensesByCategory[categoryKey] || 0) + Math.abs(tx.amount);
        });
     console.log(`fetchCurrentMonthBudgetsWithSpent: Calculated expenses by category:`, expensesByCategory);

    // 4. Combine Budgets with Spent Data
    const budgetsWithSpent = budgets.map(budget => ({
        ...budget,
        spent: expensesByCategory[normalizeCategory(budget.category)] || 0,
    }));
    console.log(`fetchCurrentMonthBudgetsWithSpent: Combined budgets with spent:`, budgetsWithSpent.slice(0, 3)); // Log first few
    return budgetsWithSpent;
};


// Fetch Goals
const fetchGoals = async (userId: string): Promise<Goal[]> => {
  console.log(`fetchGoals called: userId=${userId}`);
  const q = query(collection(db, 'goals'), where('userId', '==', userId), orderBy('createdAt', 'desc'));
  const querySnapshot = await getDocs(q);
   console.log(`fetchGoals: Fetched ${querySnapshot.docs.length} documents.`);
   return querySnapshot.docs.map(doc => {
        const data = doc.data();
        let deadline = data.deadline;
         if (!(deadline instanceof Timestamp) && deadline && deadline.toDate) {
             deadline = Timestamp.fromDate(deadline.toDate());
         } else if (!(deadline instanceof Timestamp)) {
             deadline = undefined;
         }

         let createdAt = data.createdAt;
          if (!(createdAt instanceof Timestamp) && createdAt && createdAt.toDate) {
             createdAt = Timestamp.fromDate(createdAt.toDate());
         } else if (!(createdAt instanceof Timestamp)) {
             createdAt = Timestamp.now(); // Fallback
         }

        return {
            id: doc.id,
            ...data,
            deadline: deadline,
            createdAt: createdAt
        } as Goal;
    });
};


export default function DashboardPage() {
    const { user, loading: authLoading } = useAuth();
    const queryClient = useQueryClient();
    const [financialAnalysis, setFinancialAnalysis] = useState<FinancialAnalysisOutput | null>(null);
    const [analysisLoading, setAnalysisLoading] = useState<boolean>(false);
    const [analysisError, setAnalysisError] = useState<string | null>(null);
    // Ref to track if the analysis has *completed* for the current data generation
    const analysisCompletedRef = useRef<boolean>(false);
    // Persist the last analysis input signature to avoid re-analysis across navigations
    const lastAnalysisSigRef = useRef<string | null>(null);


    // --- React Query Keys ---
    const recentTransactionsQueryKey = useMemo(() => ['recentTransactions', user?.uid], [user?.uid]);
    const allTransactionsQueryKey = useMemo(() => ['allTransactions', user?.uid], [user?.uid]);
    const budgetsQueryKey = useMemo(() => ['budgetsWithSpent', user?.uid], [user?.uid]); // Use new key for budgets with spent
    const goalsQueryKey = useMemo(() => ['goals', user?.uid], [user?.uid]);


    // --- Fetch Data using useQuery ---
    const { data: recentTransactionsData, isLoading: recentTransactionsLoading, error: recentTransactionsError, isSuccess: recentTransactionsSuccess } = useQuery<Transaction[]>({
        queryKey: recentTransactionsQueryKey,
        queryFn: () => fetchRecentTransactions(user!.uid),
        enabled: !authLoading && !!user,
        staleTime: 5 * 60 * 1000,
    });

    const { data: allTransactionsData, isLoading: allTransactionsLoading, error: allTransactionsError, isSuccess: allTransactionsSuccess } = useQuery<Transaction[]>({
        queryKey: allTransactionsQueryKey,
        queryFn: () => fetchAllTransactions(user!.uid),
        enabled: !authLoading && !!user,
        staleTime: 5 * 60 * 1000,
    });

     const { data: budgetsData, isLoading: budgetsLoading, error: budgetsError, isSuccess: budgetsSuccess } = useQuery<Budget[]>({
        queryKey: budgetsQueryKey, // Use the key for budgets WITH spent calculation
        queryFn: () => fetchCurrentMonthBudgetsWithSpent(user!.uid), // Fetch budgets with spent calculation
        enabled: !authLoading && !!user,
        staleTime: 10 * 60 * 1000, // Increased stale time slightly
     });

      const { data: goalsData, isLoading: goalsLoading, error: goalsError, isSuccess: goalsSuccess } = useQuery<Goal[]>({
        queryKey: goalsQueryKey,
        queryFn: () => fetchGoals(user!.uid),
        enabled: !authLoading && !!user,
        staleTime: 15 * 60 * 1000,
      });


     // --- Set up Real-time Listeners ---
     useEffect(() => {
        if (!user) return;
        console.log("DashboardPage: Setting up Firestore listeners for user:", user.uid);
        const listeners: (() => void)[] = [];
        let dataInvalidatedSinceMount = false; // Track if invalidation happened after initial mount

        const handleSnapshot = (queryKey: any[], collectionName: string) => (snapshot: any) => {
            // Only invalidate if there are actual server-side changes
            if (!snapshot.metadata.hasPendingWrites && snapshot.docChanges().length > 0) {
                console.log(`Firestore ${collectionName} snapshot received: ${snapshot.docChanges().length} actual changes. Invalidating query:`, queryKey);
                queryClient.invalidateQueries({ queryKey });
                dataInvalidatedSinceMount = true; // Mark that data changed
                analysisCompletedRef.current = false; // Reset analysis completion flag on data change
            } else if (!snapshot.metadata.hasPendingWrites) {
                 console.log(`Firestore ${collectionName} snapshot received: No actual server changes detected.`);
            } else {
                 console.log(`Firestore ${collectionName} snapshot: Pending writes, skipping invalidation.`);
            }
        };

        // Transaction Listener (for recent and all)
        const transQuery = query(collection(db, 'transactions'), where('userId', '==', user.uid));
        listeners.push(onSnapshot(transQuery, handleSnapshot(recentTransactionsQueryKey, 'recentTransactions'), (error) => console.error("Error listening to recent transaction changes:", error)));
        listeners.push(onSnapshot(transQuery, handleSnapshot(allTransactionsQueryKey, 'allTransactions'), (error) => console.error("Error listening to all transaction changes:", error)));
        // Listener also needs to invalidate budgets for spent calculation
        listeners.push(onSnapshot(transQuery, handleSnapshot(budgetsQueryKey, 'transactionsForBudgets'), (error) => console.error("Error listening to transaction changes for budgets:", error)));


        // Budgets Listener
        const budgetQuery = query(collection(db, 'budgets'), where('userId', '==', user.uid));
         listeners.push(onSnapshot(budgetQuery, handleSnapshot(budgetsQueryKey, 'budgets'), (error) => console.error("Error listening to budget changes:", error)));

        // Goals Listener
        const goalQuery = query(collection(db, 'goals'), where('userId', '==', user.uid));
         listeners.push(onSnapshot(goalQuery, handleSnapshot(goalsQueryKey, 'goals'), (error) => console.error("Error listening to goal changes:", error)));

        // Cleanup listeners
        return () => {
            console.log("DashboardPage: Cleaning up Firestore listeners.");
            listeners.forEach(unsubscribe => unsubscribe());
             if (dataInvalidatedSinceMount) {
                 console.log("DashboardPage: Data was invalidated by listeners, analysis completion ref reset.");
             }
        }
     // Ensure dependencies are correct, adding queryClient and query keys
     }, [user, queryClient, recentTransactionsQueryKey, allTransactionsQueryKey, budgetsQueryKey, goalsQueryKey]);


    // --- Process Data ---
    const recentTransactions = recentTransactionsData ?? [];
    const allTransactions = allTransactionsData ?? [];
    const budgets = budgetsData ?? []; // This now contains budgets with 'spent'
    const goals = goalsData ?? [];


    // --- Calculations ---
    const {
        totalBalance,
        currentMonthIncome,
        currentMonthExpenses,
        monthlyChartData,
        budgetChartData,
        budgetChartConfig,
        monthlyChartConfig,
        balanceTrendData,
        balanceChartConfig,
        spendVsBudgetData,
        spendVsBudgetChartConfig,
    } = useMemo(() => {
        console.log("useMemo calculations START");

        // Wait for essential data: all transactions and budgets (which include spent)
        if (allTransactionsLoading || budgetsLoading || !allTransactionsData || !budgetsData) {
             console.log("useMemo: Returning default empty data because essential data is loading or undefined.");
             return {
                totalBalance: 0, currentMonthIncome: 0, currentMonthExpenses: 0,
                monthlyChartData: [], budgetChartData: [],
                budgetChartConfig: {}, monthlyChartConfig: initialMonthlyChartConfig,
                balanceTrendData: [], balanceChartConfig: {},
                spendVsBudgetData: [], spendVsBudgetChartConfig: {},
            };
        }

        let currentBalance = 0;
        let monthIncome = 0;
        let monthExpenses = 0;
        const now = new Date();
        const currentMonthStart = startOfMonth(now);
        const currentMonthEnd = endOfMonth(now);

        // Calculate current balance (from *all* transactions)
        allTransactionsData.forEach(tx => {
            if (typeof tx.amount === 'number') currentBalance += tx.amount;
        });

        // Calculate current month's income/expense from *all* transactions
        allTransactionsData.forEach(tx => {
            const txDate = tx.date instanceof Timestamp ? tx.date.toDate() : new Date();
            if (txDate >= currentMonthStart && txDate <= currentMonthEnd && typeof tx.amount === 'number') {
                if (tx.amount > 0) monthIncome += tx.amount;
                else monthExpenses += Math.abs(tx.amount);
            }
        });

        // Prepare monthly income/expense data for Bar chart (Last 6 months)
        const monthlyData: { [key: string]: { month: string; income: number; expenses: number } } = {};
        const sixMonthsAgo = subMonths(now, 5); // Go back 5 months to include current month (total 6)
        const startOfSixMonthsAgo = startOfMonth(sixMonthsAgo);

        const monthsInterval = eachMonthOfInterval({ start: startOfSixMonthsAgo, end: now });

        monthsInterval.forEach(monthStart => {
            const monthKey = format(monthStart, 'yyyy-MM');
            const monthLabel = format(monthStart, 'MMM');
            monthlyData[monthKey] = { month: monthLabel, income: 0, expenses: 0 };
        });

        allTransactionsData.forEach(tx => {
            const txDate = tx.date instanceof Timestamp ? tx.date.toDate() : new Date();
             if (txDate >= startOfSixMonthsAgo && txDate <= now && typeof tx.amount === 'number') { // Filter transactions within the last 6 months
                const monthKey = format(txDate, 'yyyy-MM');
                if (monthlyData[monthKey]) {
                    if (tx.amount > 0) monthlyData[monthKey].income += tx.amount;
                    else monthlyData[monthKey].expenses += Math.abs(tx.amount);
                }
             }
        });
        const finalMonthlyChartData = Object.values(monthlyData);

        // Balance Trend (last 12 months cumulative balance)
        const twelveMonthsAgo = subMonths(now, 11);
        const months12Interval = eachMonthOfInterval({ start: startOfMonth(twelveMonthsAgo), end: now });
        // Ensure transactions are in ascending order (fetchAllTransactions does asc by date)
        const txsAsc = [...allTransactionsData].sort((a, b) => a.date.toMillis() - b.date.toMillis());
        let running = 0;
        let idx = 0;
        const balanceTrend: { month: string; balance: number }[] = [];
        months12Interval.forEach((mStart) => {
            const mEnd = endOfMonth(mStart);
            while (idx < txsAsc.length) {
                const d = txsAsc[idx].date instanceof Timestamp ? txsAsc[idx].date.toDate() : new Date();
                if (d <= mEnd) {
                    const amt = typeof txsAsc[idx].amount === 'number' ? txsAsc[idx].amount : 0;
                    running += amt;
                    idx++;
                } else {
                    break;
                }
            }
            balanceTrend.push({ month: format(mStart, 'MMM'), balance: running });
        });
        const balanceCfg: ChartConfig = {
            balance: { label: 'Balance', color: 'hsl(var(--chart-1))' },
        };

        // Prepare budget data for Pie chart using the pre-calculated budgetsData (with spent)
         const dynamicBudgetChartConfig: ChartConfig = {};
         const finalBudgetChartData = budgetsData.map((budget, index) => {
             const spent = budget.spent ?? 0; // Use spent amount from fetched data
             const color = BUDGET_COLORS[index % BUDGET_COLORS.length];
             if (spent > 0 && typeof budget.category === 'string') {
                 dynamicBudgetChartConfig[budget.category] = {
                     label: budget.category,
                     color: color,
                 };
             }
             return {
                 category: budget.category,
                 spent: spent,
                 limit: budget.limit,
                 fill: color,
             };
         }).filter(b => b.spent > 0); // Only show budgets with spending

        // Spend vs Budget (current month daily cumulative spend vs total monthly budget)
        const monthStart = startOfMonth(now);
        const daysInMonth = endOfMonth(now).getDate();
        const daily: number[] = Array.from({ length: daysInMonth }, () => 0);
        txsAsc.forEach((tx) => {
            const d = tx.date instanceof Timestamp ? tx.date.toDate() : new Date();
            if (d >= monthStart && d <= now) {
                const amt = typeof tx.amount === 'number' ? tx.amount : 0;
                if (amt < 0) {
                    const day = d.getDate();
                    daily[day - 1] += Math.abs(amt);
                }
            }
        });
        const dailyCumulative: number[] = [];
        let acc = 0;
        for (let i = 0; i < daily.length; i++) {
            acc += daily[i];
            dailyCumulative.push(acc);
        }
        // Compute total monthly budget (sum of monthly budgets' limit)
        const totalMonthlyBudget = budgetsData.reduce((sum, b) => sum + (typeof b.limit === 'number' ? b.limit : 0), 0);
        const spendVsBudget = dailyCumulative.map((v, i) => ({ day: String(i + 1), spent: v, budget: totalMonthlyBudget }));
        const spendBudgetCfg: ChartConfig = {
            spent: { label: 'Spent', color: 'hsl(var(--chart-2))' },
            budget: { label: 'Budget', color: 'hsl(var(--chart-3))' },
        };

        console.log("useMemo calculations END");
        return {
            totalBalance: currentBalance, currentMonthIncome: monthIncome, currentMonthExpenses: monthExpenses,
            monthlyChartData: finalMonthlyChartData, budgetChartData: finalBudgetChartData,
            budgetChartConfig: dynamicBudgetChartConfig, monthlyChartConfig: initialMonthlyChartConfig,
            balanceTrendData: balanceTrend, balanceChartConfig: balanceCfg,
            spendVsBudgetData: spendVsBudget, spendVsBudgetChartConfig: spendBudgetCfg,
        };
    }, [allTransactionsData, budgetsData, allTransactionsLoading, budgetsLoading]); // Depend on data and loading states

    // --- Financial Analysis ---
     useEffect(() => {
         // Check if all necessary data queries have successfully completed
         const allDataLoaded = allTransactionsSuccess && budgetsSuccess && goalsSuccess;

         // Determine if analysis can run: user logged in, not auth loading, all data loaded, not currently analyzing, AND analysis hasn't completed yet for this data set
         const canAnalyze = !authLoading && !!user && allDataLoaded && !analysisLoading && !analysisCompletedRef.current;

         // Check if there's meaningful data (basic check, refine if needed)
         const hasMeaningfulData = (allTransactionsData && allTransactionsData.length > 0) ||
                                   (budgetsData && budgetsData.length > 0) ||
                                   (goalsData && goalsData.length > 0) ||
                                   currentMonthIncome > 0 || currentMonthExpenses > 0;

         // Build a stable signature of the input data to prevent unnecessary re-analysis across navigations
         let signature: string | null = null;
         const sigKey = user ? `aiAnalysisSig:${user.uid}` : null;
         const resKey = user ? `aiAnalysisResult:${user.uid}` : null;
         if (allDataLoaded && user) {
             try {
                 const txCount = allTransactionsData?.length ?? 0;
                 const txLatest = (allTransactionsData ?? []).reduce((max, tx) => Math.max(max, tx.date?.toMillis?.() ?? 0), 0);
                 const budgetsNorm = (budgetsData ?? [])
                   .map(b => ({ c: b.category ?? 'Uncategorized', l: b.limit ?? 0, s: b.spent ?? 0, p: b.period ?? 'monthly' }))
                   .sort((a, b) => a.c.localeCompare(b.c));
                 const goalsNorm = (goalsData ?? [])
                   .map(g => ({ t: g.title ?? '', ta: g.targetAmount ?? 0, ca: g.currentAmount ?? 0, d: g.deadline?.toMillis?.() ?? 0 }))
                   .sort((a, b) => a.t.localeCompare(b.t));
                 const sigObj = {
                     txCount,
                     txLatest,
                     monthlyIncome: currentMonthIncome,
                     monthlyExpenses: currentMonthExpenses,
                     totalBalance,
                     budgets: budgetsNorm,
                     goals: goalsNorm,
                 };
                 signature = JSON.stringify(sigObj);
             } catch (e) {
                 // Fallback: if signature building fails, allow analysis to proceed
                 signature = null;
             }
         }

         console.log("Analysis Check:", {
             canAnalyze,
             allDataLoaded,
             hasMeaningfulData,
             analysisLoading,
             analysisCompleted: analysisCompletedRef.current, // Use the completion ref
             authLoading,
             userId: user?.uid,
             allTransactionsSuccess,
             budgetsSuccess,
             goalsSuccess
         });

         // If signature matches cached one, skip analysis and hydrate from cache
         if (canAnalyze && hasMeaningfulData && signature && sigKey && resKey) {
             try {
                 const storedSig = typeof window !== 'undefined' ? window.localStorage.getItem(sigKey) : null;
                 if ((lastAnalysisSigRef.current && lastAnalysisSigRef.current === signature) || storedSig === signature) {
                     console.log("Skipping analysis: data signature unchanged. Hydrating cached result if available.");
                     analysisCompletedRef.current = true;
                     setAnalysisLoading(false);
                     if (typeof window !== 'undefined') {
                         const cached = window.localStorage.getItem(resKey);
                         if (cached) {
                             try { setFinancialAnalysis(JSON.parse(cached)); } catch {}
                         }
                     }
                     return;
                 }
             } catch (e) {
                 // Proceed to analysis if any error occurs accessing localStorage
             }
         }

         // Trigger analysis only if conditions are met (and not skipped by signature cache)
         if (canAnalyze && hasMeaningfulData) {
             console.log("Triggering financial analysis...");
             setAnalysisLoading(true);
             setAnalysisError(null);
             // Don't set analysisCompletedRef here, set it in finally block

             // Prepare input for the Genkit flow
             // Take only the last ~20 expenses for recent transactions
             const recentExpenses = (allTransactionsData ?? [])
                .filter(tx => tx.amount < 0) // Ensure only expenses
                .sort((a, b) => b.date.toMillis() - a.date.toMillis()) // Sort descending by date
                .slice(0, 20) // Limit to last 20
                .map(tx => ({
                    amount: tx.amount,
                    category: tx.category || 'Uncategorized',
                    // Convert Timestamp to ISO string safely
                    date: tx.date instanceof Timestamp ? tx.date.toDate().toISOString() : new Date().toISOString(),
                }));

             const analysisInput: FinancialAnalysisInput = {
                 recentTransactions: recentExpenses,
                 monthlySummary: {
                     income: currentMonthIncome,
                     expenses: currentMonthExpenses,
                 },
                 // Ensure budgets/goals are arrays even if empty, handle potential undefined/nulls
                 budgets: (budgetsData ?? []).map(b => {
                     const spent = b.spent ?? 0;
                     const limit = b.limit ?? 0;
                     const isOverBudget = limit > 0 && spent > limit; // Calculate isOverBudget
                     return {
                         category: b.category || 'Uncategorized', // Provide default
                         limit: limit,
                         spent: spent,
                         period: b.period || 'monthly',
                         isOverBudget: isOverBudget, // Include the flag
                     };
                 }),
                 goals: (goalsData ?? []).map(g => ({
                     title: g.title || 'Untitled Goal', // Provide default
                     targetAmount: g.targetAmount ?? 0, // Provide default
                     currentAmount: g.currentAmount ?? 0, // Provide default
                     deadline: g.deadline instanceof Timestamp ? g.deadline.toDate().toISOString() : undefined,
                 })),
                 totalBalance: totalBalance, // totalBalance is calculated in useMemo, should be a number
             };

             console.log("Analysis Input:", JSON.stringify(analysisInput, null, 2));

             analyzeFinancials(analysisInput)
                 .then(result => {
                     console.log("Financial analysis successful:", result);
                     setFinancialAnalysis(result);
                     setAnalysisError(null); // Clear any previous error on success
                     // Persist signature and result for future navigations
                     if (signature && sigKey && resKey) {
                         try {
                             lastAnalysisSigRef.current = signature;
                             if (typeof window !== 'undefined') {
                                 window.localStorage.setItem(sigKey, signature);
                                 window.localStorage.setItem(resKey, JSON.stringify(result));
                             }
                         } catch {}
                     }
                 })
                 .catch(err => {
                     console.error("Financial analysis failed:", err);
                     setAnalysisError(err.message || "Failed to generate financial analysis.");
                     setFinancialAnalysis(null); // Clear previous analysis on error
                 })
                 .finally(() => {
                     setAnalysisLoading(false);
                     analysisCompletedRef.current = true; // Mark analysis as completed for this data generation
                     console.log("Financial analysis finished.");
                 });
         } else if (analysisLoading) {
              console.log("Analysis is currently in progress.");
         } else if (analysisCompletedRef.current) {
             console.log("Analysis already completed for this data set, skipping trigger.");
         } else if (!allDataLoaded) {
             console.log("Waiting for all data to load before analyzing.");
         } else if (!hasMeaningfulData) {
             console.log("No meaningful data available for analysis.");
             // Set a default state indicating insufficient data
             setFinancialAnalysis({
                 financialScore: 0,
                 scoreReasoning: "Not enough data to provide insights.",
                 personalizedTips: ["Add transactions, budgets, or goals."],
             });
             setAnalysisError(null);
             setAnalysisLoading(false); // Ensure loading is false
             analysisCompletedRef.current = true; // Mark as "completed" (evaluated, no data)
         }
     // Dependencies should include all data states, loading states, calculated values, user, and authLoading
     }, [
        authLoading, user,
        allTransactionsSuccess, budgetsSuccess, goalsSuccess, // Data success flags trigger re-evaluation
        allTransactionsLoading, budgetsLoading, goalsLoading, // Loading flags prevent premature trigger
        allTransactionsData, budgetsData, goalsData, // Actual data arrays
        currentMonthIncome, currentMonthExpenses, totalBalance, // Calculated values used in input
        analysisLoading // Prevent re-triggering while already loading
        // analysisCompletedRef is intentionally omitted, its change shouldn't trigger the effect itself
     ]);


    // --- Combined Loading and Error States ---
    // Page loading considers initial auth check and fetching essential data for basic layout
    const pageLoading = authLoading || recentTransactionsLoading || allTransactionsLoading || budgetsLoading || goalsLoading;
    // Use combined errors for display
    const fetchError = recentTransactionsError || allTransactionsError || budgetsError || goalsError;


    // --- Render Logic ---

    if (pageLoading && !recentTransactionsData) { // Show full skeleton only on very initial load
        return (
             <div className="space-y-6 p-4 md:p-6">
                <Skeleton className="h-8 w-48" /> {/* Greeting */}
                 <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                     <Skeleton className="h-32 lg:col-span-1 glass-card" />
                     <Skeleton className="h-32 lg:col-span-1 glass-card" />
                     <Skeleton className="h-32 lg:col-span-1 glass-card" />
                 </div>
                  {/* Analysis Card Skeleton */}
                  <Skeleton className="h-56 glass-card" />
                 <div className="grid grid-cols-1 lg:grid-cols-5 gap-6">
                     <Skeleton className="h-[356px] lg:col-span-3 glass-card" />
                     <Skeleton className="h-[356px] lg:col-span-2 glass-card" />
                 </div>
                 <Skeleton className="h-72 lg:col-span-3 glass-card" />
                 <Skeleton className="h-64 lg:col-span-3 glass-card" />
            </div>
        );
    }

     if (fetchError && !pageLoading) { // Show error only after initial page load attempt
        return (
             <div className="p-4 md:p-6">
                <Alert variant="destructive">
                    <AlertTriangle className="h-4 w-4" />
                    <AlertTitle>Error Loading Dashboard Data</AlertTitle>
                    <AlertDescription>
                         There was a problem fetching some of your financial data: {fetchError.message}. Some sections might be incomplete. Please try refreshing.
                    </AlertDescription>
                </Alert>
                {/* Optionally render parts of the dashboard that don't rely on the failed data */}
            </div>
        );
    }

    // Helper function to format currency
     const formatCurrency = (value: number) => {
         return `$${value.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
     };

    return (
        <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5 }}
            className="space-y-6" // Consistent vertical spacing
        >
             {/* Header */}
            <div className="flex flex-wrap justify-between items-center gap-4 mb-2">
                 <h1 className="text-2xl md:text-3xl font-bold text-foreground">
                      {pageLoading ? <Skeleton className="h-8 w-40 inline-block" /> : `Hi ${user?.displayName?.split(' ')[0] ?? 'User'} 👋`}
                 </h1>
                <AddTransactionDialog />
            </div>

            {/* Overview Cards */}
             <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 md:gap-6">
                 <MotionCard className="glass-card" whileHover={{ y: -5 }} transition={{ type: "spring", stiffness: 300 }}>
                     <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                        <CardTitle className="text-sm font-medium text-muted-foreground">Total Balance</CardTitle>
                     </CardHeader>
                    <CardContent>
                         {allTransactionsLoading ? <Skeleton className="h-8 w-3/5 mt-1" /> : <div className="text-3xl font-bold">{formatCurrency(totalBalance)}</div> }
                         <p className="text-xs text-muted-foreground mt-1">Your current net worth</p>
                    </CardContent>
                </MotionCard>
                 <MotionCard className="glass-card" whileHover={{ y: -5 }} transition={{ type: "spring", stiffness: 300 }}>
                     <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                        <CardTitle className="text-sm font-medium text-muted-foreground">Income (This Month)</CardTitle>
                         <TrendingUp className="h-4 w-4 text-green-500" />
                     </CardHeader>
                    <CardContent>
                         {allTransactionsLoading ? <Skeleton className="h-8 w-3/5 mt-1" /> : <div className="text-3xl font-bold text-[hsl(var(--chart-1))]">{formatCurrency(currentMonthIncome)}</div> }
                         <p className="text-xs text-muted-foreground mt-1">Earned so far</p>
                    </CardContent>
                </MotionCard>
                <MotionCard className="glass-card" whileHover={{ y: -5 }} transition={{ type: "spring", stiffness: 300 }}>
                    <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                        <CardTitle className="text-sm font-medium text-muted-foreground">Expenses (This Month)</CardTitle>
                         <TrendingDown className="h-4 w-4 text-destructive" />
                    </CardHeader>
                    <CardContent>
                        {allTransactionsLoading ? <Skeleton className="h-8 w-3/5 mt-1" /> : <div className="text-3xl font-bold text-destructive">{formatCurrency(currentMonthExpenses)}</div> }
                         <p className="text-xs text-muted-foreground mt-1">Spent so far</p>
                    </CardContent>
                </MotionCard>
            </div>

             {/* AI Financial Analysis Card */}
             <MotionCard className="glass-card" whileHover={{ scale: 1.01 }} transition={{ type: "spring", stiffness: 300 }}>
                 <CardHeader>
                     <div className="flex items-center gap-2">
                         <BrainCircuit className="h-6 w-6 text-primary" />
                         <CardTitle>AI Financial Insights</CardTitle>
                     </div>
                     <CardDescription>Your personalized credit score and tips.</CardDescription>
                 </CardHeader>
                 <CardContent className="flex flex-col md:flex-row items-start gap-6 min-h-[150px]"> {/* Added min-height */}
                      {/* Loading State */}
                      {analysisLoading && (
                         <div className="flex items-center justify-center w-full p-8 gap-4">
                             <Loader2 className="h-8 w-8 animate-spin text-primary" />
                             <span className="text-muted-foreground">Analyzing your finances...</span>
                         </div>
                     )}
                      {/* Error State */}
                      {analysisError && !analysisLoading && (
                         <Alert variant="destructive" className="w-full">
                             <AlertTriangle className="h-4 w-4" />
                             <AlertTitle>Analysis Error</AlertTitle>
                             <AlertDescription>
                                 {analysisError}
                             </AlertDescription>
                         </Alert>
                     )}
                      {/* Success/Result State */}
                      {financialAnalysis && !analysisLoading && !analysisError && (
                         <>
                             {/* Score */}
                             <div className="flex flex-col items-center justify-center space-y-2 w-full md:w-1/3 text-center pt-2 md:pt-0"> {/* Added padding top */}
                                  <p className="text-sm font-medium text-muted-foreground">Credit Score</p>
                                   <CircularProgress value={financialAnalysis.financialScore * 10} size={100} strokeWidth={8}>
                                        <span className="text-3xl font-bold text-primary">{financialAnalysis.financialScore}/10</span>
                                   </CircularProgress>
                                  <p className="text-xs text-muted-foreground px-4">{financialAnalysis.scoreReasoning}</p>
                             </div>
                              {/* Tips */}
                              <div className="w-full md:w-2/3 space-y-3">
                                  <h4 className="font-semibold flex items-center gap-2"><Sparkles className="h-4 w-4 text-yellow-500" /> Personalized Tips</h4>
                                  <ul className="list-disc list-inside space-y-2 text-sm text-muted-foreground">
                                      {financialAnalysis.personalizedTips.map((tip, index) => (
                                         <li key={index} className="text-foreground">{tip}</li>
                                      ))}
                                  </ul>
                                   {/* Only show disclaimer if tips were generated successfully and score > 0 */}
                                   {financialAnalysis.financialScore > 0 && financialAnalysis.personalizedTips.length > 0 && !financialAnalysis.scoreReasoning.toLowerCase().includes("error") && !financialAnalysis.scoreReasoning.toLowerCase().includes("not enough data") && (
                                    <p className="text-xs text-muted-foreground/70 italic pt-2">
                                        *AI insights are based on your provided data and are for informational purposes only.
                                    </p>
                                   )}
                             </div>
                         </>
                     )}
                      {/* Placeholder when not loading, no error, and no analysis yet (e.g., initial state or insufficient data identified before API call) */}
                      {!financialAnalysis && !analysisLoading && !analysisError && (
                           <div className="flex items-center justify-center w-full p-8">
                               <span className="text-muted-foreground text-center">Add more financial data (transactions, budgets, goals) to generate insights.</span>
                           </div>
                       )}
                 </CardContent>
             </MotionCard>

            {/* Charts Row */}
            <div className="grid grid-cols-1 lg:grid-cols-5 gap-4 md:gap-6">
                 <MotionCard className="glass-card lg:col-span-3" whileHover={{ scale: 1.01 }} transition={{ type: "spring", stiffness: 300 }}>
                     <CardHeader>
                         <CardTitle>Income vs Expenses</CardTitle>
                         <CardDescription>Last 6 months overview</CardDescription>
                     </CardHeader>
                     <CardContent className="h-[300px] p-0 pl-2">
                          {(allTransactionsLoading || pageLoading) ? <Skeleton className="h-full w-full" /> : (
                             monthlyChartData.length > 0 ? (
                                 <ChartContainer config={monthlyChartConfig} className="w-full h-full">
                                     <ResponsiveContainer width="100%" height="100%">
                                         <BarChart data={monthlyChartData} margin={{ top: 5, right: 20, left: 0, bottom: 5 }}>
                                             <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="hsl(var(--border)/0.5)" />
                                             <XAxis dataKey="month" stroke="hsl(var(--foreground)/0.7)" fontSize={12} tickLine={false} axisLine={false} />
                                             <YAxis stroke="hsl(var(--foreground)/0.7)" fontSize={12} tickLine={false} axisLine={false} tickFormatter={(value: number) => `$${value / 1000}k`} />
                                             <ChartTooltip
                                                 content={<ChartTooltipContent indicator="dot" />}
                                                 cursor={{ fill: 'hsl(var(--accent)/0.1)' }}
                                             />
                                             <Bar dataKey="income" fill="var(--color-income)" radius={[4, 4, 0, 0]} stackId="a" />
                                             <Bar dataKey="expenses" fill="var(--color-expenses)" radius={[4, 4, 0, 0]} stackId="a" />
                                         </BarChart>
                                     </ResponsiveContainer>
                                 </ChartContainer>
                              ) : ( <div className="flex items-center justify-center h-full text-muted-foreground p-4 text-center">Not enough transaction data for the last 6 months.</div> )
                          )}
                     </CardContent>
                </MotionCard>

                 <MotionCard className="glass-card lg:col-span-2" whileHover={{ scale: 1.01 }} transition={{ type: "spring", stiffness: 300 }}>
                     <CardHeader>
                         <CardTitle>Spending Breakdown</CardTitle>
                         <CardDescription>This month's expenses by budget category</CardDescription>
                     </CardHeader>
                      <CardContent className="h-[300px] flex items-center justify-center p-0">
                           {(budgetsLoading || pageLoading) ? <Skeleton className="h-full w-full" /> : (
                             budgetChartData.length > 0 ? (
                                 <ChartContainer config={budgetChartConfig} className="w-full h-full">
                                     <ResponsiveContainer width="100%" height="100%">
                                         <PieChart>
                                             <ChartTooltip content={<ChartTooltipContent nameKey="category" hideLabel />} cursor={{ fill: 'hsl(var(--accent)/0.1)' }} />
                                             <Pie data={budgetChartData} dataKey="spent" nameKey="category" cx="50%" cy="50%" innerRadius={60} outerRadius={90} strokeWidth={2} stroke="hsl(var(--background))" paddingAngle={3} labelLine={false}>
                                                 {budgetChartData.map((entry, index) => ( <Cell key={`cell-${index}`} fill={entry.fill} /> ))}
                                             </Pie>
                                         </PieChart>
                                     </ResponsiveContainer>
                                 </ChartContainer>
                              ) : ( <div className="flex flex-col items-center justify-center h-full text-muted-foreground p-4 text-center"> <GoalIcon className="w-8 h-8 mb-2 text-primary/50" /> No spending data matching your budgets this month. <Link href="/budgets" passHref legacyBehavior><Button variant="link" size="sm" className="mt-2 text-primary">Set Budgets</Button></Link> </div> )
                            )}
                    </CardContent>
                </MotionCard>
            </div>

            {/* Additional Charts Row */}
            <div className="grid grid-cols-1 lg:grid-cols-5 gap-4 md:gap-6">
                {/* Balance Trend */}
                <MotionCard className="glass-card lg:col-span-3" whileHover={{ scale: 1.01 }} transition={{ type: "spring", stiffness: 300 }}>
                    <CardHeader>
                        <CardTitle>Balance Trend</CardTitle>
                        <CardDescription>Cumulative balance over the last 12 months</CardDescription>
                    </CardHeader>
                    <CardContent className="h-[300px] p-0 pl-2">
                        {(allTransactionsLoading || pageLoading) ? <Skeleton className="h-full w-full" /> : (
                            balanceTrendData.length > 0 ? (
                                <ChartContainer config={balanceChartConfig} className="w-full h-full">
                                    <ResponsiveContainer width="100%" height="100%">
                                        <LineChart data={balanceTrendData} margin={{ top: 5, right: 20, left: 0, bottom: 5 }}>
                                            <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="hsl(var(--border)/0.5)" />
                                            <XAxis dataKey="month" stroke="hsl(var(--foreground)/0.7)" fontSize={12} tickLine={false} axisLine={false} />
                                            <YAxis stroke="hsl(var(--foreground)/0.7)" fontSize={12} tickLine={false} axisLine={false} tickFormatter={(value: number) => `$${(value/1000).toFixed(0)}k`} />
                                            <ChartTooltip content={<ChartTooltipContent />} cursor={{ stroke: 'hsl(var(--accent))', strokeDasharray: '3 3' }} />
                                            <Line type="monotone" dataKey="balance" stroke="var(--color-balance)" strokeWidth={2} dot={false} />
                                        </LineChart>
                                    </ResponsiveContainer>
                                </ChartContainer>
                            ) : ( <div className="flex items-center justify-center h-full text-muted-foreground p-4 text-center">Not enough data to show balance trend.</div> )
                        )}
                    </CardContent>
                </MotionCard>

                {/* Spend vs Budget */}
                <MotionCard className="glass-card lg:col-span-2" whileHover={{ scale: 1.01 }} transition={{ type: "spring", stiffness: 300 }}>
                    <CardHeader>
                        <CardTitle>Spend vs Budget</CardTitle>
                        <CardDescription>Daily cumulative spend vs monthly budget</CardDescription>
                    </CardHeader>
                    <CardContent className="h-[300px] p-0 pl-2">
                        {(budgetsLoading || allTransactionsLoading || pageLoading) ? <Skeleton className="h-full w-full" /> : (
                            spendVsBudgetData.length > 0 ? (
                                <ChartContainer config={spendVsBudgetChartConfig} className="w-full h-full">
                                    <ResponsiveContainer width="100%" height="100%">
                                        <AreaChart data={spendVsBudgetData} margin={{ top: 5, right: 20, left: 0, bottom: 5 }}>
                                            <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="hsl(var(--border)/0.5)" />
                                            <XAxis dataKey="day" stroke="hsl(var(--foreground)/0.7)" fontSize={12} tickLine={false} axisLine={false} />
                                            <YAxis stroke="hsl(var(--foreground)/0.7)" fontSize={12} tickLine={false} axisLine={false} tickFormatter={(value: number) => `$${(value/1000).toFixed(0)}k`} />
                                            <ChartTooltip content={<ChartTooltipContent />} cursor={{ fill: 'hsl(var(--accent)/0.1)' }} />
                                            <Area type="monotone" dataKey="spent" stroke="var(--color-spent)" fill="var(--color-spent)" fillOpacity={0.2} strokeWidth={2} />
                                            <Line type="monotone" dataKey="budget" stroke="var(--color-budget)" strokeWidth={2} dot={false} />
                                        </AreaChart>
                                    </ResponsiveContainer>
                                </ChartContainer>
                            ) : ( <div className="flex items-center justify-center h-full text-muted-foreground p-4 text-center">No spend/budget data for this month.</div> )
                        )}
                    </CardContent>
                </MotionCard>
            </div>

            {/* Recent Transactions */}
            <MotionCard className="glass-card" whileHover={{ scale: 1.01 }} transition={{ type: "spring", stiffness: 300 }}>
                <CardHeader className="flex flex-row items-center justify-between pb-4">
                    <div> <CardTitle>Recent Activity</CardTitle> <CardDescription>Your latest transactions.</CardDescription> </div>
                    <Link href="/transactions" passHref legacyBehavior><Button variant="ghost" size="sm" className="text-primary hover:text-primary hover:bg-primary/10">View All</Button></Link>
                </CardHeader>
                <CardContent>
                    {recentTransactionsLoading ? (
                        <div className="space-y-2">
                             {[...Array(3)].map((_, i) => <Skeleton key={i} className="h-10 w-full" />)}
                        </div>
                     ) : recentTransactions.length > 0 ? (
                        <div className="overflow-x-auto">
                            <Table>
                                <TableHeader>
                                    <TableRow>
                                        <TableHead className="hidden sm:table-cell">Date</TableHead>
                                        <TableHead>Category</TableHead>
                                        <TableHead>Description</TableHead>
                                        <TableHead className="text-right">Amount</TableHead>
                                    </TableRow>
                                </TableHeader>
                                <TableBody>
                                    {recentTransactions.map((tx) => {
                                        const amount = typeof tx.amount === 'number' ? tx.amount : 0;
                                        const amountDisplay = formatCurrency(Math.abs(amount));
                                        const type = amount >= 0 ? 'income' : 'expense';
                                        const amountColor = type === 'income' ? 'text-[hsl(var(--chart-1))]' : 'text-destructive';
                                        const dateDisplay = tx.date instanceof Timestamp ? format(tx.date.toDate(), 'MMM dd') : 'Invalid Date';

                                        return (
                                        <TableRow key={tx.id}>
                                            <TableCell className="hidden sm:table-cell text-muted-foreground">{dateDisplay}</TableCell>
                                            <TableCell> <span className="font-medium">{typeof tx.category === 'string' ? tx.category : 'Uncategorized'}</span> </TableCell>
                                            <TableCell className="text-muted-foreground truncate max-w-[150px] sm:max-w-xs">{tx.description || '-'}</TableCell>
                                            <TableCell className={`text-right font-semibold ${amountColor}`}> {type === 'expense' ? '-' : '+'}{amountDisplay} </TableCell>
                                        </TableRow>
                                        );
                                    })}
                                </TableBody>
                            </Table>
                        </div>
                    ) : ( <Alert className="border-none shadow-none"> <Info className="h-4 w-4" /> <AlertTitle>No Recent Transactions</AlertTitle> <AlertDescription> Your latest transactions will appear here once added. </AlertDescription> </Alert> )}
                </CardContent>
            </MotionCard>

             {/* Goals Overview */}
             <MotionCard className="glass-card" whileHover={{ scale: 1.01 }} transition={{ type: "spring", stiffness: 300 }}>
                 <CardHeader className="flex flex-row items-center justify-between pb-4">
                     <div> <CardTitle>Financial Goals</CardTitle> <CardDescription>Track progress towards your targets.</CardDescription> </div>
                     <Link href="/goals" passHref legacyBehavior><Button variant="ghost" size="sm" className="text-primary hover:text-primary hover:bg-primary/10">Manage Goals</Button></Link>
                </CardHeader>
                <CardContent className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                     {goalsLoading ? (
                         [...Array(3)].map((_, i) => <Skeleton key={i} className="h-24 w-full rounded-lg" />)
                      ) : goals.length > 0 ? (
                        goals.slice(0, 3).map((goal) => {
                             const currentAmount = typeof goal.currentAmount === 'number' ? goal.currentAmount : 0;
                             const targetAmount = typeof goal.targetAmount === 'number' ? goal.targetAmount : 0;
                             const progress = targetAmount > 0 ? Math.min((currentAmount / targetAmount) * 100, 100) : 0;
                            const currentAmountDisplay = formatCurrency(currentAmount);
                            const targetAmountDisplay = formatCurrency(targetAmount);
                            return (
                                <div key={goal.id} className="p-4 rounded-lg border border-border/50 bg-card/30 space-y-2">
                                     <div className="flex justify-between items-baseline"> <h4 className="font-semibold text-sm">{goal.title}</h4> <span className="text-xs font-medium text-primary">{progress.toFixed(0)}%</span> </div>
                                     <Progress value={progress} className="h-2 bg-primary/10" indicatorClassName="bg-primary" />
                                    <div className="text-xs text-muted-foreground flex justify-between"> <span>{currentAmountDisplay}</span> <span>Target: {targetAmountDisplay}</span> </div>
                                     {goal.deadline instanceof Timestamp && (
                                         <p className="text-xs text-muted-foreground/80">Deadline: {format(goal.deadline.toDate(), 'MMM dd, yyyy')}</p>
                                     )}
                                </div>
                            );
                        })
                    ) : ( <div className="md:col-span-3"> <Alert className="border-none shadow-none"> <GoalIcon className="h-4 w-4" /> <AlertTitle>No Goals Yet</AlertTitle> <AlertDescription> Setting financial goals helps you stay focused. <Link href="/goals" passHref legacyBehavior><Button variant="link" size="sm" className="p-0 h-auto ml-1 text-primary">Create your first goal.</Button></Link> </AlertDescription> </Alert> </div> )}
                     {goals.length > 3 && ( <div className="md:col-span-3 text-center mt-2"> <Link href="/goals" passHref legacyBehavior><Button variant="outline" size="sm">View All {goals.length} Goals</Button></Link> </div> )}
                </CardContent>
            </MotionCard>
        </motion.div>
    );
}
