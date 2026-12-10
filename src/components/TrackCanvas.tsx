import { useEffect, useRef, useState } from 'react';
import type { Track } from '../types';
import { fitView, renderTrack } from '../lib/draw';

interface Props {
  track: Track;
}

interface View {
  scale: number;
  ox: number;
  oy: number;
}

export default function TrackCanvas({ track }: Props) {
  const wrapRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const viewRef = useRef<View>({ scale: 10, ox: 0, oy: 0 });
  const fittedForRef = useRef<string | null>(null);
  const [, forceRender] = useState(0);

  // указатели для pan/pinch
  const pointersRef = useRef(new Map<number, { x: number; y: number }>());
  const pinchRef = useRef<{ dist: number; cx: number; cy: number } | null>(null);

  const draw = () => {
    const canvas = canvasRef.current;
    const wrap = wrapRef.current;
    if (!canvas || !wrap) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2.5);
    const w = wrap.clientWidth;
    const h = wrap.clientHeight;
    if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) {
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
    }
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    renderTrack(ctx, track, viewRef.current, w, h);
  };

  const fit = () => {
    const wrap = wrapRef.current;
    if (!wrap) return;
    viewRef.current = fitView(track, wrap.clientWidth, wrap.clientHeight);
    draw();
  };

  useEffect(() => {
    // при смене трассы — подгоняем вид
    if (fittedForRef.current !== track.id) {
      fittedForRef.current = track.id;
      fit();
    } else {
      draw();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [track]);

  useEffect(() => {
    const wrap = wrapRef.current;
    if (!wrap) return;
    const ro = new ResizeObserver(() => {
      draw();
      forceRender((n) => n + 1);
    });
    ro.observe(wrap);
    fit();
    return () => ro.disconnect();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  /* ------------------------- Pan / Zoom --------------------------- */

  const zoomAt = (factor: number, px: number, py: number) => {
    const v = viewRef.current;
    const newScale = Math.max(2, Math.min(400, v.scale * factor));
    const k = newScale / v.scale;
    v.ox = px - (px - v.ox) * k;
    v.oy = py - (py - v.oy) * k;
    v.scale = newScale;
    draw();
  };

  const onPointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    (e.target as HTMLElement).setPointerCapture?.(e.pointerId);
    pointersRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pointersRef.current.size === 2) {
      const pts = Array.from(pointersRef.current.values());
      const dist = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
      const rect = canvasRef.current?.getBoundingClientRect();
      pinchRef.current = {
        dist,
        cx: rect ? (pts[0].x + pts[1].x) / 2 - rect.left : 0,
        cy: rect ? (pts[0].y + pts[1].y) / 2 - rect.top : 0,
      };
    }
  };

  const onPointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const prev = pointersRef.current.get(e.pointerId);
    if (!prev) return;
    const cur = { x: e.clientX, y: e.clientY };
    pointersRef.current.set(e.pointerId, cur);

    if (pointersRef.current.size >= 2 && pinchRef.current) {
      const pts = Array.from(pointersRef.current.values());
      const dist = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
      const factor = dist / Math.max(1, pinchRef.current.dist);
      pinchRef.current.dist = dist;
      zoomAt(factor, pinchRef.current.cx, pinchRef.current.cy);
      return;
    }

    const dx = cur.x - prev.x;
    const dy = cur.y - prev.y;
    viewRef.current.ox += dx;
    viewRef.current.oy += dy;
    draw();
  };

  const onPointerUp = (e: React.PointerEvent<HTMLCanvasElement>) => {
    pointersRef.current.delete(e.pointerId);
    if (pointersRef.current.size < 2) pinchRef.current = null;
  };

  const onWheel = (e: React.WheelEvent<HTMLCanvasElement>) => {
    const rect = canvasRef.current?.getBoundingClientRect();
    if (!rect) return;
    const factor = e.deltaY < 0 ? 1.12 : 1 / 1.12;
    zoomAt(factor, e.clientX - rect.left, e.clientY - rect.top);
  };

  return (
    <div ref={wrapRef} className="scanlines relative h-full w-full overflow-hidden rounded-lg">
      <canvas
        ref={canvasRef}
        className="block h-full w-full touch-none"
        style={{ cursor: 'grab' }}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerUp}
        onWheel={onWheel}
      />
      {/* Кнопки зума */}
      <div className="absolute bottom-3 right-3 flex flex-col gap-2">
        <button
          className="osd-btn !px-3 !py-2 text-lg leading-none"
          onClick={() => {
            const wrap = wrapRef.current;
            if (wrap) zoomAt(1.3, wrap.clientWidth / 2, wrap.clientHeight / 2);
          }}
          aria-label="Приблизить"
        >
          +
        </button>
        <button
          className="osd-btn !px-3 !py-2 text-lg leading-none"
          onClick={() => {
            const wrap = wrapRef.current;
            if (wrap) zoomAt(1 / 1.3, wrap.clientWidth / 2, wrap.clientHeight / 2);
          }}
          aria-label="Отдалить"
        >
          −
        </button>
        <button
          className="osd-btn !px-2 !py-2 text-[10px] leading-tight"
          onClick={fit}
          aria-label="Вписать трассу"
        >
          FIT
        </button>
      </div>
      {/* HUD название */}
      <div className="pointer-events-none absolute left-3 top-3 rounded bg-osd-bg/70 px-2 py-1 font-mono text-xs text-osd-accent">
        ▣ {track.name} · seed {track.seed}
      </div>
    </div>
  );
}
