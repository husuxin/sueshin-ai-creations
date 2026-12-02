// Keep the camera direct at rest. Only limit exceptionally large deltas (trackpad
// flicks and the first mouse event after a pointer lock change can span a screen).
export function readLookSpeed() {
  try {
    const raw = localStorage.getItem('mist-look-speed');
    const value = raw === null ? 1 : Number(raw);
    return Number.isFinite(value) ? Math.max(.45, Math.min(1.6, value)) : 1;
  } catch { return 1; }
}

export function steadyLook(look, dt, speed) {
  const magnitude = Math.hypot(look.x, look.y);
  if (!magnitude) return;
  const gain = speed * Math.min(.52, 2.35 * dt / magnitude);
  look.x *= gain;
  look.y *= gain;
}
