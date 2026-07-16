import { toast } from 'sonner';

export function showFormError(message: string) {
  toast.error(message, {
    position: 'top-right',
    richColors: true,
    duration: Infinity,
    closeButton: true,
    className: 'bg-red-600 border-red-600 text-white',
  });
}

export function showDeleteSuccess(courtName: string) {
  toast.success(`Court ${courtName} deleted`, {
    position: 'top-right',
    richColors: true,
    duration: Infinity,
    closeButton: true,
    className: 'bg-green-600 border-green-600 text-white',
  });
}

export function showEditSuccess(courtName: string) {
  toast.success(`Court ${courtName} updated`, {
    position: 'top-right',
    richColors: true,
    duration: Infinity,
    closeButton: true,
    className: 'bg-green-600 border-green-600 text-white',
  });
}
