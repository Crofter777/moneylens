
"use client";

import React from 'react';
import Image from 'next/image';
import logo from '../../image.png';
import { Sidebar, SidebarHeader, SidebarContent, SidebarFooter, SidebarMenu, SidebarMenuItem, SidebarMenuButton } from '@/components/ui/sidebar';
import { LayoutDashboard, Receipt, Target, Cog, LogOut, Moon, Sun, Banknote } from 'lucide-react'; // Added Banknote icon
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from '@/components/ui/button';
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import { useTheme } from "next-themes";
import Link from 'next/link'; // Import Link
import { usePathname } from 'next/navigation'; // Import usePathname
import { useRouter } from 'next/navigation';
import type { User } from 'firebase/auth'; // Import User type

interface AppSidebarProps {
  user: User;
  onSignOut: () => Promise<void>;
}

export default function AppSidebar({ user, onSignOut }: AppSidebarProps) {
  const { theme, setTheme } = useTheme();
  const [isDark, setIsDark] = React.useState(false);
  const pathname = usePathname(); // Get current path
  const router = useRouter();

  // Sync theme state after mount
  React.useEffect(() => {
    setIsDark(theme === 'dark');
  }, [theme]);

  const toggleTheme = () => {
    const newTheme = theme === "dark" ? "light" : "dark";
    setTheme(newTheme);
    setIsDark(newTheme === 'dark');
  };

  const getInitials = (name: string | null | undefined) => {
      if (!name) return 'U';
      const names = name.split(' ');
      if (names.length === 1) return names[0][0].toUpperCase();
      return names[0][0].toUpperCase() + names[names.length - 1][0].toUpperCase();
  }

  return (
    <Sidebar variant="inset" collapsible="icon">
      <SidebarHeader className="items-center gap-2">
        <Image src={logo} alt="Logo" className="h-8 w-auto rounded" priority />
      </SidebarHeader>
      <SidebarContent className="p-2">
        <SidebarMenu>
          <SidebarMenuItem>
             {/* Use Link for navigation */}
            <Link href="/dashboard" prefetch onMouseEnter={() => router.prefetch('/dashboard')}>
               <SidebarMenuButton isActive={pathname === '/dashboard'} tooltip="Dashboard" aria-current={pathname === '/dashboard' ? 'page' : undefined}>
                 <LayoutDashboard />
                 <span>Dashboard</span>
               </SidebarMenuButton>
            </Link>
          </SidebarMenuItem>
          <SidebarMenuItem>
             <Link href="/transactions" prefetch onMouseEnter={() => router.prefetch('/transactions')}>
                <SidebarMenuButton isActive={pathname === '/transactions'} tooltip="Transactions" aria-current={pathname === '/transactions' ? 'page' : undefined}>
                    <Receipt />
                    <span>Transactions</span>
                </SidebarMenuButton>
              </Link>
          </SidebarMenuItem>
           {/* Add Budgets Link */}
            <SidebarMenuItem>
             <Link href="/budgets" prefetch onMouseEnter={() => router.prefetch('/budgets')}>
                <SidebarMenuButton isActive={pathname === '/budgets'} tooltip="Budgets" aria-current={pathname === '/budgets' ? 'page' : undefined}>
                    <Banknote /> {/* Use Banknote icon for Budgets */}
                    <span>Budgets</span>
                </SidebarMenuButton>
              </Link>
          </SidebarMenuItem>
          <SidebarMenuItem>
             <Link href="/goals" prefetch onMouseEnter={() => router.prefetch('/goals')}>
                <SidebarMenuButton isActive={pathname === '/goals'} tooltip="Goals" aria-current={pathname === '/goals' ? 'page' : undefined}>
                    <Target />
                    <span>Goals</span>
                </SidebarMenuButton>
              </Link>
          </SidebarMenuItem>
        </SidebarMenu>
      </SidebarContent>
      <SidebarFooter className="p-2 flex flex-col gap-2">
        {/* Theme Toggle */}
        <div className="flex items-center justify-between p-2 border-t border-sidebar-border">
          <Label htmlFor="theme-toggle" className="flex items-center gap-2 text-sm text-sidebar-foreground cursor-pointer">
            {isDark ? <Moon className="size-4" /> : <Sun className="size-4" />}
            <span>{isDark ? 'Dark Mode' : 'Light Mode'}</span>
          </Label>
          <Switch
            id="theme-toggle"
            checked={isDark}
            onCheckedChange={toggleTheme}
            aria-label="Toggle theme"
          />
        </div>
        {/* User Info */}
        <div className="flex items-center gap-2 p-2 border-t border-sidebar-border">
          <Avatar className="h-8 w-8">
            <AvatarImage src={user.photoURL ?? `https://avatar.vercel.sh/${user.email}.png`} data-ai-hint="user avatar" alt={user.displayName ?? 'User Avatar'} />
            <AvatarFallback>{getInitials(user.displayName)}</AvatarFallback>
          </Avatar>
          <div className="flex flex-col text-sm overflow-hidden">
            <span className="font-medium text-sidebar-foreground truncate">{user.displayName ?? 'User'}</span>
            <span className="text-sidebar-foreground/70 truncate">{user.email ?? ''}</span>
          </div>
        </div>
        {/* Settings & Logout */}
        <SidebarMenu>
          <SidebarMenuItem>
             <Link href="/settings" prefetch onMouseEnter={() => router.prefetch('/settings')}>
                <SidebarMenuButton isActive={pathname === '/settings'} tooltip="Settings" aria-current={pathname === '/settings' ? 'page' : undefined}>
                     <Cog />
                     <span>Settings</span>
                 </SidebarMenuButton>
               </Link>
          </SidebarMenuItem>
          <SidebarMenuItem>
            <SidebarMenuButton onClick={onSignOut} tooltip="Log Out">
              <LogOut />
              <span>Log Out</span>
            </SidebarMenuButton>
          </SidebarMenuItem>
        </SidebarMenu>
      </SidebarFooter>
    </Sidebar>
  );
}
