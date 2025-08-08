
"use client";

import React, { useState, useEffect } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import * as z from 'zod';
import { collection, addDoc, updateDoc, doc, serverTimestamp, query, where, getDocs } from 'firebase/firestore';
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
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Loader2 } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { expenseCategories } from "@/constants/categories";
import type { Budget } from '@/types';

// Define Zod schema for validation
const formSchema = z.object({
  category: z.string().min(1, { message: "Category is required." }),
  limit: z.coerce.number().positive({ message: "Limit must be a positive number." }),
  period: z.enum(['monthly', 'weekly', 'yearly'], { required_error: "Please select a budget period." }),
});

// Categories are centralized in src/constants/categories.ts

interface AddBudgetDialogProps {
    isOpen: boolean;
    onOpenChange: (open: boolean) => void;
    budgetToEdit?: Budget | null; // Optional: pass budget data for editing
    onBudgetSaved?: () => void; // Optional callback after saving
}

export function AddBudgetDialog({ isOpen, onOpenChange, budgetToEdit, onBudgetSaved }: AddBudgetDialogProps) {
  const [loading, setLoading] = useState(false);
  const { user } = useAuth();
  const { toast } = useToast();
  const isEditing = !!budgetToEdit;

  const form = useForm<z.infer<typeof formSchema>>({
    resolver: zodResolver(formSchema),
    defaultValues: {
      category: '',
      limit: 0,
      period: 'monthly',
    },
  });

   // Reset form when dialog opens or budgetToEdit changes
    useEffect(() => {
        if (isOpen) {
            if (isEditing && budgetToEdit) {
                form.reset({
                    category: budgetToEdit.category,
                    limit: budgetToEdit.limit,
                    period: budgetToEdit.period,
                });
            } else {
                form.reset({ // Reset to defaults for adding new
                    category: '',
                    limit: 0,
                    period: 'monthly',
                });
            }
        }
    }, [isOpen, budgetToEdit, isEditing, form]);


  async function onSubmit(values: z.infer<typeof formSchema>) {
    if (!user) {
        toast({ title: "Error", description: "You must be logged in.", variant: "destructive" });
        return;
    }

     // Check for duplicate budget (same category and period) before saving
     try {
        const q = query(
            collection(db, "budgets"),
            where("userId", "==", user.uid),
            where("category", "==", values.category),
            where("period", "==", values.period)
        );
        const querySnapshot = await getDocs(q);

        // If adding a new budget and a duplicate exists, or if editing and the duplicate is not the one being edited
        if (!isEditing && !querySnapshot.empty) {
             toast({ title: "Duplicate Budget", description: `A ${values.period} budget for "${values.category}" already exists.`, variant: "destructive" });
             return;
        }
         if (isEditing && !querySnapshot.empty && querySnapshot.docs[0].id !== budgetToEdit?.id) {
             toast({ title: "Duplicate Budget", description: `Another ${values.period} budget for "${values.category}" already exists.`, variant: "destructive" });
             return;
         }

     } catch (error) {
        console.error("Error checking for duplicate budget: ", error);
         toast({ title: "Error", description: "Could not verify budget uniqueness. Please try again.", variant: "destructive" });
         setLoading(false);
         return; // Stop submission if check fails
     }


    setLoading(true);
    try {
      if (isEditing && budgetToEdit) {
        // Update existing budget
        const budgetRef = doc(db, 'budgets', budgetToEdit.id);
        await updateDoc(budgetRef, {
            ...values, // Include category, limit, period
            // No need to update userId or createdAt
        });
        toast({ title: "Success", description: "Budget updated successfully!" });
      } else {
        // Add new budget
        const budgetData = {
          ...values,
          userId: user.uid,
          createdAt: serverTimestamp(), // Use server timestamp for new budgets
        };
        await addDoc(collection(db, 'budgets'), budgetData);
        toast({ title: "Success", description: "Budget added successfully!" });
      }

      form.reset(); // Reset form after successful submission
      onOpenChange(false); // Close the dialog
      onBudgetSaved?.(); // Call the optional callback

    } catch (error) {
      console.error("Error saving budget: ", error);
      toast({ title: "Error", description: `Failed to ${isEditing ? 'update' : 'add'} budget. Please try again.`, variant: "destructive" });
    } finally {
      setLoading(false);
    }
  }

  return (
    <Dialog open={isOpen} onOpenChange={onOpenChange}>
      {/* Keep DialogTrigger separate if needed in the parent component */}
      {/* <DialogTrigger asChild>
        <Button className="neon-shadow">
            <PlusCircle className="mr-2 h-4 w-4" /> Add Budget
        </Button>
      </DialogTrigger> */}
      <DialogContent className="sm:max-w-[425px] md:max-w-[500px] glass-card">
        <DialogHeader>
          <DialogTitle className="text-primary neon-text">{isEditing ? 'Edit Budget' : 'Add New Budget'}</DialogTitle>
          <DialogDescription>
            {isEditing ? 'Update the details for this budget.' : 'Set a spending limit for a category.'}
          </DialogDescription>
        </DialogHeader>
        <Form {...form}>
          <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4 mt-4">

            {/* Category */}
            <FormField
              control={form.control}
              name="category"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Category *</FormLabel>
                  <Select onValueChange={field.onChange} defaultValue={field.value} disabled={loading}>
                    <FormControl>
                      <SelectTrigger>
                        <SelectValue placeholder="Select an expense category" />
                      </SelectTrigger>
                    </FormControl>
                    <SelectContent>
                      {expenseCategories.map(cat => (
                        <SelectItem key={cat} value={cat}>{cat}</SelectItem>
                      ))}
                      {/* TODO: Consider adding an option for custom category input */}
                    </SelectContent>
                  </Select>
                  <FormMessage />
                </FormItem>
              )}
            />

            {/* Limit */}
            <FormField
              control={form.control}
              name="limit"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Limit Amount ($) *</FormLabel>
                  <FormControl>
                    <Input type="number" step="0.01" placeholder="e.g., 500.00" {...field} disabled={loading} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

             {/* Period */}
            <FormField
              control={form.control}
              name="period"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Budget Period *</FormLabel>
                  <Select onValueChange={field.onChange} defaultValue={field.value} disabled={loading}>
                    <FormControl>
                      <SelectTrigger>
                        <SelectValue placeholder="Select how often this budget resets" />
                      </SelectTrigger>
                    </FormControl>
                    <SelectContent>
                       <SelectItem value="monthly">Monthly</SelectItem>
                       <SelectItem value="weekly">Weekly</SelectItem>
                       <SelectItem value="yearly">Yearly</SelectItem>
                    </SelectContent>
                  </Select>
                  <FormMessage />
                </FormItem>
              )}
            />

            <DialogFooter>
              <Button type="button" variant="ghost" onClick={() => onOpenChange(false)} disabled={loading}>Cancel</Button>
              <Button type="submit" className="neon-shadow" disabled={loading}>
                 {loading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                 {loading ? (isEditing ? 'Updating...' : 'Adding...') : (isEditing ? 'Save Changes' : 'Add Budget')}
              </Button>
            </DialogFooter>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  );
}
