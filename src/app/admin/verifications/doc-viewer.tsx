"use client";
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { IconFileText, IconRotateClockwise, IconX, IconZoomIn, IconZoomOut } from "@tabler/icons-react";

type Size = { w: number; h: number };

/**
 * Document d'identité, selfie ou justificatif : vignette, puis agrandissement dans une fenêtre du site.
 * L'image garde toujours ses proportions (photos de téléphone en portrait comprises) :
 * elle est calculée pour tenir entière dans la zone, avec rotation par quart de tour et zoom à 100 %.
 */
export function DocViewer({ src, label }: { src: string; label: string }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [isFile, setIsFile] = useState(false); // PDF : pas d'aperçu image
  const [rot, setRot] = useState(0);
  const [zoom, setZoom] = useState(false);

  const open = () => {
    setRot(0);
    setZoom(false);
    dialog.current?.showModal();
  };

  return (
    <figure className="m-0 flex flex-col gap-2">
      <button
        type="button"
        onClick={open}
        aria-label={`Agrandir : ${label}`}
        className="group relative aspect-[4/3] w-full cursor-zoom-in overflow-hidden rounded-lg bg-band text-on-band"
      >
        {isFile ? (
          <span className="absolute inset-0 flex flex-col items-center justify-center gap-2 text-sm font-semibold">
            <IconFileText size={36} stroke={1.5} /> Document PDF
          </span>
        ) : (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={src}
            alt={label}
            loading="lazy"
            onError={() => setIsFile(true)}
            className="absolute inset-0 size-full object-contain p-2 transition-transform duration-300 ease-out group-hover:scale-[1.03]"
          />
        )}
      </button>
      <figcaption className="flex justify-between text-[13px]">
        <span className="font-semibold">{label}</span>
        <button type="button" onClick={open} className="font-semibold text-ink underline-offset-2 hover:underline">
          Agrandir
        </button>
      </figcaption>

      <dialog
        ref={dialog}
        aria-label={label}
        onClick={(e) => e.target === e.currentTarget && dialog.current?.close()}
        className="m-auto h-[min(94dvh,1100px)] w-[min(96vw,1280px)] max-w-none overflow-hidden rounded-lg border-0 bg-band p-0 text-on-band backdrop:bg-ink/80"
      >
        <div className="flex h-full flex-col">
          <div className="flex items-center justify-between gap-3 border-b border-on-band/15 px-4 py-2.5">
            <span className="min-w-0 truncate font-bold">{label}</span>
            <div className="flex items-center gap-1">
              {!isFile && (
                <>
                  <ToolButton label="Pivoter de 90°" onClick={() => setRot((r) => (r + 90) % 360)}>
                    <IconRotateClockwise size={21} stroke={1.75} />
                  </ToolButton>
                  <ToolButton label={zoom ? "Voir l'image entière" : "Zoomer à 100 %"} onClick={() => setZoom((z) => !z)} active={zoom}>
                    {zoom ? <IconZoomOut size={21} stroke={1.75} /> : <IconZoomIn size={21} stroke={1.75} />}
                  </ToolButton>
                  <span className="mx-1 h-6 w-px bg-on-band/15" />
                </>
              )}
              <ToolButton label="Fermer" onClick={() => dialog.current?.close()}>
                <IconX size={22} stroke={1.75} />
              </ToolButton>
            </div>
          </div>
          {isFile ? (
            <div className="min-h-0 flex-1 p-4">
              <iframe src={src} title={label} className="size-full rounded-md bg-surface" />
            </div>
          ) : (
            <Stage src={src} label={label} rot={rot} zoom={zoom} onToggle={() => setZoom((z) => !z)} />
          )}
        </div>
      </dialog>
    </figure>
  );
}

function ToolButton({ label, onClick, active, children }: { label: string; onClick: () => void; active?: boolean; children: React.ReactNode }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={label}
      title={label}
      aria-pressed={active}
      className={`grid size-10 place-items-center rounded-md transition-colors hover:bg-on-band/10 ${active ? "bg-on-band/10" : ""}`}
    >
      {children}
    </button>
  );
}

