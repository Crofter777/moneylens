
"use client";

import React, { useEffect } from 'react';
import { motion } from "framer-motion";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from '@/components/ui/button';
import { AddTransactionDialog } from '@/components/add-transaction-dialog';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Skeleton } from '@/components/ui/skeleton';
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { AlertTriangle, Info } from 'lucide-react';
import { useQuery, useQueryClient } from '@tanstack/react-query'; // Import useQuery
import { collection, query, where, orderBy, Timestamp, getDocs, onSnapshot } from 'firebase/firestore'; // Import Firestore functions
import { db } from '@/lib/firebase';
import { useAuth } from '@/context/auth-context';
import type { Transaction } from '@/types';
import { format } from 'date-fns';

const MotionCard = motion(Card);

// Function to fetch transactions (similar to dashboard)
const fetchTransactions = async (userId: string): Promise<Transaction[]> => {
  const baseQuery = query(
    collection(db, 'transactions'),
    where('userId', '==', userId),
    orderBy('date', 'desc') // Order by date descending
  );

  const querySnapshot = await getDocs(baseQuery);
  const transactions = querySnapshot.docs.map(doc => ({
    id: doc.id,
    ...doc.data(),
    date: doc.data().date instanceof Timestamp ? doc.data().date : Timestamp.fromDate(new Date()) // Fallback
  } as Transaction));
  return transactions;
};

export default function TransactionsPage() {
    const { user, loading: authLoading } = useAuth();
    const queryClient = useQueryClient();

    // --- Fetch All Transactions using useQuery ---
    const transactionsQueryKey = ['transactions', user?.uid];
    const {
        data: transactionsData,
        isLoading: transactionsLoading,
        error: transactionsError
    } = useQuery<Transaction[]>({
        queryKey: transactionsQueryKey,
        queryFn: () => fetchTransactions(user!.uid),
        enabled: !authLoading && !!user,
        staleTime: 5 * 60 * 1000, // 5 minutes
    });

     // --- Set up Real-time Listener for Transactions ---
     useEffect(() => {
        if (!user) return;

        const q = query(
            collection(db, 'transactions'),
            where('userId', '==', user.uid),
            orderBy('date', 'desc')
        );
        const unsubscribe = onSnapshot(q, (snapshot) => {
            console.log("Firestore (TransactionsPage) snapshot received:", snapshot.docChanges().length, "changes");
            // Invalidate query to refetch data when changes occur
            queryClient.invalidateQueries({ queryKey: transactionsQueryKey });

             // Optional: Update query cache directly for smoother UI update
             // const updatedTransactions = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as Transaction));
             // queryClient.setQueryData(transactionsQueryKey, updatedTransactions);

        }, (error) => {
            console.error("Error listening to transaction changes:", error);
        });

        // Cleanup listener on component unmount or user change
        return () => unsubscribe();
    }, [user, queryClient, transactionsQueryKey]);


    // Use data from state for rendering
    const transactions = transactionsData ?? [];
    const isLoading = authLoading || transactionsLoading;


    return (
        <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5 }}
        >
            <div className="flex justify-between items-center mb-6">
                 <h1 className="text-2xl font-bold text-primary neon-text">Transaction Tracker</h1>
                 <AddTransactionDialog />
            </div>

             <MotionCard className="glass-card">
                 <CardHeader>
                    <CardTitle>All Transactions</CardTitle>
                 </CardHeader>
                 <CardContent>
                    {isLoading && (
                        <div className="space-y-3">
                            <Skeleton className="h-10 w-full" />
                            <Skeleton className="h-8 w-full" />
                            <Skeleton className="h-8 w-full" />
                            <Skeleton className="h-8 w-full" />
                        </div>
                    )}

                    {!isLoading && transactionsError && (
                        <Alert variant="destructive">
                            <AlertTriangle className="h-4 w-4" />
                            <AlertTitle>Error</AlertTitle>
                            <AlertDescription>
                                Failed to load transactions: {transactionsError.message}
                            </AlertDescription>
                        </Alert>
                    )}

                     {!isLoading && !transactionsError && !transactions?.length && (
                         <Alert>
                            <Info className="h-4 w-4" />
                            <AlertTitle>No Transactions Yet</AlertTitle>
                            <AlertDescription>
                                Click "Add Transaction" to get started.
                            </AlertDescription>
                        </Alert>
                     )}

                    {!isLoading && !transactionsError && transactions && transactions.length > 0 && (
                        <Table>
                            <TableHeader>
                                <TableRow>
                                    <TableHead>Date</TableHead>
                                    <TableHead>Type</TableHead>
                                    <TableHead>Category</TableHead>
                                    <TableHead>Description</TableHead>
                                    <TableHead className="text-right">Amount</TableHead>
                                </TableRow>
                            </TableHeader>
                            <TableBody>
                                {transactions.map((tx) => {
                                    const amountDisplay = typeof tx.amount === 'number' ? `$${Math.abs(tx.amount).toFixed(2)}` : '$ --';
                                    const type = tx.amount >= 0 ? 'income' : 'expense';
                                    const amountColor = type === 'income' ? 'text-green-600 dark:text-green-400' : 'text-red-600 dark:text-red-400';
                                    const typeBgColor = type === 'income' ? 'bg-green-500/20 text-green-700 dark:text-green-300' : 'bg-red-500/20 text-red-700 dark:text-red-300';
                                    const dateDisplay = tx.date instanceof Timestamp ? format(tx.date.toDate(), 'yyyy-MM-dd') : 'Invalid Date';

                                    return (
                                    <TableRow key={tx.id}>
                                        <TableCell>{dateDisplay}</TableCell>
                                        <TableCell>
                                            <span className={`capitalize px-2 py-1 rounded-full text-xs font-medium ${typeBgColor}`}>
                                                {type}
                                            </span>
                                        </TableCell>
                                        <TableCell>{tx.category}</TableCell>
                                        <TableCell className="text-muted-foreground truncate max-w-xs">{tx.description || '-'}</TableCell>
                                        <TableCell className={`text-right font-medium ${amountColor}`}>
                                            {amountDisplay}
                                        </TableCell>
                                    </TableRow>
                                    );
                                })}
                            </TableBody>
                        </Table>
                    )}
                 </CardContent>
             </MotionCard>
        </motion.div>
    );
}
