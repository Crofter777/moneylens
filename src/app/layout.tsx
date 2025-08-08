
import type { Metadata } from 'next';
import Head from 'next/head';
// Use specific font imports and instantiate them
import { Inter as InterFont, Roboto_Mono as RobotoMonoFont } from 'next/font/google'; // Changed to standard Google Fonts
import './globals.css';
import { Toaster } from "@/components/ui/toaster";
import { cn } from "@/lib/utils";
import ClientProviders from '@/components/client-providers';
import { ThemeProvider } from "@/components/theme-provider"; // Import ThemeProvider
import { AuthProvider } from '@/context/auth-context'; // Import AuthProvider

// Instantiate the fonts
const Inter = InterFont({
  subsets: ['latin'],
  variable: '--font-inter', // Updated variable name
});

const RobotoMono = RobotoMonoFont({
  subsets: ['latin'],
  variable: '--font-roboto-mono', // Updated variable name
});

export const metadata: Metadata = {
  title: 'Zayrah', // Updated app name
  description: 'Modern Financial Management',
  manifest: '/manifest.json',
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    // Apply font variables to the html tag for global availability
    <html lang="en" className={cn(Inter.variable, RobotoMono.variable)} suppressHydrationWarning>
       <Head>
         <meta name="theme-color" media="(prefers-color-scheme: light)" content="#ffffff" />
         <meta name="theme-color" media="(prefers-color-scheme: dark)" content="#0d1117" />{/* Example dark theme color */}
       </Head>
      {/* Body inherits fonts; apply only necessary classes like antialiased */}
      <body className={cn("antialiased font-sans")}> {/* Use the sans variable */}
        <ThemeProvider
          attribute="class"
          defaultTheme="system" // Or "dark" / "light" if you want a specific default
          enableSystem
          disableTransitionOnChange
        >
          <ClientProviders>
            <AuthProvider> {/* Wrap children with AuthProvider */}
              <main className="flex min-h-screen flex-col">
                {children}
              </main>
              <Toaster />
            </AuthProvider>
          </ClientProviders>
        </ThemeProvider>
      </body>
    </html>
  );
}
