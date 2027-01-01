import { useState } from 'react';
import { Download, Minus, Plus, RotateCcw, ShieldCheck, X } from 'lucide-react';

interface ImageZoomModalProps {
  imageUrl: string;
  title?: string;
  subtitle?: string;
  onClose: () => void;
}

export function ImageZoomModal({ imageUrl, title, subtitle, onClose }: ImageZoomModalProps) {
  const [zoom, setZoom] = useState(1);

  return (
    <div
      className="fixed inset-0 z-50 flex flex-col bg-black/92 backdrop-blur-md p-4 sm:p-6"
      role="dialog"
      aria-modal="true"
      aria-label={title || 'High resolution couture preview'}
    >
      {/* Top Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-white/10">
        <div className="min-w-0">
          <p className="font-editorial text-lg font-semibold text-[#FBF7F0] truncate">
            {title || 'MIRÉVA AI Couture Output'}
          </p>
          {subtitle && <p className="text-xs text-[#9C9386] truncate">{subtitle}</p>}
        </div>

        <div className="flex items-center gap-2">
          <div className="inline-flex items-center rounded-xl border border-white/15 bg-[#121216] p-1">
            <button
              type="button"
              onClick={() => setZoom((z) => Math.max(1, Number((z - 0.5).toFixed(1))))}
              className="rounded-lg p-1.5 text-[#E4D7C3] hover:bg-white/10 cursor-pointer"
              aria-label="Zoom out"
            >
              <Minus className="h-4 w-4" />
            </button>
            <span className="px-2.5 text-xs font-mono text-[#F0D9A7]">{Math.round(zoom * 100)}%</span>
            <button
              type="button"
              onClick={() => setZoom((z) => Math.min(3, Number((z + 0.5).toFixed(1))))}
              className="rounded-lg p-1.5 text-[#E4D7C3] hover:bg-white/10 cursor-pointer"
              aria-label="Zoom in"
            >
              <Plus className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={() => setZoom(1)}
              className="rounded-lg p-1.5 text-[#9C9386] hover:bg-white/10 hover:text-white cursor-pointer"
              aria-label="Reset zoom"
            >
              <RotateCcw className="h-3.5 w-3.5" />
            </button>
          </div>

          <a
            href={imageUrl}
            download="mireva-ai-couture-look.png"
            className="btn-gold inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs"
          >
            <Download className="h-3.5 w-3.5" />
            <span>Download</span>
          </a>

          <button
            type="button"
            onClick={onClose}
            className="rounded-xl border border-white/15 bg-[#121216] p-2 text-[#E4D7C3] hover:bg-white/10 cursor-pointer"
            aria-label="Close zoom preview"
          >
            <X className="h-5 w-5" />
          </button>
        </div>
      </div>

      {/* Scrollable / Zoomable Canvas */}
      <div className="flex-1 overflow-auto flex items-center justify-center py-4">
        <img
          src={imageUrl}
          alt={title || 'MIRÉVA AI Preview'}
          style={{ transform: `scale(${zoom})`, transformOrigin: 'center center' }}
          className="max-h-[78vh] max-w-full rounded-2xl border border-[#D4AE60]/25 shadow-2xl transition-transform duration-200 select-none"
        />
      </div>

      {/* Privacy footer */}
      <div className="pt-3 border-t border-white/10 flex items-center justify-center gap-2 text-[11px] text-[#9C9386]">
        <ShieldCheck className="h-3.5 w-3.5 text-[#D4AE60]" />
        <span>Private RLS Storage · Signed URL expires automatically · Never shared publicly without your action</span>
      </div>
    </div>
  );
}
