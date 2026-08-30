'use client';

import { useState, useRef, useCallback } from 'react';
import { X, ImageIcon, Plus } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { showErrorToast } from '@/utils/toast-utils';
import { MAX_FILE_SIZE, MAX_FILE_SIZE_LABEL } from '@/constants/upload';

interface ImageUploadFieldProps {
  /** Hidden input name for existingImages (kept URLs). Value is JSON-stringified string[]. */
  name: string;
  defaultUrls?: string[];
  maxFiles?: number;
  /** Called with (keptUrls, newFiles) whenever the selection changes. Parent uses these in onSubmit. */
  onChange?: (keptUrls: string[], newFiles: File[]) => void;
}

export function ImageUploadField({
  name,
  defaultUrls = [],
  maxFiles = 8,
  onChange,
}: ImageUploadFieldProps) {
  const [existingUrls, _setExistingUrls] = useState<string[]>(defaultUrls);
  const [newFiles, _setNewFiles] = useState<File[]>([]);
  const [previews, setPreviews] = useState<Record<number, string>>({});

  // Keep refs in sync with state so onChange always gets the latest values
  const existingUrlsRef = useRef(existingUrls);
  const newFilesRef = useRef(newFiles);
  existingUrlsRef.current = existingUrls;
  newFilesRef.current = newFiles;

  const notify = useCallback(() => {
    onChange?.(existingUrlsRef.current, newFilesRef.current);
  }, [onChange]);

  const setExistingUrls = (
    updater: string[] | ((prev: string[]) => string[])
  ) => {
    _setExistingUrls((prev) => {
      const next = typeof updater === 'function' ? updater(prev) : updater;
      existingUrlsRef.current = next;
      return next;
    });
    notify();
  };

  const setNewFiles = (updater: File[] | ((prev: File[]) => File[])) => {
    _setNewFiles((prev) => {
      const next = typeof updater === 'function' ? updater(prev) : updater;
      newFilesRef.current = next;
      return next;
    });
    notify();
  };

  const fileInputRef = useRef<HTMLInputElement>(null);

  const removeExisting = (url: string) => {
    setExistingUrls((prev) => prev.filter((u) => u !== url));
  };

  const removeNew = (index: number) => {
    setNewFiles((prev) => {
      const next = [...prev];
      URL.revokeObjectURL(previews[index]);
      next.splice(index, 1);
      setPreviews((p) => {
        const updated = { ...p };
        delete updated[index];
        return updated;
      });
      return next;
    });
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files ?? []);
    if (files.length === 0) return;

    const totalAfter = existingUrls.length + newFiles.length + files.length;
    if (totalAfter > maxFiles) {
      showErrorToast(`Maximum ${maxFiles} images allowed.`);
      e.target.value = '';
      return;
    }

    const invalid: string[] = [];
    const valid: File[] = [];

    for (const file of files) {
      if (!file.type.startsWith('image/')) {
        invalid.push(`${file.name} is not an image.`);
      } else if (file.size > MAX_FILE_SIZE) {
        invalid.push(`${file.name} exceeds the ${MAX_FILE_SIZE_LABEL} limit.`);
      } else {
        valid.push(file);
      }
    }

    if (invalid.length > 0) {
      invalid.forEach((msg) => showErrorToast(msg));
    }

    if (valid.length > 0) {
      setNewFiles((prev) => {
        const next = [...prev, ...valid];
        const startIndex = prev.length;
        const newPreviews: Record<number, string> = {};
        valid.forEach((file, i) => {
          newPreviews[startIndex + i] = URL.createObjectURL(file);
        });
        setPreviews((p) => ({ ...p, ...newPreviews }));
        return next;
      });
    }

    e.target.value = '';
  };

  const triggerPick = () => {
    fileInputRef.current?.click();
  };

  const totalCount = existingUrls.length + newFiles.length;
  const atMax = totalCount >= maxFiles;

  return (
    <div id={`image-upload-${name}`} className="space-y-2">
      {/* Pick button */}
      <div className="flex items-center gap-2">
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={triggerPick}
          disabled={atMax}
        >
          <Plus className="size-4 mr-1" />
          Add Images
        </Button>
        <span className="text-xs text-muted-foreground">
          {totalCount} / {maxFiles} images
          {atMax && ' (max reached)'}
        </span>
      </div>

      {/* Hidden inputs */}
      {/* existingImages: one input per kept URL — server reads formData.getAll('existingImages') */}
      {existingUrls.map((url) => {
        return (
          <input key={url} type="hidden" name="existingImages" value={url} />
        );
      })}
      {/* images: the actual <input type=file> — state-driven via onChange; no name attr to avoid RHF field capture */}
      <input
        type="file"
        ref={fileInputRef}
        multiple
        accept="image/*"
        className="hidden"
        onChange={handleFileChange}
      />

      {/* Existing URL thumbnails */}
      {existingUrls.length > 0 && (
        <div className="flex flex-wrap gap-2">
          {existingUrls.map((url) => {
            return (
              <div
                key={url}
                className="relative group w-20 h-20 rounded-lg overflow-hidden border bg-muted"
              >
                <img
                  src={url}
                  alt=""
                  className="w-full h-full object-cover"
                  onError={(e) => {
                    (e.target as HTMLImageElement).src = '/file.svg';
                  }}
                />
                <button
                  type="button"
                  onClick={() => removeExisting(url)}
                  className="absolute top-0.5 right-0.5 rounded-full bg-black/60 text-white p-0.5 opacity-0 group-hover:opacity-100 transition-opacity"
                  aria-label="Remove image"
                >
                  <X className="size-3" />
                </button>
              </div>
            );
          })}
        </div>
      )}

      {/* New file preview thumbnails */}
      {newFiles.length > 0 && (
        <div className="flex flex-wrap gap-2">
          {newFiles.map((file, i) => {
            return (
              <div
                key={i}
                className="relative group w-20 h-20 rounded-lg overflow-hidden border bg-muted"
              >
                {previews[i] ? (
                  <img
                    src={previews[i]}
                    alt={file.name}
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <div className="flex items-center justify-center w-full h-full">
                    <ImageIcon className="size-6 text-muted-foreground" />
                  </div>
                )}
                <button
                  type="button"
                  onClick={() => removeNew(i)}
                  className="absolute top-0.5 right-0.5 rounded-full bg-black/60 text-white p-0.5 opacity-0 group-hover:opacity-100 transition-opacity"
                  aria-label="Remove image"
                >
                  <X className="size-3" />
                </button>
              </div>
            );
          })}
        </div>
      )}

      {totalCount === 0 && (
        <p className="text-xs text-muted-foreground">
          No images yet. Click &ldquo;Add Images&rdquo; to upload.
        </p>
      )}
    </div>
  );
}
