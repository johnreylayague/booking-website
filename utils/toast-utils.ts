import { toast } from 'sonner';
import type { ExternalToast } from 'sonner';

const defaultSuccessOptions: ExternalToast = {
  position: 'top-right',
  richColors: true,
  duration: 4000,
  closeButton: true,
  className: 'bg-green-600 border-green-600 text-white',
};

const defaultErrorOptions: ExternalToast = {
  position: 'top-right',
  richColors: true,
  duration: 4000,
  closeButton: true,
  className: 'bg-red-600 border-red-600 text-white',
};

export function showSuccessToast(
  message: string,
  options?: ExternalToast
) {
  toast.success(message, { ...defaultSuccessOptions, ...options });
}

export function showErrorToast(
  message: string,
  options?: ExternalToast
) {
  toast.error(message, { ...defaultErrorOptions, ...options });
}

export function showFormError(message: string) {
  toast.error(message, { ...defaultErrorOptions });
}

export function showDeleteSuccess(courtName: string) {
  toast.success(`Court ${courtName} deleted`, {
    position: 'top-right',
    richColors: true,
    duration: 4000,
    closeButton: true,
    className: 'bg-green-600 border-green-600 text-white',
  });
}

export function showEditSuccess(courtName: string) {
  toast.success(`Court ${courtName} updated`, {
    position: 'top-right',
    richColors: true,
    duration: 4000,
    closeButton: true,
    className: 'bg-green-600 border-green-600 text-white',
  });
}

export function showVenueDeleteSuccess(venueName: string) {
  toast.success(`Venue ${venueName} deleted`, {
    position: 'top-right',
    richColors: true,
    duration: 4000,
    closeButton: true,
    className: 'bg-green-600 border-green-600 text-white',
  });
}

export function showVenueEditSuccess(venueName: string) {
  toast.success(`Venue ${venueName} updated`, {
    position: 'top-right',
    richColors: true,
    duration: 4000,
    closeButton: true,
    className: 'bg-green-600 border-green-600 text-white',
  });
}

export function showSportTypeDeleteSuccess(sportTypeName: string) {
  toast.success(`Sport type ${sportTypeName} deleted`, {
    position: 'top-right',
    richColors: true,
    duration: 4000,
    closeButton: true,
    className: 'bg-green-600 border-green-600 text-white',
  });
}

export function showSportTypeEditSuccess(sportTypeName: string) {
  toast.success(`Sport type ${sportTypeName} updated`, {
    position: 'top-right',
    richColors: true,
    duration: 4000,
    closeButton: true,
    className: 'bg-green-600 border-green-600 text-white',
  });
}
