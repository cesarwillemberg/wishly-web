"use client";

import { useEffect, useState } from "react";
import Cropper from "react-easy-crop";

import { Modal } from "@/components/ui/modal";
import { Button } from "@/components/ui/button";
import { cropToAvatar, type PixelArea } from "@/lib/crop-image";

/** Square crop for the profile photo. The parent mounts it only while a file is chosen. */
export function AvatarCropper({
  file,
  open = true,
  onCancel,
  onSave,
  onExited,
}: {
  file: File;
  open?: boolean;
  onExited?: () => void;
  onCancel: () => void;
  onSave: (photo: Blob) => Promise<void>;
}) {
  const [src, setSrc] = useState<string | null>(null);
  const [crop, setCrop] = useState({ x: 0, y: 0 });
  const [zoom, setZoom] = useState(1);
  const [area, setArea] = useState<PixelArea | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const reader = new FileReader();
    reader.onload = () => setSrc(typeof reader.result === "string" ? reader.result : null);
    reader.onerror = () => setError("Não foi possível abrir essa imagem.");
    reader.readAsDataURL(file);
    return () => reader.abort();
  }, [file]);

  async function save() {
    if (!src || !area) return;
    setBusy(true);
    setError(null);
    try {
      await onSave(await cropToAvatar(src, area));
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Não foi possível salvar a foto.");
      setBusy(false);
    }
  }

  return (
    <Modal
      open={open}
      title="Recortar foto"
      onClose={busy ? () => {} : onCancel}
      onExited={onExited}
    >
      <h2 className="font-display text-2xl font-semibold">Recortar foto</h2>
      <div className="relative mt-4 h-72 w-full overflow-hidden rounded-2xl bg-surface">
        {src ? (
          <Cropper
            image={src}
            crop={crop}
            zoom={zoom}
            aspect={1}
            cropShape="round"
            showGrid={false}
            onCropChange={setCrop}
            onZoomChange={setZoom}
            onCropComplete={(_, pixels) => setArea(pixels)}
          />
        ) : null}
      </div>
      <label className="mt-4 block text-sm font-semibold text-muted" htmlFor="avatar-zoom">
        Ampliar
      </label>
      <input
        id="avatar-zoom"
        type="range"
        min={1}
        max={3}
        step={0.05}
        value={zoom}
        onChange={(event) => setZoom(Number(event.target.value))}
        className="mt-1 w-full accent-accent"
      />
      <p className="mt-3 min-h-6 text-sm text-danger" role="alert">
        {error}
      </p>
      <div className="mt-2 flex justify-end gap-2">
        <Button variant="outline" disabled={busy} onClick={onCancel}>
          Cancelar
        </Button>
        <Button disabled={busy || !src || !area} onClick={() => void save()}>
          {busy ? "Salvando…" : "Salvar foto"}
        </Button>
      </div>
    </Modal>
  );
}
