
"use client";

import React, { useState, useEffect, useMemo } from 'react';
import { motion } from "framer-motion";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from '@/components/ui/button';
import { PlusCircle, Edit, Trash2, Loader2, AlertTriangle, Info } from 'lucide-react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { collection, query, where, orderBy, Timestamp, getDocs, onSnapshot, addDoc, updateDoc, deleteDoc, doc, serverTimestamp } from 'firebase/firestore';
import { db } from '@/lib/firebase';
import { useAuth } from '@/context/auth-context';
import type { Budget, Transaction } from '@/types';
import { Skeleton } from '@/components/ui/skeleton';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { AddBudgetDialog } from '@/components/add-budget-dialog';
import { Progress } from '@/components/ui/progress';
import { format, startOfMonth, endOfMonth } from 'date-fns';
import { useToast } from "@/hooks/use-toast"; // Import useToast

const MotionCard = motion(Card);

// Fetch Budgets
const fetchBudgets = async (userId: string): Promise<Budget[]> => {
    console.log(`fetchBudgets called for userId: ${userId}`);
    const q = query(collection(db, 'budgets'), where('userId', '==', userId), orderBy('category', 'asc'));
    const querySnapshot = await getDocs(q);
    const budgets = querySnapshot.docs.map(doc => ({
        id: doc.id,
        ...doc.data(),
        // Ensure createdAt is a Timestamp, handle potential undefined or null
        createdAt: doc.data().createdAt instanceof Timestamp ? doc.data().createdAt : Timestamp.now()
    } as Budget));
    console.log(`fetchBudgets: Fetched ${budgets.length} budgets.`);
    return budgets;
};

// Fetch Transactions for Calculating Spent Amount (Current Month) - Simplified Query
const fetchCurrentMonthTransactions = async (userId: string): Promise<Transaction[]> => {
    console.log(`fetchCurrentMonthTransactions called for userId: ${userId}`);
    const now = new Date();
    const monthStart = startOfMonth(now);
    const monthEnd = endOfMonth(now);

    // Simplified query: Fetch all transactions within the date range for the user
    // Filtering for expenses (amount < 0) will happen client-side in useMemo
    const q = query(
        collection(db, 'transactions'),
        where('userId', '==', userId),
        where('date', '>=', monthStart),
        where('date', '<=', monthEnd)
        // Removed: where('amount', '<', 0) - Filter client-side
        // Ordering by date might still require an index if combined with range filters,
        // but it's less complex than the previous query. Let's keep it simple for now.
        // orderBy('date', 'asc') // Consider adding if needed and create the index
    );
    try {
        const querySnapshot = await getDocs(q);
        const transactions = querySnapshot.docs.map(doc => {
            const data = doc.data();
            let date = data.date;
            // Robust date handling
            if (date && typeof date.toDate === 'function') { // Check if it's a Firestore Timestamp-like object
                 date = Timestamp.fromDate(date.toDate());
            } else if (typeof date === 'string' || date instanceof Date) { // Handle ISO string or JS Date
                date = Timestamp.fromDate(new Date(date));
            } else if (!(date instanceof Timestamp)) { // Fallback for invalid types
                 console.warn(`Invalid date format for transaction ${doc.id}:`, data.date);
                 date = Timestamp.fromDate(new Date());
            }
            // Ensure amount is a number
            const amount = typeof data.amount === 'number' ? data.amount : 0;

            return { id: doc.id, ...data, date: date, amount: amount } as Transaction;
        });
        console.log(`fetchCurrentMonthTransactions: Fetched ${transactions.length} transactions.`);
        return transactions;
    } catch (error: any) {
        console.error("Error fetching current month transactions:", error);
        if (error.code === 'failed-precondition') {
             console.error("Firestore index required:", error.message);
             // You might want to re-throw a more specific error or handle it
             // Re-throw the original error to be caught by useQuery
             throw new Error(`Firestore index required for transactions query. Please create it in the Firebase console. Details: ${error.message}`);
        }
         throw error; // Re-throw other errors
    }
};

