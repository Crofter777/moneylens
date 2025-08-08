
"use client";

import React from 'react';
import { motion } from "framer-motion";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { useAuth } from '@/context/auth-context'; // Import useAuth
import { updateProfile, updateEmail, updatePassword, EmailAuthProvider, reauthenticateWithCredential } from 'firebase/auth'; // Import Firebase auth functions
import { useToast } from '@/hooks/use-toast';
import { Loader2 } from 'lucide-react';
import { Skeleton } from '@/components/ui/skeleton';

const MotionCard = motion(Card);

export default function SettingsPage() {
    const { user, loading: authLoading } = useAuth(); // Get user and loading state
    const { toast } = useToast();
    const [name, setName] = React.useState('');
    const [email, setEmail] = React.useState('');
    const [currentPassword, setCurrentPassword] = React.useState(''); // For re-authentication
    const [newPassword, setNewPassword] = React.useState('');
    const [confirmNewPassword, setConfirmNewPassword] = React.useState('');
    const [isUpdatingProfile, setIsUpdatingProfile] = React.useState(false);
    const [isUpdatingEmail, setIsUpdatingEmail] = React.useState(false);
    const [isUpdatingPassword, setIsUpdatingPassword] = React.useState(false);

    React.useEffect(() => {
        if (user) {
            setName(user.displayName || '');
            setEmail(user.email || '');
        }
    }, [user]);

    const handleUpdateProfile = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!user) return;
        setIsUpdatingProfile(true);
        try {
            await updateProfile(user, { displayName: name });
            toast({ title: "Success", description: "Profile updated successfully." });
        } catch (error: any) {
            console.error("Profile Update Error:", error);
            toast({ title: "Error", description: error.message || "Failed to update profile.", variant: "destructive" });
        } finally {
            setIsUpdatingProfile(false);
        }
    };

     const handleUpdateEmail = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!user || !currentPassword) {
            toast({ title: "Error", description: "Please enter your current password to update email.", variant: "destructive" });
            return;
        };
        if (email === user.email) {
            toast({ title: "Info", description: "New email is the same as the current one." });
            return;
        }

        setIsUpdatingEmail(true);
        try {
            // Re-authenticate user first
             const credential = EmailAuthProvider.credential(user.email!, currentPassword);
             await reauthenticateWithCredential(user, credential);

            // If re-authentication is successful, update email
            await updateEmail(user, email);
            toast({ title: "Success", description: "Email updated successfully. Please check your new email for verification if required." });
            setCurrentPassword(''); // Clear password field
        } catch (error: any) {
            console.error("Email Update Error:", error);
            let errorMessage = "Failed to update email.";
            if (error.code === 'auth/wrong-password') {
                errorMessage = "Incorrect current password.";
            } else if (error.code === 'auth/requires-recent-login') {
                 errorMessage = "Please log out and log back in to update your email.";
            } else {
                errorMessage = error.message || errorMessage;
            }
            toast({ title: "Error", description: errorMessage, variant: "destructive" });
        } finally {
            setIsUpdatingEmail(false);
        }
    };

    const handleUpdatePassword = async (e: React.FormEvent) => {
         e.preventDefault();
        if (!user || !currentPassword) {
            toast({ title: "Error", description: "Please enter your current password.", variant: "destructive" });
            return;
        };
         if (newPassword !== confirmNewPassword) {
             toast({ title: "Error", description: "New passwords do not match.", variant: "destructive" });
            return;
         }
         if (newPassword.length < 6) {
              toast({ title: "Error", description: "New password must be at least 6 characters long.", variant: "destructive" });
             return;
         }

         setIsUpdatingPassword(true);
         try {
             // Re-authenticate user first
             const credential = EmailAuthProvider.credential(user.email!, currentPassword);
             await reauthenticateWithCredential(user, credential);

             // If re-authentication is successful, update password
             await updatePassword(user, newPassword);
             toast({ title: "Success", description: "Password updated successfully." });
             setCurrentPassword('');
             setNewPassword('');
             setConfirmNewPassword('');
         } catch (error: any) {
             console.error("Password Update Error:", error);
             let errorMessage = "Failed to update password.";
             if (error.code === 'auth/wrong-password') {
                 errorMessage = "Incorrect current password.";
             } else if (error.code === 'auth/requires-recent-login') {
                 errorMessage = "Please log out and log back in to update your password.";
             } else {
                 errorMessage = error.message || errorMessage;
             }
             toast({ title: "Error", description: errorMessage, variant: "destructive" });
         } finally {
            setIsUpdatingPassword(false);
         }
     };


    if (authLoading) {
         return <div className="p-6"><Skeleton className="h-8 w-48 mb-6" /><Skeleton className="h-64 w-full rounded-lg" /></div>;
    }

    if (!user) {
        // This should theoretically be handled by the layout, but adding a check here.
         return <div className="p-6 text-center text-muted-foreground">Please log in to view settings.</div>;
    }

    return (
        <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5 }}
             className="space-y-6"
        >
            <h1 className="text-2xl font-bold text-primary neon-text">Settings</h1>

            {/* Profile Settings */}
             <MotionCard className="glass-card">
                <CardHeader>
                    <CardTitle>Profile Information</CardTitle>
                    <CardDescription>Update your display name.</CardDescription>
                </CardHeader>
                <CardContent>
                    <form onSubmit={handleUpdateProfile} className="space-y-4">
                         <div className="space-y-2">
                            <Label htmlFor="name">Display Name</Label>
                            <Input
                                id="name"
                                value={name}
                                onChange={(e) => setName(e.target.value)}
                                disabled={isUpdatingProfile}
                            />
                        </div>
                        <Button type="submit" disabled={isUpdatingProfile || name === user.displayName}>
                             {isUpdatingProfile && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                            {isUpdatingProfile ? 'Saving...' : 'Save Profile'}
                        </Button>
                    </form>
                </CardContent>
            </MotionCard>

            {/* Email Settings */}
            <MotionCard className="glass-card">
                <CardHeader>
                    <CardTitle>Email Address</CardTitle>
                    <CardDescription>Update your login email address. Requires current password.</CardDescription>
                </CardHeader>
                 <CardContent>
                    <form onSubmit={handleUpdateEmail} className="space-y-4">
                         <div className="space-y-2">
                             <Label htmlFor="email">Email Address</Label>
                             <Input
                                id="email"
                                type="email"
                                value={email}
                                onChange={(e) => setEmail(e.target.value)}
                                disabled={isUpdatingEmail}
                             />
                        </div>
                         <div className="space-y-2">
                            <Label htmlFor="currentPasswordEmail">Current Password</Label>
                            <Input
                                id="currentPasswordEmail"
                                type="password"
                                placeholder="Enter current password"
                                value={currentPassword}
                                onChange={(e) => setCurrentPassword(e.target.value)}
                                required
                                disabled={isUpdatingEmail}
                            />
                        </div>
                        <Button type="submit" disabled={isUpdatingEmail || email === user.email || !currentPassword}>
                           {isUpdatingEmail && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                           {isUpdatingEmail ? 'Updating Email...' : 'Update Email'}
                        </Button>
                    </form>
                </CardContent>
            </MotionCard>

            {/* Password Settings */}
             <MotionCard className="glass-card">
                <CardHeader>
                    <CardTitle>Change Password</CardTitle>
                    <CardDescription>Update your account password. Requires current password.</CardDescription>
                </CardHeader>
                <CardContent>
                     <form onSubmit={handleUpdatePassword} className="space-y-4">
                         <div className="space-y-2">
                             <Label htmlFor="currentPasswordPass">Current Password</Label>
                             <Input
                                id="currentPasswordPass"
                                type="password"
                                placeholder="Enter current password"
                                value={currentPassword}
                                onChange={(e) => setCurrentPassword(e.target.value)}
                                required
                                disabled={isUpdatingPassword}
                             />
                         </div>
                        <div className="space-y-2">
                            <Label htmlFor="newPassword">New Password</Label>
                            <Input
                                id="newPassword"
                                type="password"
                                placeholder="Enter new password"
                                value={newPassword}
                                onChange={(e) => setNewPassword(e.target.value)}
                                required
                                minLength={6}
                                disabled={isUpdatingPassword}
                            />
                        </div>
                        <div className="space-y-2">
                            <Label htmlFor="confirmNewPassword">Confirm New Password</Label>
                            <Input
                                id="confirmNewPassword"
                                type="password"
                                placeholder="Confirm new password"
                                value={confirmNewPassword}
                                onChange={(e) => setConfirmNewPassword(e.target.value)}
                                required
                                disabled={isUpdatingPassword}
                            />
                        </div>
                         <Button type="submit" disabled={isUpdatingPassword || !currentPassword || !newPassword || newPassword !== confirmNewPassword}>
                             {isUpdatingPassword && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                            {isUpdatingPassword ? 'Updating Password...' : 'Update Password'}
                         </Button>
                     </form>
                 </CardContent>
             </MotionCard>

             {/* TODO: Add more settings like currency, notification preferences, delete account etc. */}

        </motion.div>
    );
}

