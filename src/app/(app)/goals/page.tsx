
"use client";

import React, { useState, useEffect, useMemo } from 'react';
import { motion } from "framer-motion";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from '@/components/ui/button';
import { Progress } from '@/components/ui/progress';
import { format } from 'date-fns';
import { PlusCircle, Edit, Trash2, Loader2, AlertTriangle, Info, Target } from 'lucide-react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { collection, query, where, orderBy, Timestamp, getDocs, onSnapshot, addDoc, updateDoc, deleteDoc, doc, serverTimestamp } from 'firebase/firestore';
import { db } from '@/lib/firebase';
import { useAuth } from '@/context/auth-context';
import type { Goal } from '@/types';
import { Skeleton } from '@/components/ui/skeleton';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { AddGoalDialog } from '@/components/add-goal-dialog'; // To be created


const MotionCard = motion(Card);

// Fetch Goals
const fetchGoals = async (userId: string): Promise<Goal[]> => {
    const q = query(collection(db, 'goals'), where('userId', '==', userId), orderBy('createdAt', 'desc'));
    const querySnapshot = await getDocs(q);
    return querySnapshot.docs.map(doc => {
        const data = doc.data();
         let deadline = data.deadline;
         if (!(deadline instanceof Timestamp) && deadline && deadline.toDate) {
             deadline = Timestamp.fromDate(deadline.toDate());
         } else if (!(deadline instanceof Timestamp)) {
             deadline = undefined; // Make sure it's undefined if not a valid timestamp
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
            createdAt: createdAt,
        } as Goal;
    });
};


