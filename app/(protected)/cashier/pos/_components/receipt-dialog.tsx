'use client';

import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { Printer, CheckCircle2 } from 'lucide-react';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { ReceiptBody, type ReceiptData } from './receipt-body';

export type { ReceiptData };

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
  const [printRoot, setPrintRoot] = useState<HTMLElement | null>(null);

  useEffect(() => {
    setPrintRoot(document.getElementById('receipt-print-root'));
  }, []);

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
        printRoot &&
        createPortal(<ReceiptBody receiptData={receiptData} />, printRoot)}
    </>
  );
}