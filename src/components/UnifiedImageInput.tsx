import { useRef, useState, type ClipboardEvent, type DragEvent } from 'react';
import { ImagePlus, X } from 'lucide-react';
import { compressDishThumbnail } from '../lib/imageUpload';

interface UnifiedImageInputProps {
  label?: string;
  value?: string;
  onChange: (nextUrl: string) => void;
}

export function UnifiedImageInput({
  label = 'Photo (optional)',
  value = '',
  onChange,
}: UnifiedImageInputProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [dragging, setDragging] = useState(false);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  const handleFile = async (file: File) => {
    if (!file.type.startsWith('image/')) {
      setErr('Only image files (JPG, PNG, WebP) are supported.');
      return;
    }
    setErr(null);
    setBusy(true);
    try {
      const compressed = await compressDishThumbnail(file);
      onChange(compressed);
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'Could not process image.');
    } finally {
      setBusy(false);
    }
  };

  const handleDrop = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setDragging(false);
    const file = e.dataTransfer.files?.[0];
    if (file) {
      void handleFile(file);
      return;
    }
    const droppedUrl = e.dataTransfer.getData('text/uri-list') || e.dataTransfer.getData('text/plain');
    if (droppedUrl && /^https?:\/\//i.test(droppedUrl.trim())) {
      setErr(null);
      onChange(droppedUrl.trim());
    }
  };

  const handlePaste = (e: ClipboardEvent<HTMLInputElement>) => {
    const items = e.clipboardData?.items;
    if (items) {
      for (let i = 0; i < items.length; i++) {
        if (items[i].type.startsWith('image/')) {
          const blob = items[i].getAsFile();
          if (blob) {
            e.preventDefault();
            void handleFile(blob);
            return;
          }
        }
      }
    }
  };

  const cleanVal = value.trim();
  const isDataUrl = cleanVal.startsWith('data:image/');

  return (
    <div className="space-y-1">
      <label className="block text-[12.5px] font-medium text-[#424245]">
        {label}
      </label>

      <div
        onDragOver={(e) => {
          e.preventDefault();
          setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={handleDrop}
        className={`flex items-center gap-2 rounded-[10px] border p-1.5 transition-colors ${
          dragging
            ? 'border-[#0071e3] bg-[#0071e3]/[0.05]'
            : 'border-[#d2d2d7] bg-white focus-within:border-[#0071e3]'
        }`}
      >
        <button
          type="button"
          onClick={() => fileInputRef.current?.click()}
          aria-label="Choose or drop photo"
          className="relative flex h-[40px] w-[40px] shrink-0 items-center justify-center overflow-hidden rounded-[7px] border border-[#e5e5ea] bg-[#fafafc] text-[#6e6e73] hover:bg-[#f2f2f6] cursor-pointer"
        >
          {cleanVal ? (
            <img
              src={cleanVal}
              alt="Preview"
              loading="lazy"
              decoding="async"
              className="h-full w-full object-cover"
            />
          ) : (
            <ImagePlus className="h-4 w-4" aria-hidden="true" />
          )}
        </button>

        <input
          type="text"
          value={isDataUrl ? '' : cleanVal}
          onPaste={handlePaste}
          onChange={(e) => {
            setErr(null);
            onChange(e.target.value.trim());
          }}
          placeholder={
            busy
              ? 'Compressing...'
              : isDataUrl
                ? 'Photo attached (paste new or tap icon)'
                : 'Tap icon, drop, paste image or URL'
          }
          className="min-w-0 flex-1 bg-transparent px-1 text-[13.5px] text-[#1d1d1f] placeholder:text-[#8e8e93] focus:outline-none"
        />

        {cleanVal && (
          <button
            type="button"
            onClick={() => {
              setErr(null);
              onChange('');
            }}
            aria-label="Remove photo"
            className="flex h-[32px] w-[32px] shrink-0 items-center justify-center rounded-[7px] text-[#6e6e73] hover:bg-[#f2f2f6] hover:text-[#1d1d1f] cursor-pointer"
          >
            <X className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        )}

        <input
          ref={fileInputRef}
          type="file"
          accept="image/*"
          className="hidden"
          onChange={(e) => {
            const f = e.target.files?.[0];
            e.target.value = '';
            if (f) void handleFile(f);
          }}
        />
      </div>

      {err && <p className="text-[11.5px] text-[#d70015]">{err}</p>}
    </div>
  );
}
