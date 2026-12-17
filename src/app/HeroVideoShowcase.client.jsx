"use client";
import React, { useRef, useEffect } from "react";

// Cuadros holográficos orgánicos emergiendo solo del borde derecho del video
const HOLO_TILES = [
  { pos: "top-[2%] -right-6", size: "w-14 h-14 sm:w-20 sm:h-20", tone: "cyan", dur: "4.4s", delay: "-0.4s" },
  { pos: "top-[16%] -right-12", size: "w-10 h-10 sm:w-12 sm:h-12", tone: "emerald", dur: "5.1s", delay: "-2.1s" },
  { pos: "top-[28%] -right-7", size: "w-20 h-20 sm:w-24 sm:h-24", tone: "cyan", dur: "4.0s", delay: "-1.3s" },
  { pos: "top-[48%] -right-11", size: "w-12 h-12 sm:w-16 sm:h-16", tone: "emerald", dur: "4.8s", delay: "-3.0s" },
  { pos: "bottom-[16%] -right-6", size: "w-16 h-16 sm:w-20 sm:h-20", tone: "cyan", dur: "4.6s", delay: "-0.9s" },
  { pos: "bottom-[2%] -right-10", size: "w-10 h-10 sm:w-14 sm:h-14", tone: "emerald", dur: "5.3s", delay: "-1.8s" },
];

