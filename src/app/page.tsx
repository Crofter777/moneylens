
"use client";

import React, { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { Loader2 } from 'lucide-react';

export default function RootPage() {
  const router = useRouter();

  useEffect(() => {
    // Directly redirect to the dashboard page, bypassing authentication.
    router.replace('/dashboard');
  }, [router]);

  // Show a loading state while the redirect is happening.
  return (
    <div className="flex items-center justify-center min-h-screen bg-background text-foreground">
      <Loader2 className="h-10 w-10 animate-spin text-primary" />
      <span className="ml-4 text-xl">Loading Dashboard...</span>
    </div>
  );
}
