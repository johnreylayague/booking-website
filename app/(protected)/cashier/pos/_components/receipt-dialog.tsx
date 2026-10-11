'use client';

import { Printer, CheckCircle2 } from 'lucide-react';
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

export function ReceiptDialog({
  open,
  receiptData,
  onClose,
}: ReceiptDialogProps) {
  if (!receiptData) return null;

  const handlePrint = () => {
    const printArea = document.getElementById('printable-receipt-content');
    if (!printArea) {
      window.print();
      return;
    }

    const iframe = document.createElement('iframe');
    iframe.style.position = 'fixed';
    iframe.style.right = '0';
    iframe.style.bottom = '0';
    iframe.style.width = '0';
    iframe.style.height = '0';
    iframe.style.border = '0';
    document.body.appendChild(iframe);

    const doc = iframe.contentWindow?.document;
    if (!doc) {
      window.print();
      return;
    }

    // Collect all stylesheets and style tags from current document
    const headStyles = Array.from(
      document.querySelectorAll('link[rel="stylesheet"], style')
    )
      .map((el) => el.outerHTML)
      .join('\n');

    doc.open();
    doc.write(`
      <!DOCTYPE html>
      <html>
        <head>
          <title>Receipt - ${receiptData.referenceNumber}</title>
          ${headStyles}
          <style>
            @page {
              margin: 0;
              size: auto;
            }
            @media print {
              html, body {
                margin: 0 !important;
                padding: 0 !important;
                background: #ffffff !important;
                color: #000000 !important;
              }
            }
            * {
              -webkit-print-color-adjust: exact !important;
              print-color-adjust: exact !important;
              color-adjust: exact !important;
              box-sizing: border-box !important;
            }
            body {
              margin: 0 !important;
              padding: 4px 6px !important;
              background: #ffffff !important;
              color: #000000 !important;
              font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, "Liberation Mono", "Courier New", monospace !important;
              font-size: 12px !important;
              line-height: 1.25 !important;
            }
            /* Render strictly as POS thermal receipt on print */
            .printable-receipt {
              width: 100% !important;
              max-width: 100% !important;
              margin: 0 !important;
              padding: 0 !important;
              border: none !important;
              border-radius: 0 !important;
              box-shadow: none !important;
              background: #ffffff !important;
              color: #000000 !important;
            }
            .printable-receipt * {
              color: #000000 !important;
              border-color: #000000 !important;
              background-color: transparent !important;
              font-family: inherit !important;
            }
            .printable-receipt [class*="border-b"],
            .printable-receipt [class*="border-t"] {
              border-color: #000000 !important;
              border-style: dashed !important;
            }
            .printable-receipt .space-y-4 > * + * {
              margin-top: 6px !important;
            }
            .printable-receipt .space-y-1\\.5 > * + *,
            .printable-receipt .space-y-1 > * + * {
              margin-top: 3px !important;
            }
            .printable-receipt .pb-3 {
              padding-bottom: 6px !important;
            }
            .printable-receipt .pt-3 {
              padding-top: 6px !important;
            }
            .printable-receipt .p-5 {
              padding: 0 !important;
            }
          </style>
        </head>
        <body>
          <div class="printable-receipt">
            ${printArea.innerHTML}
          </div>
        </body>
      </html>
    `);
    doc.close();

    iframe.contentWindow?.focus();
    setTimeout(() => {
      iframe.contentWindow?.print();
      setTimeout(() => {
        document.body.removeChild(iframe);
      }, 1000);
    }, 300);
  };

  return (
    <Dialog open={open} onOpenChange={(v) => !v && onClose()}>
      <DialogContent className="sm:max-w-md max-h-[90vh] overflow-y-auto">
        <DialogHeader className="text-center sm:text-center">
          <div className="mx-auto mb-2 flex size-12 items-center justify-center rounded-full bg-emerald-100 dark:bg-emerald-950/50 text-emerald-600 dark:text-emerald-400">
            <CheckCircle2 className="size-7" />
          </div>
          <DialogTitle className="text-xl font-bold">
            Payment Confirmed
          </DialogTitle>
          <DialogDescription className="text-xs text-muted-foreground">
            Transaction completed successfully. A receipt preview is shown below.
          </DialogDescription>
        </DialogHeader>

        {/* Receipt Printable Area */}
        <div
          id="printable-receipt-content"
          className="printable-receipt rounded-lg border border-border bg-card p-5 text-sm shadow-sm space-y-4"
        >
          {/* Header / Venue Title */}
          <div className="text-center border-b border-dashed border-border pb-3 space-y-1">
            <h3 className="font-bold text-base tracking-tight uppercase">
              Official Receipt
            </h3>
            <p className="text-xs text-muted-foreground font-mono">
              Ref: <span className="font-semibold text-foreground">{receiptData.referenceNumber}</span>
            </p>
            <p className="text-[11px] text-muted-foreground">
              {receiptData.timestamp}
            </p>
          </div>

          {/* Customer Info */}
          <div className="space-y-1 text-xs border-b border-dashed border-border pb-3">
            <div className="flex justify-between">
              <span className="text-muted-foreground">Customer:</span>
              <span className="font-medium">{receiptData.customerName}</span>
            </div>
            {receiptData.customerPhone && (
              <div className="flex justify-between">
                <span className="text-muted-foreground">Phone:</span>
                <span className="font-medium font-mono">
                  {receiptData.customerPhone}
                </span>
              </div>
            )}
          </div>

          {/* Booking Details */}
          <div className="space-y-1.5 text-xs border-b border-dashed border-border pb-3">
            <div className="flex justify-between font-medium">
              <span>Court:</span>
              <span>{receiptData.courtName}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-muted-foreground">Date:</span>
              <span className="font-mono">{receiptData.date}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-muted-foreground">Time Slot:</span>
              <span className="font-mono">
                {receiptData.startTime} - {receiptData.endTime}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-muted-foreground">Duration:</span>
              <span className="font-mono">
                {receiptData.duration} {receiptData.duration === 1 ? 'hour' : 'hours'}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-muted-foreground">Rate/hr:</span>
              <span className="font-mono">
                {formatPeso(receiptData.ratePerHour)}
              </span>
            </div>
          </div>

          {/* Payment & Amount Summary */}
          <div className="space-y-1.5 text-xs">
            <div className="flex justify-between text-base font-bold pt-1">
              <span>TOTAL PAID</span>
              <span className="font-mono">{formatPeso(receiptData.total)}</span>
            </div>

            <div className="flex justify-between pt-2">
              <span className="text-muted-foreground">Payment Method:</span>
              <span className="font-medium">
                {PAYMENT_METHOD_LABELS[receiptData.paymentMethod]}
              </span>
            </div>

            {receiptData.paymentMethod === 'CASH' && (
              <>
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Cash Tendered:</span>
                  <span className="font-mono">
                    {formatPeso(receiptData.cashTendered ?? receiptData.total)}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Change:</span>
                  <span className="font-mono">
                    {formatPeso(receiptData.cashChange ?? 0)}
                  </span>
                </div>
              </>
            )}

            {receiptData.paymentMethod !== 'CASH' && receiptData.paymentReference && (
              <div className="flex justify-between">
                <span className="text-muted-foreground">Ref No:</span>
                <span className="font-mono font-medium">
                  {receiptData.paymentReference}
                </span>
              </div>
            )}
          </div>

          <div className="text-center pt-3 border-t border-dashed border-border text-[11px] text-muted-foreground">
            Thank you for your booking!
          </div>
        </div>

        {/* Modal Footer Actions */}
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
  );
}
