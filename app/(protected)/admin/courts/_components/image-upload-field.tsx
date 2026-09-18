'use client';

import { useState, useRef, useEffect } from 'react';
import { X, Plus } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { showErrorToast } from '@/utils/toast-utils';
import { MAX_FILE_SIZE, MAX_FILE_SIZE_LABEL } from '@/constants/upload';

interface ImageUploadFieldProps {
  name: string;
  defaultUrls?: string[];
  maxFiles?: number;
  /**
   * Called with (keptUrls, newFiles) whenever the selection changes.
   * - keptUrls: existing URLs that have NOT been removed (string[]).
   * - newFiles: newly picked files, NOT yet uploaded (File[]).
   * The parent uploads newFiles to Cloudinary at form submit time.
   */
  onChange?: (keptUrls: string[], newFiles: File[]) => void;
}

export function ImageUploadField({
  name,
  defaultUrls = [],
  maxFiles = 8,
  onChange,
}: ImageUploadFieldProps) {
  const [existingUrls] = useState<string[]>(defaultUrls);
  const [removedUrls, setRemovedUrls] = useState<string[]>([]);
  const [newFiles, setNewFiles] = useState<File[]>([]);
  const [newFilePreviews, setNewFilePreviews] = useState<string[]>([]);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Mirror onChange without putting it in the effect dep array — parents
  // typically pass a fresh closure each render. Update via effect so the
  // assignment happens after commit, not during render.
  const onChangeRef = useRef(onChange);
  useEffect(() => {
    onChangeRef.current = onChange;
  });

  // Notify parent whenever the kept/new lists change.
  useEffect(() => {
    const kept = existingUrls.filter((u) => !removedUrls.includes(u));
    onChangeRef.current?.(kept, newFiles);
  }, [existingUrls, removedUrls, newFiles]);

  // Revoke Blob URLs on unmount so we don't leak memory.
  useEffect(() => {
    return () => {
      newFilePreviews.forEach((url) => URL.revokeObjectURL(url));
    };
    // Only on unmount — we manage per-file revocation in removeNew.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const keptUrls = existingUrls.filter((u) => !removedUrls.includes(u));

  const removeExisting = (url: string) => {
    setRemovedUrls((prev) => (prev.includes(url) ? prev : [...prev, url]));
  };

  const removeNew = (index: number) => {
    setNewFiles((prev) => prev.filter((_, i) => i !== index));
    setNewFilePreviews((prev) => {
      const removed = prev[index];
      if (removed) URL.revokeObjectURL(removed);
      return prev.filter((_, i) => i !== index);
    });
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files ?? []);
    if (files.length === 0) return;

    const totalAfter = keptUrls.length + newFiles.length + files.length;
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

    invalid.forEach((msg) => showErrorToast(msg));

    if (valid.length > 0) {
      const previews = valid.map((file) => URL.createObjectURL(file));
      setNewFiles((prev) => [...prev, ...valid]);
      setNewFilePreviews((prev) => [...prev, ...previews]);
    }

    e.target.value = '';
  };

  const triggerPick = () => {
    fileInputRef.current?.click();
  };

  const totalCount = keptUrls.length + newFiles.length;
  const atMax = totalCount >= maxFiles;

  return (
    <div id={`image-upload-${name}`} className="space-y-2">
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

      <input
        type="file"
        ref={fileInputRef}
        multiple
        accept="image/*"
        className="hidden"
        onChange={handleFileChange}
      />

      {keptUrls.length > 0 && (
        <div className="flex flex-wrap gap-2">
          {keptUrls.map((url) => (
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
          ))}
        </div>
      )}

      {newFiles.length > 0 && (
        <div className="flex flex-wrap gap-2">
          {newFilePreviews.map((url, idx) => (
            <div
              key={url}
              className="relative group w-20 h-20 rounded-lg overflow-hidden border bg-muted"
            >
              <img src={url} alt="" className="w-full h-full object-cover" />
              <button
                type="button"
                onClick={() => removeNew(idx)}
                className="absolute top-0.5 right-0.5 rounded-full bg-black/60 text-white p-0.5 opacity-0 group-hover:opacity-100 transition-opacity"
                aria-label="Remove image"
              >
                <X className="size-3" />
              </button>
            </div>
          ))}
        </div>
      )}

      {totalCount === 0 && (
        <p className="text-xs text-muted-foreground">
          No images yet. Click &ldquo;Add Images&rdquo; to pick files.
        </p>
      )}
      <p className="text-xs text-muted-foreground">
        JPEG, PNG, WEBP only. Max {MAX_FILE_SIZE_LABEL} per file. Up to{' '}
        {maxFiles} images.
      </p>
    </div>
  );
}
