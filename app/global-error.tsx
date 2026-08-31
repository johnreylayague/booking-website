'use client';

import { AlertCircleIcon } from 'lucide-react';
import { Geist, Geist_Mono, Syne } from 'next/font/google';
import { Alert, AlertTitle, AlertDescription } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent } from '@/components/ui/card';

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

export default function GlobalError({
  error,
}: {
  error: Error & { digest?: string };
}) {
  return ( 
    <html
      lang="en"
      className={`${geistSans.variable} ${geistMono.variable} ${syne.variable} h-full antialiased`}
    >
      <body>
        <div className="flex min-h-screen items-center justify-center">
          <div className="w-full max-w-md px-4">
            <Alert variant="destructive">
              <AlertCircleIcon />
              <AlertTitle>Application Error</AlertTitle>
              <AlertDescription>
                A critical error occurred. Please refresh the page or contact
                support.
              </AlertDescription>
            </Alert>
            <div className="mt-6">
              <Button onClick={() => window.location.reload()}>
                Refresh Page
              </Button>
            </div>
            {process.env.NODE_ENV === 'development' && (
              <Card className="mt-8 w-full">
                <CardContent className="pt-4">
                  <Badge variant="secondary" className="mb-2">
                    Development
                  </Badge>
                  <p className="mb-2 font-mono text-xs font-semibold text-destructive">
                    {error.name}: {error.message}
                  </p>
                  {error.stack && (
                    <pre className="max-w-full overflow-auto text-xs text-muted-foreground">
                      {error.stack}
                    </pre>
                  )}
                  {error.digest && (
                    <p className="mt-2 text-xs text-muted-foreground">
                      digest: {error.digest}
                    </p>
                  )}
                </CardContent>
              </Card>
            )}
            {process.env.NODE_ENV !== 'development' && error.digest && (
              <p className="mt-6 text-center text-xs text-muted-foreground">
                Error ID: {error.digest}
              </p>
            )}
          </div>
        </div>
      </body>
    </html>
  );
}
