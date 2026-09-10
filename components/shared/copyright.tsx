import { connection } from 'next/server';

export async function Copyright() {
  await connection();
  // TEMP: simulate slow request so the Suspense fallback is visible
  await new Promise((resolve) => setTimeout(resolve, 3000));
  return (
    <p>&copy; {new Date().getFullYear()} CourtBook. All rights reserved.</p>
  );
}
