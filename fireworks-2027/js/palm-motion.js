// Only camera motion is extrapolated. Gesture classification always consumes observed landmarks.
export function createPalmMotion() {
  let previous = null, origin = null, stamp = 0, lost = false;
  let processingLead = 0, heldSpan = 0;
  let vx = 0, vy = 0, vz = 0;
  const clamp = (n, limit) => Math.max(-limit, Math.min(limit, n));
  function read(now) {
    if (!origin) return null;
    const age = Math.max(0, (now - stamp) / 1000);
    if (age > .56) return null;
    // Keep input responsive while present, but give the last lateral movement a short tail.
    const travel = .15 * (1 - Math.exp(-(age + processingLead) / .15));
    const depthTravel = .10 * (1 - Math.exp(-Math.min(age + processingLead,.12) / .10));
    return {x:origin.x + clamp(vx * travel,.092), y:origin.y + clamp(vy * travel,.092),
      span:lost && heldSpan ? heldSpan : origin.span * Math.exp(vz * depthTravel)};
  }
  function observe(point, now, sampledAt = now) {
    if (!point) {
      if (!lost) heldSpan=read(now)?.span || origin?.span || 0;
      lost = true;
      return;
    }
    const dt = (now - stamp) / 1000;
    if (!previous || lost || dt > .28 || dt <= 0) {
      origin = read(now) || {...point};
      processingLead = 0;
      vx = vy = vz = 0;
    } else {
      // A moving dead zone follows the palm. Small steps in the same direction
      // accumulate against the last accepted position instead of being discarded.
      const rawX = point.x - previous.x, rawY = point.y - previous.y;
      const distance = Math.hypot(rawX, rawY);
      const weight = Math.max(0, 1 - .026 / Math.max(distance, 1e-8));
      const dx = rawX * weight, dy = rawY * weight;
      const logStep = Math.log(point.span / previous.span);
      const dz = Math.sign(logStep) * Math.max(0, Math.abs(logStep) - .058);
      // Only compensate the most recent part of inference time, even on a stalled webcam.
      processingLead = Math.max(0, Math.min(.032, (now - sampledAt) / 1000));
      const gain = 1 - Math.exp(-dt / .044);
      vx += (clamp(dx/dt, 2.5)-vx)*gain;
      vy += (clamp(dy/dt, 2.5)-vy)*gain;
      vz += (clamp(dz/dt, 1.35)-vz)*gain;
      if (!weight) vx = vy = 0;
      if (!dz) vz = 0;
      point = {x:previous.x+dx, y:previous.y+dy, span:previous.span*Math.exp(dz)};
      origin.x += dx;
      origin.y += dy;
      origin.span = Math.max(.025,Math.min(2,origin.span*Math.exp(dz)));
    }
    previous = point;
    stamp = now;
    lost = false;
    heldSpan = 0;
  }
  function reset() { previous = origin = null; lost = false; heldSpan = 0; vx = vy = vz = 0; }
  return {read, observe, reset};
}
