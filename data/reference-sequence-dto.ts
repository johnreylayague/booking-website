import "server-only";

import type { Prisma } from "@/prisma/generated/prisma/client";


export async function getNextReferenceNumber(
  tx: Prisma.TransactionClient
): Promise<string> {

  const year = new Date().getFullYear();


  await tx.$executeRaw`
    INSERT INTO reference_sequence(year,lastSeq)
    VALUES(${year},0)
    ON DUPLICATE KEY UPDATE lastSeq = lastSeq
  `;


  const rows =
    await tx.$queryRaw<{lastSeq: bigint}[]>`
      SELECT lastSeq
      FROM reference_sequence
      WHERE year = ${year}
      FOR UPDATE
    `;


  const current = rows[0];

  if (!current) {
    throw new Error(
      "Reference sequence not found"
    );
  }


  const nextSeq =
    current.lastSeq + BigInt(1);


  await tx.$executeRaw`
    UPDATE reference_sequence
    SET lastSeq=${nextSeq}
    WHERE year=${year}
  `;


  return `CA-${year}-${nextSeq
    .toString()
    .padStart(6,"0")}`;
}