/** Zone d'affichage : l'image est dimensionnée en JS pour tenir entière (ou à 100 % en mode zoom), selon sa rotation. */
function Stage({ src, label, rot, zoom, onToggle }: { src: string; label: string; rot: number; zoom: boolean; onToggle: () => void }) {
  const box = useRef<HTMLDivElement>(null);
  const img = useRef<HTMLImageElement>(null);
  const [natural, setNatural] = useState<Size | null>(null);
  const [area, setArea] = useState<Size>({ w: 0, h: 0 });
  const pending = useRef<{ x: number; y: number } | null>(null);

  useLayoutEffect(() => {
    const el = box.current;
    if (!el) return;
    const ro = new ResizeObserver(([e]) => setArea({ w: e.contentRect.width, h: e.contentRect.height }));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  // Image déjà en cache avant l'hydratation : onLoad ne se déclenche pas.
  useEffect(() => {
    const i = img.current;
    if (i?.complete && i.naturalWidth) setNatural({ w: i.naturalWidth, h: i.naturalHeight });
  }, []);

  const PAD = 24;
  const turned = rot % 180 !== 0;
  let imgW = 0;
  let imgH = 0;
  let boxW = area.w;
  let boxH = area.h;
  if (natural && area.w > 0) {
    const bw = turned ? natural.h : natural.w; // encombrement après rotation
    const bh = turned ? natural.w : natural.h;
    const fit = Math.min((area.w - PAD * 2) / bw, (area.h - PAD * 2) / bh);
    // Zoom : taille réelle, ou au moins deux fois la taille ajustée si la photo est petite.
    const scale = zoom ? Math.max(1, fit * 2) : Math.min(fit, 4);
    imgW = natural.w * scale;
    imgH = natural.h * scale;
    boxW = Math.max(area.w, (turned ? imgH : imgW) + PAD * 2);
    boxH = Math.max(area.h, (turned ? imgW : imgH) + PAD * 2);
  }

  // Après un zoom, on recentre la vue sur le point cliqué.
  useEffect(() => {
    const el = box.current;
    const p = pending.current;
    if (!el || !p) return;
    pending.current = null;
    el.scrollLeft = p.x * el.scrollWidth - el.clientWidth / 2;
    el.scrollTop = p.y * el.scrollHeight - el.clientHeight / 2;
  }, [zoom, boxW, boxH]);

  const onClick = useCallback(
    (e: React.MouseEvent<HTMLDivElement>) => {
      const el = box.current;
      if (!el) return;
      const r = el.getBoundingClientRect();
      pending.current = zoom ? null : { x: (e.clientX - r.left + el.scrollLeft) / el.scrollWidth, y: (e.clientY - r.top + el.scrollTop) / el.scrollHeight };
      onToggle();
    },
    [zoom, onToggle],
  );

  return (
    <div ref={box} onClick={onClick} className={`relative min-h-0 flex-1 overflow-auto overscroll-contain ${zoom ? "cursor-zoom-out" : "cursor-zoom-in"}`}>
      <div className="relative" style={{ width: boxW, height: boxH }}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          ref={img}
          src={src}
          alt={label}
          draggable={false}
          onLoad={(e) => setNatural({ w: e.currentTarget.naturalWidth, h: e.currentTarget.naturalHeight })}
          className="absolute left-1/2 top-1/2 max-w-none select-none rounded-sm shadow-[0_10px_40px_rgba(0,0,0,.35)] transition-[transform,width,height] duration-300 ease-out"
          style={{
            width: imgW || undefined,
            height: imgH || undefined,
            opacity: natural ? 1 : 0,
            transform: `translate(-50%, -50%) rotate(${rot}deg)`,
          }}
        />
      </div>
    </div>
  );
}
