import type { Metadata } from 'next';
import { Geist, Geist_Mono, Syne } from 'next/font/google';
import { TooltipProvider } from '@/components/ui/tooltip';
import { Toaster } from '@/components/ui/sonner';
import { getCurrentSession } from '@/lib/auth/session';
import { getUserPermissions } from '@/lib/auth/permissions';
import { PermissionsProvider } from '@/lib/auth/context';
import type { PermissionString } from '@/lib/auth/permissions-seed';
import './globals.css';

const geistSans = Geist({
  variable: '--font-geist-sans',
  subsets: ['latin'],
});

const geistMono = Geist_Mono({
  variable: '--font-geist-mono',
  subsets: ['latin'],
});

const syne = Syne({
  variable: '--font-syne',
  subsets: ['latin'],
  weight: ['400', '500', '600', '700', '800'],
});

export const metadata: Metadata = {
  title: 'CourtAccess - Book Sports Courts Online',
  description: 'Book sports courts online',
};

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const session = await getCurrentSession();

  let permissions: PermissionString[] = [];
  if (session?.user?.id) {
    permissions = await getUserPermissions(session.user.id);
  }

  return (
    <html
      lang="en"
      className={`${geistSans.variable} ${geistMono.variable} ${syne.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col">
        <TooltipProvider>
          <PermissionsProvider permissions={permissions}>
            {children}
          </PermissionsProvider>
          <Toaster />
        </TooltipProvider>
      </body>
    </html>
  );
}