export default function BudgetsPage() {
    const { user, loading: authLoading } = useAuth();
    const queryClient = useQueryClient();
    const [isAddDialogOpen, setIsAddDialogOpen] = useState(false);
    const [editingBudget, setEditingBudget] = useState<Budget | null>(null); // State for editing
    const { toast } = useToast(); // Initialize useToast

    // --- React Query Keys ---
    const budgetsQueryKey = useMemo(() => ['budgets', user?.uid], [user?.uid]);
    const transactionsQueryKey = useMemo(() => ['currentMonthTransactions', user?.uid], [user?.uid]);

    // --- Fetch Data ---
    const { data: budgetsData, isLoading: budgetsLoading, error: budgetsError } = useQuery<Budget[]>({
        queryKey: budgetsQueryKey,
        queryFn: () => {
            if (!user) throw new Error("User not authenticated");
            return fetchBudgets(user.uid);
         },
        enabled: !authLoading && !!user,
        staleTime: 10 * 60 * 1000, // Cache for 10 mins
    });

    const { data: transactionsData, isLoading: transactionsLoading, error: transactionsError } = useQuery<Transaction[]>({
        queryKey: transactionsQueryKey,
        queryFn: () => {
             if (!user) throw new Error("User not authenticated");
             return fetchCurrentMonthTransactions(user.uid);
        },
        enabled: !authLoading && !!user,
        staleTime: 5 * 60 * 1000, // Cache for 5 mins, refetch more often
    });

    // --- Real-time Listeners ---
    useEffect(() => {
        if (!user || !user.uid) return; // Ensure user and user.uid exist
        console.log("BudgetsPage: Setting up Firestore listeners for user:", user.uid);
        const listeners: (() => void)[] = [];

        // Listener for Budgets
        const budgetQuery = query(collection(db, 'budgets'), where('userId', '==', user.uid));
        const budgetUnsubscribe = onSnapshot(budgetQuery, (snapshot) => {
             // Check if the snapshot is from the server and has actual changes
            if (!snapshot.metadata.hasPendingWrites && snapshot.docChanges().length > 0) {
                console.log("Firestore budgets snapshot received (BudgetsPage):", snapshot.docChanges().length, "actual changes. Invalidating query:", budgetsQueryKey);
                queryClient.invalidateQueries({ queryKey: budgetsQueryKey });
            } else if (!snapshot.metadata.hasPendingWrites) {
                 console.log("Firestore budgets snapshot received (BudgetsPage): No actual server changes detected.");
            } else {
                 console.log("Firestore budgets snapshot (BudgetsPage): Pending writes, skipping invalidation.");
            }
        }, (error) => console.error("Error listening to budget changes:", error));
        listeners.push(budgetUnsubscribe);


        // Listener for Transactions (only relevant for current month's calculation)
        // We need to listen to any transaction change for the user to potentially update the spent amount
        const now = new Date();
        const monthStart = startOfMonth(now);
        const monthEnd = endOfMonth(now);
        const transQuery = query(
            collection(db, 'transactions'),
            where('userId', '==', user.uid),
            where('date', '>=', monthStart), // Listen only to relevant month's transactions
            where('date', '<=', monthEnd)
        );
        const transactionUnsubscribe = onSnapshot(transQuery, (snapshot) => {
             if (!snapshot.metadata.hasPendingWrites && snapshot.docChanges().length > 0) {
                console.log("Firestore transactions snapshot received (BudgetsPage):", snapshot.docChanges().length, "actual changes. Invalidating query:", transactionsQueryKey);
                queryClient.invalidateQueries({ queryKey: transactionsQueryKey });
            } else if (!snapshot.metadata.hasPendingWrites) {
                console.log("Firestore transactions snapshot received (BudgetsPage): No actual server changes detected.");
            } else {
                 console.log("Firestore transactions snapshot (BudgetsPage): Pending writes, skipping invalidation.");
            }
        }, (error) => console.error("Error listening to transaction changes:", error));
        listeners.push(transactionUnsubscribe);

        // Cleanup function
        return () => {
            console.log("BudgetsPage: Cleaning up Firestore listeners.");
            listeners.forEach(unsubscribe => unsubscribe());
        };
    // Dependencies: Ensure effect runs when user changes. queryClient/keys are stable refs/derived from user.uid.
    }, [user, queryClient, budgetsQueryKey, transactionsQueryKey]);


    // --- Calculate Spent Amounts ---
    const budgetsWithSpent = useMemo(() => {
        // Wait for both queries to finish successfully
        if (budgetsLoading || transactionsLoading || !budgetsData || !transactionsData) {
            console.log("Calculating budgetsWithSpent: Data not ready yet.", { budgetsLoading, transactionsLoading, hasBudgets: !!budgetsData, hasTransactions: !!transactionsData });
            return []; // Return empty array while loading or if data is missing
        }

        // If there's an error fetching transactions, we can't calculate spent accurately
        if (transactionsError) {
            console.error("Calculating budgetsWithSpent: Cannot calculate spent due to transaction fetch error.");
            // Return budgets without spent amount or indicate error
             return budgetsData.map(budget => ({ ...budget, spent: undefined })); // Indicate spent is unknown
        }


        console.log(`Calculating budgetsWithSpent: ${budgetsData.length} budgets, ${transactionsData.length} transactions.`);

        // Filter transactions to include only expenses and calculate spent amount per category
        const expensesByCategory: { [category: string]: number } = {};
        transactionsData
            .filter(tx => tx.amount < 0) // Filter for expenses here
            .forEach(tx => {
                // Ensure category is a non-empty string
                if (tx.category && typeof tx.category === 'string' && tx.category.trim() !== '') {
                    expensesByCategory[tx.category] = (expensesByCategory[tx.category] || 0) + Math.abs(tx.amount);
                } else {
                    console.warn(`Transaction ${tx.id} has missing or invalid category:`, tx.category);
                    expensesByCategory['Uncategorized'] = (expensesByCategory['Uncategorized'] || 0) + Math.abs(tx.amount);
                }
            });
        console.log("Calculated expenses by category:", expensesByCategory);

        // Map budgets and add the calculated spent amount
        const result = budgetsData.map(budget => ({
            ...budget,
            spent: expensesByCategory[budget.category] || 0, // Default to 0 if no expenses in that category
        }));
        console.log("Final budgetsWithSpent:", result);
        return result;

    // Depend explicitly on the data arrays and loading/error states
    }, [budgetsData, transactionsData, budgetsLoading, transactionsLoading, transactionsError]);


    // --- Loading and Error States ---
    const isLoading = authLoading || budgetsLoading || transactionsLoading;
    // Combine errors, prioritizing transaction error if it exists for calculation dependency
    const fetchError = transactionsError || budgetsError;

     // --- Delete Budget Function ---
     const handleDeleteBudget = async (budgetId: string) => {
        if (!user || !window.confirm("Are you sure you want to delete this budget?")) return;
        try {
            console.log(`Attempting to delete budget: ${budgetId}`);
            await deleteDoc(doc(db, 'budgets', budgetId));
            console.log(`Budget ${budgetId} deleted successfully.`);
            // Query invalidation will happen via the listener.
            toast({ title: "Success", description: "Budget deleted." });
        } catch (error) {
            console.error("Error deleting budget:", error);
            toast({ title: "Error", description: "Failed to delete budget.", variant: "destructive" });
        }
     };

     // --- Handle Edit ---
     const handleEditBudget = (budget: Budget) => {
        setEditingBudget(budget);
        setIsAddDialogOpen(true);
     }

    // --- Handle Dialog Close/Save ---
     const handleDialogChange = (open: boolean) => {
         setIsAddDialogOpen(open);
         if (!open) {
             setEditingBudget(null); // Clear editing state when dialog closes manually
         }
     }
     const handleBudgetSaved = () => {
         setEditingBudget(null); // Clear editing state after successful save
         // Listener handles invalidation
     }

    // Debugging Log
    console.log("BudgetsPage Render State:", {
        isLoading,
        fetchError: fetchError?.message,
        budgetsDataCount: budgetsData?.length ?? 'N/A',
        transactionsDataCount: transactionsData?.length ?? 'N/A',
        budgetsWithSpentCount: budgetsWithSpent.length,
        isAddDialogOpen,
        editingBudgetId: editingBudget?.id,
    });

    return (
        <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5 }}
            className="space-y-6"
        >
             {/* Add/Edit Budget Dialog */}
             <AddBudgetDialog
                isOpen={isAddDialogOpen}
                onOpenChange={handleDialogChange}
                budgetToEdit={editingBudget}
                onBudgetSaved={handleBudgetSaved}
             />

            <div className="flex flex-wrap justify-between items-center gap-4">
                <h1 className="text-2xl md:text-3xl font-bold text-primary neon-text">Budget Management</h1>
                 <Button onClick={() => { setEditingBudget(null); setIsAddDialogOpen(true); }} className="neon-shadow">
                    <PlusCircle className="mr-2 h-4 w-4" /> Add New Budget
                 </Button>
            </div>

             {isLoading && (
                 <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 md:gap-6">
                    {[...Array(3)].map((_, i) => (
                        <Card key={i} className="glass-card p-4 space-y-3">
                             <div className="flex justify-between items-center">
                                <Skeleton className="h-5 w-2/5" />
                                <Skeleton className="h-5 w-1/5" />
                             </div>
                            <Skeleton className="h-3 w-full" /> {/* Progress bar */}
                            <div className="flex justify-between items-center">
                                <Skeleton className="h-4 w-1/4" />
                                <Skeleton className="h-4 w-1/4" />
                            </div>
                             <div className="flex justify-end gap-2 pt-3 mt-auto"> {/* Added mt-auto */}
                                <Skeleton className="h-8 w-8 rounded-full" />
                                <Skeleton className="h-8 w-8 rounded-full" />
                            </div>
                        </Card>
                     ))}
                </div>
             )}

             {!isLoading && fetchError && (
                 <Alert variant="destructive">
                    <AlertTriangle className="h-4 w-4" />
                    <AlertTitle>Error Loading Data</AlertTitle>
                    <AlertDescription>
                         Failed to load necessary data: {fetchError.message}. Please ensure Firestore indexes are created if prompted, or try refreshing.
                    </AlertDescription>
                </Alert>
             )}

             {/* Ensure budgetsWithSpent is used here, and check length AFTER loading/error checks */}
             {!isLoading && !fetchError && budgetsWithSpent.length === 0 && (
                 <Card className="glass-card text-center">
                     <CardHeader>
                        <CardTitle>No Budgets Set</CardTitle>
                        <CardDescription>Create budgets to track your spending categories.</CardDescription>
                     </CardHeader>
                     <CardContent>
                          <Button onClick={() => { setEditingBudget(null); setIsAddDialogOpen(true); }} className="neon-shadow">
                             <PlusCircle className="mr-2 h-4 w-4" /> Create First Budget
                          </Button>
                     </CardContent>
                 </Card>
             )}

             {!isLoading && !fetchError && budgetsWithSpent.length > 0 && (
                 <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 md:gap-6">
                      {budgetsWithSpent.map((budget) => {
                        // Validate data before rendering
                        if (!budget || !budget.id || typeof budget.category !== 'string' || typeof budget.limit !== 'number' || typeof budget.spent === 'undefined') {
                            console.warn("Invalid or incomplete budget data encountered:", budget);
                            return null; // Skip rendering invalid data
                        }

                        const spentAmount = budget.spent ?? 0; // Use 0 if spent is undefined (e.g., due to transaction error)
                        const progress = budget.limit > 0 ? Math.min((spentAmount / budget.limit) * 100, 100) : 0;
                        const remaining = budget.limit - spentAmount;
                        const isOverBudget = remaining < 0;
                        const progressColor = isOverBudget
                             ? 'bg-destructive'
                             : progress > 80 ? 'bg-yellow-500' : 'bg-primary'; // Use theme colors if possible

                        return (
                            <MotionCard
                                key={budget.id}
                                className="glass-card border-border/30 flex flex-col"
                                whileHover={{ y: -3, boxShadow: "var(--neon-glow-sm)" }}
                                transition={{ type: "spring", stiffness: 300 }}
                            >
                                 <CardHeader className="pb-2">
                                     <div className="flex justify-between items-start">
                                        <CardTitle className="text-lg">{budget.category}</CardTitle>
                                        <span className={`text-xs font-semibold px-2 py-1 rounded-full capitalize ${isOverBudget ? 'bg-destructive/20 text-destructive' : 'bg-primary/10 text-primary'}`}>
                                             {budget.period || 'monthly'} {/* Default display if period missing */}
                                         </span>
                                     </div>
                                     <CardDescription>Limit: ${budget.limit.toLocaleString()}</CardDescription>
                                </CardHeader>
                                <CardContent className="flex flex-col flex-grow space-y-3 pt-2">
                                    <Progress value={progress} className="h-2 bg-muted" indicatorClassName={progressColor} />
                                    <div className="text-sm flex justify-between text-muted-foreground">
                                        <span>Spent: <span className="font-medium text-foreground">${spentAmount.toLocaleString(undefined, {minimumFractionDigits: 2, maximumFractionDigits: 2})}</span></span>
                                         <span className={isOverBudget ? 'text-destructive font-medium' : 'text-foreground'}>
                                             {isOverBudget ? 'Over by' : 'Left:'} ${Math.abs(remaining).toLocaleString(undefined, {minimumFractionDigits: 2, maximumFractionDigits: 2})}
                                         </span>
                                    </div>
                                    <div className="mt-auto pt-3 flex justify-end gap-2">
                                         <Button variant="ghost" size="icon" className="h-8 w-8 text-muted-foreground hover:text-primary hover:bg-primary/10" onClick={() => handleEditBudget(budget)}>
                                            <Edit className="h-4 w-4" />
                                            <span className="sr-only">Edit Budget</span>
                                         </Button>
                                         <Button variant="ghost" size="icon" className="h-8 w-8 text-muted-foreground hover:text-destructive hover:bg-destructive/10" onClick={() => handleDeleteBudget(budget.id)}>
                                             <Trash2 className="h-4 w-4" />
                                             <span className="sr-only">Delete Budget</span>
                                         </Button>
                                    </div>
                                </CardContent>
                            </MotionCard>
                        );
                    })}
                 </div>
             )}
        </motion.div>
    );
}

    