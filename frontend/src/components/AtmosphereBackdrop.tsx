export function AtmosphereBackdrop() {
  return (
    <div className="pointer-events-none fixed inset-0 z-0 overflow-hidden" aria-hidden="true">
      {/* Slow-drifting champagne-gold aurora mesh */}
      <div className="sovereign-aurora animate-aurora absolute -inset-16" />

      {/* Ultra-fine SVG noise grain texture */}
      <div className="sovereign-noise absolute inset-0" />

      {/* Faint architectural coordinate crosshairs in the corners */}
      <div className="absolute top-4 left-4 text-amber-400/20 font-mono text-[10px] leading-none select-none">
        + 00.00 // N
      </div>
      <div className="absolute top-4 right-4 text-amber-400/20 font-mono text-[10px] leading-none select-none">
        E // 99.99 +
      </div>
      <div className="absolute bottom-4 left-4 text-amber-400/20 font-mono text-[10px] leading-none select-none">
        + MCP.V2
      </div>
      <div className="absolute bottom-4 right-4 text-amber-400/20 font-mono text-[10px] leading-none select-none">
        OBS.05 +
      </div>
    </div>
  );
}
