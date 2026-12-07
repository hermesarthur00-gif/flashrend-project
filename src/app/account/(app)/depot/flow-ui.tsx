"use client";
import Link from "next/link";
import { IconChevronLeft } from "@tabler/icons-react";

/** Réduit les photos (2000 px, JPEG) pour rester sous la limite d'envoi. */
export async function prepare(file: File): Promise<File> {
  if (!file.type.startsWith("image/") || file.size < 1.5 * 1024 * 1024) return file;
  try {
    const bmp = await createImageBitmap(file);
    const scale = Math.min(1, 2000 / Math.max(bmp.width, bmp.height));
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(bmp.width * scale);
    canvas.height = Math.round(bmp.height * scale);
    canvas.getContext("2d")!.drawImage(bmp, 0, 0, canvas.width, canvas.height);
    const blob = await new Promise<Blob | null>((r) => canvas.toBlob(r, "image/jpeg", 0.85));
    return blob ? new File([blob], file.name.replace(/\.\w+$/, ".jpg"), { type: "image/jpeg" }) : file;
  } catch {
    return file;
  }
}

/** En-tête des étapes du dépôt. */
export function Head({ title, onBack, step }: { title: string; onBack?: () => void; step: number }) {
  const cls = "grid size-11 place-items-center rounded-md hover:bg-ink/8";
  return (
    <header className="flex h-14 items-center gap-2 px-2 lg:px-0">
      {onBack ? (
        <button type="button" onClick={onBack} aria-label="Retour" className={cls}>
          <IconChevronLeft size={22} stroke={1.75} />
        </button>
      ) : (
        <Link href="/account" aria-label="Retour" className={cls}>
          <IconChevronLeft size={22} stroke={1.75} />
        </Link>
      )}
      <h1 className="m-0 flex-1 text-center text-[17px] leading-6 font-bold lg:text-left lg:text-h2">{title}</h1>
      <span className="w-11 text-center text-[13px] font-bold text-ink-muted">{step}/3</span>
    </header>
  );
}

