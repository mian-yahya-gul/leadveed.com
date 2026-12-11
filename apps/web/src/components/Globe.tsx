"use client";
import { useEffect, useRef } from "react";

/**
 * A slowly turning globe drawn from dots. Each dot belongs to a country (see public/globe-dots.json,
 * made by scripts/globe-dots.mjs), and countries with more leads glow brighter, so the globe shows
 * our real coverage. Plain canvas, no libraries. Still when the visitor prefers reduced motion.
 */
type Dots = Record<string, number[]>; // iso2 -> [lat*10, lon*10, lat*10, lon*10, ...]

const RAD = Math.PI / 180;
const TILT = 14 * RAD; // look slightly down on the northern hemisphere, where most leads are

export function Globe({ counts, className = "" }: { counts: Record<string, number>; className?: string }) {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    let raf = 0, visible = true, stopped = false;
    let pts: { lat: number; lon: number; w: number; spark: number }[] = [];
    const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    // Animating thousands of dots costs real CPU on phones, so small screens get one still frame.
    const animate = !still && window.matchMedia("(min-width: 1024px)").matches;
    let rot = 35 * RAD; // start with North America and Europe facing us
    let box = { width: 0, height: 0 };
    let lastFrame = 0;
    let last = performance.now();

    const max = Math.max(1, ...Object.values(counts));
    const weight = (iso: string) => (counts[iso] ? Math.max(0.12, (counts[iso] / max) ** 0.4) : 0);

    function size() {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const r = canvas!.getBoundingClientRect();
      box = { width: r.width, height: r.height };
      canvas!.width = Math.round(r.width * dpr);
      canvas!.height = Math.round(r.height * dpr);
      ctx!.setTransform(dpr, 0, 0, dpr, 0, 0);
    }

    function draw(now: number) {
      // About 30 frames a second is plenty for a slow turn and halves the work.
      if (animate && now - lastFrame < 32) { if (visible && !stopped) raf = requestAnimationFrame(draw); return; }
      lastFrame = now;
      const dt = Math.min(64, now - last);
      last = now;
      if (animate) rot += dt * 0.00006;
      const { width: w, height: h } = box;
      const R = Math.min(w, h) * 0.4, cx = w / 2, cy = h / 2;
      ctx!.clearRect(0, 0, w, h);

      // atmosphere and sphere
      const halo = ctx!.createRadialGradient(cx, cy, R * 0.92, cx, cy, R * 1.22);
      halo.addColorStop(0, "rgba(110,86,255,0.28)");
      halo.addColorStop(1, "rgba(110,86,255,0)");
      ctx!.fillStyle = halo;
      ctx!.beginPath(); ctx!.arc(cx, cy, R * 1.22, 0, Math.PI * 2); ctx!.fill();
      const body = ctx!.createRadialGradient(cx - R * 0.35, cy - R * 0.4, R * 0.1, cx, cy, R);
      body.addColorStop(0, "#1b1f4a");
      body.addColorStop(0.7, "#0d0f26");
      body.addColorStop(1, "#07081a");
      ctx!.fillStyle = body;
      ctx!.beginPath(); ctx!.arc(cx, cy, R, 0, Math.PI * 2); ctx!.fill();
      ctx!.strokeStyle = "rgba(168,152,255,0.35)";
      ctx!.lineWidth = 1;
      ctx!.stroke();

      // Dots are drawn as small squares grouped by colour and opacity, so the canvas changes fill style a few
      // dozen times a frame instead of once per dot.
      const buckets = new Map<string, number[]>();
      const put = (style: string, x: number, y: number, r: number) => {
        let b = buckets.get(style);
        if (!b) buckets.set(style, (b = []));
        b.push(x - r, y - r, r * 2);
      };
      const q = (a: number) => Math.round(a * 10) / 10;
      const sinT = Math.sin(TILT), cosT = Math.cos(TILT);
      for (const p of pts) {
        const dl = p.lon + rot;
        const cosLat = Math.cos(p.lat), sinLat = Math.sin(p.lat);
        const z = sinT * sinLat + cosT * cosLat * Math.cos(dl);
        if (z <= 0.02) continue;
        const x = cx + R * cosLat * Math.sin(dl);
        const y = cy - R * (cosT * sinLat - sinT * cosLat * Math.cos(dl));
        const depth = 0.35 + 0.65 * z;
        if (p.w > 0) {
          // a country with leads: violet, lime where coverage is strongest, with an occasional twinkle
          const tw = !animate || p.spark > 6 ? 0 : Math.max(0, Math.sin(now * 0.0012 + p.spark)) ** 24;
          const a = q(depth * (0.35 + 0.65 * p.w));
          const r = (0.7 + 0.9 * p.w + tw * 1.2) * (0.6 + 0.4 * z);
          if (tw > 0.2) {
            ctx!.fillStyle = `rgba(205,251,79,${0.25 * tw * depth})`;
            ctx!.beginPath(); ctx!.arc(x, y, r * 3.5, 0, Math.PI * 2); ctx!.fill();
          }
          put(p.w > 0.8 || tw > 0.5 ? `rgba(226,255,138,${a})` : `rgba(168,152,255,${a})`, x, y, r);
        } else {
          put(`rgba(138,143,181,${q(0.45 * depth)})`, x, y, 0.7);
        }
      }
      for (const [style, b] of buckets) {
        ctx!.fillStyle = style;
        for (let i = 0; i < b.length; i += 3) ctx!.fillRect(b[i], b[i + 1], b[i + 2], b[i + 2]);
      }
      if (animate && visible && !stopped) raf = requestAnimationFrame(draw);
    }

    // Wait until the page has loaded and the browser is idle, so the globe never delays the content.
    const idle = (fn: () => void) => ("requestIdleCallback" in window ? window.requestIdleCallback(fn, { timeout: 4000 }) : setTimeout(fn, 2500));
    const whenLoaded = (fn: () => void) => (document.readyState === "complete" ? idle(fn) : window.addEventListener("load", () => idle(fn), { once: true }));
    whenLoaded(() => fetch("/globe-dots.json").then((r) => r.json()).then((d: Dots) => {
      if (stopped) return;
      for (const [iso, arr] of Object.entries(d)) {
        const wt = weight(iso);
        for (let i = 0; i < arr.length; i += 2) pts.push({ lat: arr[i] / 10 * RAD, lon: arr[i + 1] / 10 * RAD, w: wt, spark: Math.random() * 100 /* only about 6% of dots twinkle */ });
      }
      size();
      raf = requestAnimationFrame(draw);
    }).catch(() => {}));

    const io = new IntersectionObserver(([e]) => {
      visible = e.isIntersecting;
      if (visible && pts.length && animate) { cancelAnimationFrame(raf); last = performance.now(); raf = requestAnimationFrame(draw); }
    });
    io.observe(canvas);
    const onResize = () => { size(); if (!animate && pts.length) draw(performance.now()); };
    window.addEventListener("resize", onResize);
    return () => { stopped = true; cancelAnimationFrame(raf); io.disconnect(); window.removeEventListener("resize", onResize); pts = []; };
  }, [counts]);

  return <canvas ref={ref} className={className} aria-hidden="true" />;
}
