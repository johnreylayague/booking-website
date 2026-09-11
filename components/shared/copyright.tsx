// import { connection } from 'next/server';

export async function Copyright() {
  // await connection();
  return (
    <p>&copy; {new Date().getFullYear()} CourtBook. All rights reserved.</p>
  );
}
