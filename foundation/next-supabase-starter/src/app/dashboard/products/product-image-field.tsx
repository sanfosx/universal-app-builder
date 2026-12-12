"use client";

import { useState, useTransition } from "react";
import Image from "next/image";
import { createClient } from "@/lib/supabase/client";

const allowed = ["image/jpeg", "image/png", "image/webp", "image/avif"];

export function ProductImageField({ organizationId, defaultValue = "", bucket = "product-images" }: { organizationId: string; defaultValue?: string; bucket?: "product-images" | "service-images" }) {
  const [url, setUrl] = useState(defaultValue);
  const [message, setMessage] = useState("");
  const [pending, startTransition] = useTransition();

  function upload(file?: File) {
    if (!file) return;
    if (!allowed.includes(file.type) || file.size > 5 * 1024 * 1024) {
      setMessage("Usá JPG, PNG, WEBP o AVIF de hasta 5 MB.");
      return;
    }
    startTransition(async () => {
      setMessage("Subiendo imagen…");
      const extension = file.type.split("/")[1]?.replace("jpeg", "jpg") ?? "jpg";
      const path = `${organizationId}/${crypto.randomUUID()}.${extension}`;
      const supabase = createClient();
      const { error } = await supabase.storage.from(bucket).upload(path, file, {
        cacheControl: "31536000",
        contentType: file.type,
        upsert: false,
      });
      if (error) {
        setMessage("No se pudo subir la imagen. Verificá tus permisos.");
        return;
      }
      const { data } = supabase.storage.from("product-images").getPublicUrl(path);
      setUrl(data.publicUrl);
      setMessage("Imagen cargada.");
    });
  }

  return (
    <div className="grid gap-2 md:col-span-2">
      <label className="grid gap-1 text-sm font-medium">
        Imagen del producto
        <input type="url" name="imageUrl" value={url} onChange={(event) => setUrl(event.target.value)} maxLength={2048} placeholder="https://... o cargá un archivo" className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm" />
      </label>
      <div className="flex flex-wrap items-center gap-3">
        <input type="file" accept={allowed.join(",")} disabled={pending} onChange={(event) => upload(event.target.files?.[0])} className="max-w-full text-sm" />
        {url && <button type="button" onClick={() => setUrl("")} className="text-sm text-red-700 underline">Quitar imagen</button>}
        {pending && <span className="text-sm text-slate-500">Procesando…</span>}
      </div>
      {message && <p aria-live="polite" className="text-xs text-slate-500">{message}</p>}
      {url && <Image src={url} alt="Vista previa del producto" width={96} height={96} unoptimized className="h-24 w-24 rounded-lg border border-slate-200 object-cover" />}
    </div>
  );
}
