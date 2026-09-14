'use client';

import { useState, useRef, useCallback } from 'react';
import { X, Plus } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { showErrorToast } from '@/utils/toast-utils';
import { MAX_FILE_SIZE, MAX_FILE_SIZE_LABEL } from '@/constants/upload';
import { uploadToCloudinary } from '@/lib/client/cloudinary-upload';

interface ImageUploadFieldProps {
  /** Hidden input name for existingImages (kept URLs). Value is JSON-stringified string[]. */
  name: string;
  defaultUrls?: string[];
  maxFiles?: number;
  /** Called with (keptUrls, newUrls) whenever the selection changes. Parent merges into form data. */
  onChange?: (keptUrls: string[], newUrls: string[]) => void;
}

export function ImageUploadField({
  name,
  defaultUrls = [],
  maxFiles = 8,
  onChange,
}: ImageUploadFieldProps) {
  const [existingUrls, _setExistingUrls] = useState<string[]>(defaultUrls);
  const [newUrls, _setNewUrls] = useState<string[]>([]);
  const [uploading, setUploading] = useState(false);

  const existingUrlsRef = useRef(existingUrls);
  const newUrlsRef = useRef(newUrls);
  existingUrlsRef.current = existingUrls;
  newUrlsRef.current = newUrls;

  const notify = useCallback(() => {
    onChange?.(existingUrlsRef.current, newUrlsRef.current);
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

  const setNewUrls = (updater: string[] | ((prev: string[]) => string[])) => {
    _setNewUrls((prev) => {
      const next = typeof updater === 'function' ? updater(prev) : updater;
      newUrlsRef.current = next;
      return next;
    });
    notify();
  };

  const fileInputRef = useRef<HTMLInputElement>(null);

  const removeExisting = (url: string) => {
    setExistingUrls((prev) => prev.filter((u) => u !== url));
  };

  const removeNew = (url: string) => {
    setNewUrls((prev) => prev.filter((u) => u !== url));
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files ?? []);
    if (files.length === 0) return;

    const totalAfter = existingUrls.length + newUrls.length + files.length;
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
      setUploading(true);
      const uploaded: string[] = [];
      for (const file of valid) {
        try {
          const url = await uploadToCloudinary(file);
          uploaded.push(url);
        } catch (err) {
          showErrorToast(
            err instanceof Error ? err.message : `Failed to upload ${file.name}`
          );
        }
      }
      if (uploaded.length > 0) {
        setNewUrls((prev) => [...prev, ...uploaded]);
      }
      setUploading(false);
    }

    e.target.value = '';
  };

  const triggerPick = () => {
    fileInputRef.current?.click();
  };

  const totalCount = existingUrls.length + newUrls.length;
  const atMax = totalCount >= maxFiles;

  return (
    <div id={`image-upload-${name}`} className="space-y-2">
      <div className="flex items-center gap-2">
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={triggerPick}
          disabled={atMax || uploading}
        >
          <Plus className="size-4 mr-1" />
          {uploading ? 'Uploading…' : 'Add Images'}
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

      {existingUrls.length > 0 && (
        <div className="flex flex-wrap gap-2">
          {existingUrls.map((url) => (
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

      {newUrls.length > 0 && (
        <div className="flex flex-wrap gap-2">
          {newUrls.map((url) => (
            <div
              key={url}
              className="relative group w-20 h-20 rounded-lg overflow-hidden border bg-muted"
            >
              <img src={url} alt="" className="w-full h-full object-cover" />
              <button
                type="button"
                onClick={() => removeNew(url)}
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
          No images yet. Click &ldquo;Add Images&rdquo; to upload.
        </p>
      )}
    </div>
  );
}