export default function GoalsPage() {
    const { user, loading: authLoading } = useAuth();
    const queryClient = useQueryClient();
    const [isAddGoalDialogOpen, setIsAddGoalDialogOpen] = useState(false);
    const [editingGoal, setEditingGoal] = useState<Goal | null>(null);

    // --- React Query Key ---
    const goalsQueryKey = ['goals', user?.uid];

    // --- Fetch Data ---
    const { data: goalsData, isLoading: goalsLoading, error: goalsError } = useQuery<Goal[]>({
        queryKey: goalsQueryKey,
        queryFn: () => fetchGoals(user!.uid),
        enabled: !authLoading && !!user,
        staleTime: 10 * 60 * 1000, // Cache for 10 mins
    });

    // --- Real-time Listener ---
    useEffect(() => {
        if (!user) return;
        const goalQuery = query(collection(db, 'goals'), where('userId', '==', user.uid));
        const unsubscribe = onSnapshot(goalQuery, () => {
            queryClient.invalidateQueries({ queryKey: goalsQueryKey });
        }, (error) => console.error("Error listening to goal changes:", error));

        return () => unsubscribe();
    }, [user, queryClient, goalsQueryKey]);

    // Use memoized goals data
    const goals = useMemo(() => goalsData ?? [], [goalsData]);

    // --- Loading and Error States ---
    const isLoading = authLoading || goalsLoading;
    const fetchError = goalsError;

     // --- Delete Goal Function ---
     const handleDeleteGoal = async (goalId: string) => {
        if (!user || !window.confirm("Are you sure you want to delete this financial goal?")) return;
        try {
            await deleteDoc(doc(db, 'goals', goalId));
            queryClient.invalidateQueries({ queryKey: goalsQueryKey });
            // Optionally show a success toast
        } catch (error) {
            console.error("Error deleting goal:", error);
            // Optionally show an error toast
        }
     };

     // --- Handle Edit ---
     const handleEditGoal = (goal: Goal) => {
        setEditingGoal(goal);
        setIsAddGoalDialogOpen(true);
     }

     // --- Handle Add ---
     const handleAddNewGoal = () => {
        setEditingGoal(null); // Ensure we are adding, not editing
        setIsAddGoalDialogOpen(true);
     }

     // --- Handle Dialog Close/Save ---
     const handleDialogChange = (open: boolean) => {
         setIsAddGoalDialogOpen(open);
         if (!open) {
             setEditingGoal(null); // Clear editing state when dialog closes
         }
     }
      const handleGoalSaved = () => {
         setEditingGoal(null); // Clear editing state after saving
         // Query invalidation is handled by the listener, but could force here if needed
     }


    return (
        <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5 }}
            className="space-y-6"
        >
             {/* Add Goal Dialog */}
             <AddGoalDialog
                 isOpen={isAddGoalDialogOpen}
                 onOpenChange={handleDialogChange}
                 goalToEdit={editingGoal}
                 onGoalSaved={handleGoalSaved}
             />

            <div className="flex flex-wrap justify-between items-center gap-4">
                <h1 className="text-2xl md:text-3xl font-bold text-primary neon-text">Financial Goals</h1>
                 <Button onClick={handleAddNewGoal} className="neon-shadow">
                    <PlusCircle className="mr-2 h-4 w-4" /> Add New Goal
                 </Button>
            </div>

             {isLoading && (
                 <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 md:gap-6">
                    {[...Array(3)].map((_, i) => (
                        <Card key={i} className="glass-card p-4 space-y-3">
                             <Skeleton className="h-5 w-3/5 mb-1" /> {/* Title */}
                            <Skeleton className="h-3 w-full" /> {/* Progress bar */}
                            <div className="flex justify-between items-center">
                                <Skeleton className="h-4 w-1/4" />
                                <Skeleton className="h-4 w-1/4" />
                            </div>
                             <Skeleton className="h-4 w-2/5 mt-1" /> {/* Deadline */}
                             <div className="flex justify-end gap-2 pt-2">
                                <Skeleton className="h-8 w-8" />
                                <Skeleton className="h-8 w-8" />
                            </div>
                        </Card>
                     ))}
                </div>
             )}

             {!isLoading && fetchError && (
                 <Alert variant="destructive">
                    <AlertTriangle className="h-4 w-4" />
                    <AlertTitle>Error Loading Goals</AlertTitle>
                    <AlertDescription>
                        Failed to load financial goals: {fetchError.message}. Please try again.
                    </AlertDescription>
                </Alert>
             )}

              {!isLoading && !fetchError && goals.length === 0 && (
                 <Card className="glass-card text-center">
                     <CardHeader>
                         <Target className="mx-auto h-12 w-12 text-primary/50 mb-4" />
                        <CardTitle>Aim High!</CardTitle>
                        <CardDescription>You haven't set any financial goals yet. What do you want to achieve?</CardDescription>
                     </CardHeader>
                     <CardContent>
                          <Button onClick={handleAddNewGoal} className="neon-shadow">
                             <PlusCircle className="mr-2 h-4 w-4" /> Set Your First Goal
                          </Button>
                     </CardContent>
                 </Card>
             )}


             {!isLoading && !fetchError && goals.length > 0 && (
                 <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 md:gap-6">
                      {goals.map((goal) => {
                         const progress = goal.targetAmount > 0 ? Math.min((goal.currentAmount / goal.targetAmount) * 100, 100) : 0;
                         const progressColor = progress === 100 ? 'bg-green-500' : 'bg-primary'; // Green when complete
                        return (
                            <MotionCard
                                key={goal.id}
                                className="glass-card border-border/30 flex flex-col"
                                whileHover={{ y: -3, boxShadow: "var(--neon-glow-sm)" }}
                                transition={{ type: "spring", stiffness: 300 }}
                            >
                                 <CardHeader className="pb-2">
                                      <div className="flex justify-between items-start">
                                        <CardTitle className="text-lg">{goal.title}</CardTitle>
                                         <span className="text-sm font-semibold text-primary">{progress.toFixed(0)}%</span>
                                     </div>
                                     {/* Optional: Add Goal Category/Priority here */}
                                </CardHeader>
                                <CardContent className="flex flex-col flex-grow space-y-3 pt-0">
                                    <Progress value={progress} className="h-2 bg-primary/10" indicatorClassName={progressColor} />
                                    <div className="text-sm flex justify-between text-muted-foreground">
                                         <span>Saved: <span className="font-medium text-foreground">${goal.currentAmount.toLocaleString()}</span></span>
                                         <span>Target: <span className="font-medium text-foreground">${goal.targetAmount.toLocaleString()}</span></span>
                                    </div>
                                     {goal.deadline && (
                                         <p className="text-xs text-muted-foreground">
                                            Deadline: {format(goal.deadline.toDate(), 'MMM dd, yyyy')}
                                         </p>
                                     )}
                                     {/* Push buttons to the bottom */}
                                     <div className="mt-auto pt-3 flex justify-end gap-2">
                                         {/* TODO: Add Details Button/Modal? */}
                                         {/* <Button variant="outline" size="sm">Details</Button> */}
                                         <Button variant="ghost" size="icon" className="h-8 w-8 text-muted-foreground hover:text-primary hover:bg-primary/10" onClick={() => handleEditGoal(goal)}>
                                             <Edit className="h-4 w-4" />
                                             <span className="sr-only">Edit Goal</span>
                                         </Button>
                                          <Button variant="ghost" size="icon" className="h-8 w-8 text-muted-foreground hover:text-destructive hover:bg-destructive/10" onClick={() => handleDeleteGoal(goal.id)}>
                                              <Trash2 className="h-4 w-4" />
                                              <span className="sr-only">Delete Goal</span>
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
