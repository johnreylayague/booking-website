'use client';

import { Printer, CheckCircle2 } from 'lucide-react';
import { createPortal } from 'react-dom';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { PaymentMethod } from '@/prisma/generated/prisma/enums';
import { PAYMENT_METHOD_LABELS } from '@/constants/booking';
import { formatPeso } from '@/utils/date-format';
import styles from './receipt-dialog.module.css';

export interface ReceiptData {
  referenceNumber: string;
  venueName?: string;
  courtName: string;
  date: string;
  startTime: string;
  endTime: string;
  duration: number;
  ratePerHour: number;
  total: number;
  customerName: string;
  customerPhone?: string | null;
  paymentMethod: PaymentMethod;
  cashTendered?: number | null;
  cashChange?: number | null;
  paymentReference?: string | null;
  timestamp: string;
}

interface ReceiptDialogProps {
  open: boolean;
  receiptData: ReceiptData | null;
  onClose: () => void;
}

function ReceiptBody({ receiptData }: { receiptData: ReceiptData }) {
  return (
    <div className={styles.printableReceipt}>
      {/* Header */}
      <div className={styles.receiptHeader}>
        <h3 className={styles.receiptTitle}>Official Receipt</h3>
        <p className={styles.receiptRef}>
          Ref: <span className={styles.receiptRefNum}>{receiptData.referenceNumber}</span>
        </p>
        <p className={styles.receiptTime}>{receiptData.timestamp}</p>
      </div>

      {/* Customer Info */}
      <div className={styles.receiptSection}>
        <div className={styles.receiptRow}>
          <span className={styles.receiptLabel}>Customer:</span>
          <span className={styles.receiptVal}>{receiptData.customerName}</span>
        </div>

        {receiptData.customerPhone && (
          <div className={styles.receiptRow}>
            <span className={styles.receiptLabel}>Phone:</span>
            <span className={`${styles.receiptVal} ${styles.receiptMono}`}>
              {receiptData.customerPhone}
            </span>
          </div>
        )}
      </div>

      {/* Booking Details */}
      <div className={styles.receiptSection}>
        <div className={styles.receiptRow}>
          <span className={styles.receiptLabel}>Court:</span>
          <span className={styles.receiptVal}>{receiptData.courtName}</span>
        </div>

        <div className={styles.receiptRow}>
          <span className={styles.receiptLabel}>Date:</span>
          <span className={`${styles.receiptVal} ${styles.receiptMono}`}>
            {receiptData.date}
          </span>
        </div>

        <div className={styles.receiptRow}>
          <span className={styles.receiptLabel}>Time Slot:</span>
          <span className={`${styles.receiptVal} ${styles.receiptMono}`}>
            {receiptData.startTime} - {receiptData.endTime}
          </span>
        </div>

        <div className={styles.receiptRow}>
          <span className={styles.receiptLabel}>Duration:</span>
          <span className={`${styles.receiptVal} ${styles.receiptMono}`}>
            {receiptData.duration}{' '}
            {receiptData.duration === 1 ? 'hour' : 'hours'}
          </span>
        </div>

        <div className={styles.receiptRow}>
          <span className={styles.receiptLabel}>Rate/hr:</span>
          <span className={`${styles.receiptVal} ${styles.receiptMono}`}>
            {formatPeso(receiptData.ratePerHour)}
          </span>
        </div>
      </div>

      {/* Payment & Amount Summary */}
      <div className={styles.receiptSummary}>
        <div className={styles.receiptTotalRow}>
          <span>TOTAL PAID</span>
          <span className={styles.receiptMono}>{formatPeso(receiptData.total)}</span>
        </div>

        <div className={styles.receiptRow}>
          <span className={styles.receiptLabel}>Payment Method:</span>
          <span className={styles.receiptVal}>
            {PAYMENT_METHOD_LABELS[receiptData.paymentMethod]}
          </span>
        </div>

        {receiptData.paymentMethod === 'CASH' && (
          <>
            <div className={styles.receiptRow}>
              <span className={styles.receiptLabel}>Cash Tendered:</span>
              <span className={`${styles.receiptVal} ${styles.receiptMono}`}>
                {formatPeso(receiptData.cashTendered ?? receiptData.total)}
              </span>
            </div>

            <div className={styles.receiptRow}>
              <span className={styles.receiptLabel}>Change:</span>
              <span className={`${styles.receiptVal} ${styles.receiptMono}`}>
                {formatPeso(receiptData.cashChange ?? 0)}
              </span>
            </div>
          </>
        )}

        {receiptData.paymentMethod !== 'CASH' &&
          receiptData.paymentReference && (
            <div className={styles.receiptRow}>
              <span className={styles.receiptLabel}>Ref No:</span>
              <span className={`${styles.receiptVal} ${styles.receiptMono}`}>
                {receiptData.paymentReference}
              </span>
            </div>
          )}
      </div>

      {/* Footer Note */}
      <div className={styles.receiptFooter}>
        Thank you for your booking!
      </div>
    </div>
  );
}

export function ReceiptDialog({
  open,
  receiptData,
  onClose,
}: ReceiptDialogProps) {
  if (!receiptData) {
    return null;
  }

  const handlePrint = () => {
    window.print();
  };

  return (
    <>
      <Dialog open={open} onOpenChange={(v) => !v && onClose()}>
        <DialogContent
          className="sm:max-w-md max-h-[90vh] overflow-y-auto"
        >
          <DialogHeader className="text-center sm:text-center">
            <div className="mx-auto mb-2 flex size-12 items-center justify-center rounded-full bg-emerald-100 dark:bg-emerald-950/50 text-emerald-600 dark:text-emerald-400">
              <CheckCircle2 className="size-7" />
            </div>

            <DialogTitle className="text-xl font-bold">
              Payment Confirmed
            </DialogTitle>

            <DialogDescription className="text-xs text-muted-foreground">
              Transaction completed successfully. A receipt preview is shown
              below.
            </DialogDescription>
          </DialogHeader>

          {/* Receipt Area rendered using pure JSX & receipt-dialog.module.css classes */}
          <ReceiptBody receiptData={receiptData} />

          {/* Modal Actions */}
          <div className="flex justify-end gap-2 pt-3">
            <Button type="button" variant="outline" onClick={onClose}>
              Done / Close
            </Button>

            <Button type="button" onClick={handlePrint} className="gap-2">
              <Printer className="size-4" />
              Print Receipt
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      {open &&
        typeof document !== 'undefined' &&
        createPortal(
          <div className={styles.printOnly} data-receipt-print-root>
            <ReceiptBody receiptData={receiptData} />
          </div>,
          document.body
        )}
    </>
  );
}