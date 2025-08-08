
"use client";

import React, { useState, useEffect } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import * as z from 'zod';
import { collection, addDoc, updateDoc, doc, serverTimestamp, Timestamp } from 'firebase/firestore';
import { db } from '@/lib/firebase';
import { useAuth } from '@/context/auth-context';
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger, // Keep if triggered separately
} from "@/components/ui/dialog";
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { Calendar } from "@/components/ui/calendar";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Calendar as CalendarIcon, Loader2 } from "lucide-react";
import { format } from "date-fns";
import { cn } from "@/lib/utils";
import { useToast } from "@/hooks/use-toast";
import type { Goal } from '@/types';

// Define Zod schema for validation
// Making deadline optional in the form, but require it if provided
const formSchema = z.object({
  title: z.string().min(1, { message: "Goal title is required." }).max(100, { message: "Title too long (max 100 chars)."}),
  targetAmount: z.coerce.number().positive({ message: "Target amount must be positive." }),
  currentAmount: z.coerce.number().min(0, { message: "Current amount cannot be negative." }).optional().default(0), // Optional, default 0
  deadline: z.date().optional(), // Optional date
}).refine(data => !data.currentAmount || data.currentAmount <= data.targetAmount, {
    message: "Current amount cannot be greater than the target amount.",
    path: ["currentAmount"], // Point error to currentAmount field
});


interface AddGoalDialogProps {
    isOpen: boolean;
    onOpenChange: (open: boolean) => void;
    goalToEdit?: Goal | null; // Optional: pass goal data for editing
    onGoalSaved?: () => void; // Optional callback after saving
}

export function AddGoalDialog({ isOpen, onOpenChange, goalToEdit, onGoalSaved }: AddGoalDialogProps) {
  const [loading, setLoading] = useState(false);
  const { user } = useAuth();
  const { toast } = useToast();
  const isEditing = !!goalToEdit;

  const form = useForm<z.infer<typeof formSchema>>({
    resolver: zodResolver(formSchema),
    defaultValues: {
      title: '',
      targetAmount: 0,
      currentAmount: 0,
      deadline: undefined, // Explicitly undefined initially
    },
  });

   // Reset form when dialog opens or goalToEdit changes
    useEffect(() => {
        if (isOpen) {
            if (isEditing && goalToEdit) {
                form.reset({
                    title: goalToEdit.title,
                    targetAmount: goalToEdit.targetAmount,
                    currentAmount: goalToEdit.currentAmount,
                     // Convert Firestore Timestamp back to Date for the calendar
                    deadline: goalToEdit.deadline ? goalToEdit.deadline.toDate() : undefined,
                });
            } else {
                form.reset({ // Reset to defaults for adding new
                    title: '',
                    targetAmount: 0,
                    currentAmount: 0,
                    deadline: undefined,
                });
            }
        }
    }, [isOpen, goalToEdit, isEditing, form]);


  async function onSubmit(values: z.infer<typeof formSchema>) {
    if (!user) {
        toast({ title: "Error", description: "You must be logged in.", variant: "destructive" });
        return;
    }
    setLoading(true);
    try {
        // Prepare data, converting Date back to Timestamp if present
        const goalData = {
            ...values,
            deadline: values.deadline ? Timestamp.fromDate(values.deadline) : null, // Convert to Timestamp or null
        };

      if (isEditing && goalToEdit) {
        // Update existing goal
        const goalRef = doc(db, 'goals', goalToEdit.id);
        await updateDoc(goalRef, goalData); // Update with new data
        toast({ title: "Success", description: "Goal updated successfully!" });
      } else {
        // Add new goal
        const newGoalData = {
          ...goalData,
          userId: user.uid,
          createdAt: serverTimestamp(), // Add timestamp for new goals
        };
        await addDoc(collection(db, 'goals'), newGoalData);
        toast({ title: "Success", description: "Goal added successfully!" });
      }

      form.reset(); // Reset form after successful submission
      onOpenChange(false); // Close the dialog
      onGoalSaved?.(); // Call the optional callback

    } catch (error) {
      console.error("Error saving goal: ", error);
      toast({ title: "Error", description: `Failed to ${isEditing ? 'update' : 'add'} goal. Please try again.`, variant: "destructive" });
    } finally {
      setLoading(false);
    }
  }

  return (
    <Dialog open={isOpen} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[450px] md:max-w-[550px] glass-card">
        <DialogHeader>
          <DialogTitle className="text-primary neon-text">{isEditing ? 'Edit Goal' : 'Add New Financial Goal'}</DialogTitle>
          <DialogDescription>
            {isEditing ? 'Update the details for your goal.' : 'Define your financial target and track your progress.'}
          </DialogDescription>
        </DialogHeader>
        <Form {...form}>
          <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4 mt-4">

            {/* Goal Title */}
            <FormField
              control={form.control}
              name="title"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Goal Title *</FormLabel>
                  <FormControl>
                     <Input placeholder="e.g., Save for Vacation, Buy a Laptop" {...field} disabled={loading} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            {/* Target Amount */}
            <FormField
              control={form.control}
              name="targetAmount"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Target Amount ($) *</FormLabel>
                  <FormControl>
                    <Input type="number" step="0.01" placeholder="e.g., 3000.00" {...field} disabled={loading} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            {/* Current Amount (Optional) */}
            <FormField
              control={form.control}
              name="currentAmount"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Current Amount Saved ($)</FormLabel>
                  <FormControl>
                     <Input type="number" step="0.01" placeholder="0.00" {...field} value={field.value ?? 0} disabled={loading} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            {/* Deadline (Optional) */}
             <FormField
              control={form.control}
              name="deadline"
              render={({ field }) => (
                <FormItem className="flex flex-col">
                  <FormLabel>Target Date (Optional)</FormLabel>
                    <Popover>
                        <PopoverTrigger asChild>
                        <FormControl>
                            <Button
                            variant={"outline"}
                            className={cn(
                                "w-full pl-3 text-left font-normal",
                                !field.value && "text-muted-foreground"
                            )}
                             disabled={loading}
                            >
                            {field.value ? (
                                format(field.value, "PPP") // Format selected date
                            ) : (
                                <span>Pick a target date</span>
                            )}
                            <CalendarIcon className="ml-auto h-4 w-4 opacity-50" />
                            </Button>
                        </FormControl>
                        </PopoverTrigger>
                        <PopoverContent className="w-auto p-0" align="start">
                            <Calendar
                                mode="single"
                                selected={field.value}
                                onSelect={field.onChange} // Update form state on select
                                disabled={(date) => // Disable past dates
                                date < new Date(new Date().setHours(0, 0, 0, 0)) || loading
                                }
                                initialFocus
                            />
                         </PopoverContent>
                  </Popover>
                  <FormMessage />
                </FormItem>
              )}
            />


            <DialogFooter>
              <Button type="button" variant="ghost" onClick={() => onOpenChange(false)} disabled={loading}>Cancel</Button>
              <Button type="submit" className="neon-shadow" disabled={loading}>
                 {loading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                 {loading ? (isEditing ? 'Saving...' : 'Adding...') : (isEditing ? 'Save Changes' : 'Add Goal')}
              </Button>
            </DialogFooter>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  );
}
