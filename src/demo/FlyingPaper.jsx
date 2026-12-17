import { useEffect, useRef } from "react";

/**
 * The paper shrinks and flies along an arc to a target. `from` is {x, y, w, h} (centre + size, viewport px).
 * `getTo()` is read every frame so a moving target (the network is still settling) is tracked; it may
 * return null until the target exists. Gives up after `patience` ms and just finishes.
 */
export default function FlyingPaper({ from, getTo, onDone, duration = 750, patience = 2500, label = "m1", segments = [] }) {
  const ref = useRef(null);
  const doneRef = useRef(onDone);
  doneRef.current = onDone;

  useEffect(() => {
    const el = ref.current;
    if (!el) return undefined;
    let raf = 0;
    let t0 = null;
    const deadline = performance.now() + patience;
    const apply = (x, y, w, h, t) => {
      el.style.width = `${w}px`;
      el.style.height = `${h}px`;
      el.style.transform = `translate(${x - w / 2}px, ${y - h / 2}px)`;
      el.style.opacity = t > 0.92 ? String(1 - (t - 0.92) / 0.08) : "1";
    };
    apply(from.x, from.y, from.w, from.h, 0);
    const step = (now) => {
      const to = getTo();
      if (!to) {
        if (now > deadline) { doneRef.current(); return; }
        raf = requestAnimationFrame(step);
        return;
      }
      if (t0 === null) t0 = now;
      const t = Math.min(1, (now - t0) / duration);
      const e = t < 0.5 ? 2 * t * t : 1 - ((-2 * t + 2) ** 2) / 2;
      const lift = Math.sin(Math.PI * e) * 90;
      apply(
        from.x + (to.x - from.x) * e,
        from.y + (to.y - from.y) * e - lift,
        from.w + (to.w - from.w) * e,
        from.h + (to.h - from.h) * e,
        t,
      );
      if (t < 1) raf = requestAnimationFrame(step);
      else doneRef.current();
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
    // The flight is configured once per mount; the parent re-keys it for a new flight.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const total = segments.reduce((a, b) => a + b, 0) || 1;
  return (
    <div className="flying-paper" ref={ref} aria-hidden="true">
      <span className="fp-title">{label}</span>
      <span className="fp-bar">
        {segments.map((v, i) => <span key={i} className={`seg-${i % 4}`} style={{ flex: v / total }} />)}
      </span>
    </div>
  );
}
