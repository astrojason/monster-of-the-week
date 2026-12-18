"use client";

import { ErrorToast } from "@/components/ErrorToast";
import { useState, useRef } from "react";
import { doc, updateDoc } from "firebase/firestore";
import { db } from "@/lib/firebase";
import { Camera, Loader2, Upload, X } from "lucide-react";
import { errorMessage } from "@/lib/errors";
import { portraitDataUrl } from "@/lib/imageData";
import { showToast } from "@/lib/toast";
import { BusyOverlay } from "./BusyOverlay";

function PreviewDialog({
  preview,
  hasImage,
  saving,
  error,
  onSave,
  onCancel,
}: {
  preview: string;
  hasImage: boolean;
  saving: boolean;
  error: string;
  onSave: () => void;
  onCancel: () => void;
}) {
  return (
    <div className="fixed inset-0 bg-black/70 flex items-center justify-center z-50 p-4">
      <div className="bg-surface border border-border rounded-lg p-6 max-w-sm w-full">
        <div className="flex items-center justify-between mb-4">
          <h3 className="font-semibold">Upload Hunter Image</h3>
          <button onClick={onCancel} className="text-muted hover:text-foreground">
            <X className="w-4 h-4" />
          </button>
        </div>
        <div className="mb-4 rounded-lg overflow-hidden aspect-square">
          <img src={preview} alt="Preview" className="w-full h-full object-cover" />
        </div>
        <ErrorToast error={error} />
        {hasImage && <p className="text-sm text-warning mb-3">This permanently replaces the current portrait.</p>}
        <button
          onClick={onSave}
          disabled={saving}
          className="w-full flex items-center justify-center gap-2 bg-accent hover:bg-accent-hover text-white rounded-md py-2 text-sm font-medium transition-colors disabled:opacity-50"
        >
          {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Upload className="w-4 h-4" />}
          {saving ? "Saving..." : hasImage ? "Replace Image" : "Save Image"}
        </button>
      </div>
    </div>
  );
}

interface ImageUploadProps {
  hunterId: string;
  hasImage?: boolean;
  onUploaded: (dataUrl: string) => void;
}

export function ImageUpload({ hunterId, hasImage = false, onUploaded }: ImageUploadProps) {
  const [preview, setPreview] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [processing, setProcessing] = useState(false);
  const [error, setError] = useState("");
  const fileRef = useRef<HTMLInputElement>(null);

  const handleFileSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setProcessing(true);
    setError("");
    try {
      setPreview(await portraitDataUrl(file));
    } catch (err) {
      setError(`Failed to process image: ${errorMessage(err)}`);
    } finally {
      setProcessing(false);
    }
    if (fileRef.current) fileRef.current.value = "";
  };

  const handleUpload = async () => {
    if (!preview) return;
    setSaving(true);
    setError("");
    try {
      await updateDoc(doc(db, "hunters", hunterId), { imageData: preview });
      onUploaded(preview);
      setPreview(null);
      showToast("Image saved");
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  return (
    <>
      <button
        type="button"
        onClick={() => fileRef.current?.click()}
        className="absolute bottom-2 right-2 bg-surface/80 hover:bg-surface border border-border rounded-full p-1.5 transition-colors"
      >
        <Camera className="w-4 h-4" />
      </button>
      {processing && <BusyOverlay label="Processing image…" />}
      {!preview && <ErrorToast error={error} />}
      <input
        ref={fileRef}
        type="file"
        accept="image/jpeg,image/png,image/webp"
        onChange={handleFileSelect}
        className="hidden"
      />
      {preview && (
        <PreviewDialog
          preview={preview}
          hasImage={hasImage}
          saving={saving}
          error={error}
          onSave={handleUpload}
          onCancel={() => setPreview(null)}
        />
      )}
    </>
  );
}