const HeroVideoShowcase = React.memo(function HeroVideoShowcase() {
  const containerRef = useRef(null);
  const stageRef = useRef(null);
  const videoRef = useRef(null);

  // Pausa automática fuera de pantalla y respeto a prefers-reduced-motion
  useEffect(() => {
    const video = videoRef.current;
    const container = containerRef.current;
    if (!video || !container) return;

    const prefersReducedMotion = window.matchMedia(
      "(prefers-reduced-motion: reduce)"
    ).matches;

    if (prefersReducedMotion) {
      video.pause();
      return;
    }

    const observer = new IntersectionObserver(
      ([entry]) => {
        if (!entry) return;
        if (entry.isIntersecting) {
          video.play().catch(() => {});
        } else if (!video.paused) {
          video.pause();
        }
      },
      { threshold: 0.15 }
    );

    observer.observe(container);
    return () => observer.disconnect();
  }, []);

  // Perspectiva 3D reactiva al cursor (GPU puro, sin re-renders de React)
  useEffect(() => {
    const container = containerRef.current;
    const stage = stageRef.current;
    if (!container || !stage) return;

    const isFinePointer = window.matchMedia("(pointer: fine)").matches;
    const prefersReducedMotion = window.matchMedia(
      "(prefers-reduced-motion: reduce)"
    ).matches;
    if (!isFinePointer || prefersReducedMotion) return;

    const baseRotateY = -9;
    const baseRotateX = 2.5;
    let rafId = null;

    const handleMouseMove = (e) => {
      const rect = container.getBoundingClientRect();
      const nx = ((e.clientX - rect.left) / rect.width) * 2 - 1; // -1 a 1
      const ny = ((e.clientY - rect.top) / rect.height) * 2 - 1; // -1 a 1

      if (rafId) cancelAnimationFrame(rafId);
      rafId = requestAnimationFrame(() => {
        const rotY = baseRotateY + nx * 5.5;
        const rotX = baseRotateX - ny * 4;
        stage.style.transform = `rotateY(${rotY.toFixed(2)}deg) rotateX(${rotX.toFixed(2)}deg)`;
      });
    };

    const handleMouseLeave = () => {
      if (rafId) cancelAnimationFrame(rafId);
      stage.style.transform = `rotateY(${baseRotateY}deg) rotateX(${baseRotateX}deg)`;
    };

    container.addEventListener("mousemove", handleMouseMove, { passive: true });
    container.addEventListener("mouseleave", handleMouseLeave, { passive: true });

    return () => {
      if (rafId) cancelAnimationFrame(rafId);
      container.removeEventListener("mousemove", handleMouseMove);
      container.removeEventListener("mouseleave", handleMouseLeave);
    };
  }, []);

  return (
    <div
      ref={containerRef}
      className="relative w-full max-w-[740px] mx-auto lg:ml-auto lg:mr-0 py-4 select-none [perspective:1400px]"
    >
      {/* Cuadros holográficos emergiendo solo del borde derecho del video */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0"
      >
        {HOLO_TILES.map((tile, idx) => (
          <span
            key={idx}
            className={`absolute hero-holo-tile rounded-xl border ${tile.pos} ${tile.size} ${
              tile.tone === "cyan"
                ? "bg-[#0CDBFF]/[0.14] border-[#0CDBFF]/35 shadow-[0_0_20px_rgba(12,219,255,0.14)]"
                : "bg-[#00C662]/[0.12] border-[#00C662]/30 shadow-[0_0_20px_rgba(0,198,98,0.12)]"
            }`}
            style={{
              animationDuration: tile.dur,
              animationDelay: tile.delay,
            }}
          />
        ))}
      </div>

      {/* Reflejo ambiental en el "suelo" para dar sensación de volumen y flotación */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -bottom-6 left-1/2 -translate-x-1/2 w-[88%] h-16 rounded-full opacity-90"
        style={{
          background:
            "radial-gradient(ellipse at center, rgba(12, 219, 255, 0.22) 0%, rgba(0, 198, 98, 0.1) 45%, transparent 75%)",
        }}
      />

      {/* Contenedor 3D con perspectiva arquitectónica */}
      <div
        ref={stageRef}
        className="relative transition-transform duration-500 ease-out will-change-transform [transform-style:preserve-3d] lg:[transform:rotateY(-9deg)_rotateX(2.5deg)]"
      >
        {/* Capa posterior desplazada en profundidad (efecto cristal espacial) */}
        <div
          aria-hidden="true"
          className="hidden sm:block pointer-events-none absolute inset-0 rounded-[26px] border border-[#0CDBFF]/20 bg-gradient-to-br from-[#0CDBFF]/[0.07] via-[#041524]/40 to-[#00C662]/[0.06]"
          style={{ transform: "translate3d(16px, 16px, -28px)" }}
        />

        {/* Marco principal tipo cristal sin bordes (specular edge en cian/esmeralda) */}
        <div className="relative rounded-[24px] p-[1.5px] bg-gradient-to-br from-[#0CDBFF]/55 via-white/15 to-[#00C662]/30 shadow-[0_32px_70px_-16px_rgba(0,0,0,0.92),0_0_45px_-12px_rgba(12,219,255,0.22)]">
          {/* Bisel interior oscuro ultradelgado */}
          <div className="relative rounded-[22.5px] p-1.5 sm:p-2 bg-[#04111C]/90">
            <div className="relative aspect-video w-full rounded-[16px] overflow-hidden bg-[#02121B]">
              <video
                ref={videoRef}
                autoPlay
                loop
                muted
                playsInline
                preload="metadata"
                poster="/videos/landing3_poster.webp"
                className="w-full h-full object-cover object-center scale-[1.03] brightness-[0.95]"
              >
                {/* MP4 primero (5.57 MB) antes que WebM (6.59 MB) para menor descarga inicial */}
                <source src="/videos/landing3_opt.mp4" type="video/mp4" />
                <source src="/videos/landing3_opt.webm" type="video/webm" />
              </video>

              {/* Micro-trama óptica muy fina para disimular compresión 720p */}
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 hero-video-grain opacity-35 mix-blend-soft-light"
              />

              {/* Reflejo diagonal sutil de cristal + borde interior nítido */}
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 bg-gradient-to-tr from-transparent via-white/[0.05] to-white/[0.08] ring-1 ring-inset ring-white/15 rounded-[16px]"
              />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
});

export default HeroVideoShowcase;
