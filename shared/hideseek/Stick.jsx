// The walking stick on a phone: put a thumb anywhere in the corner and push. It sets ctl.current.joy: { x, y }, -1 to 1.
import { useEffect, useRef } from 'react';

export default function Stick({ ctl, className, onTouch }) {
  const ref = useRef(null);
  const knob = useRef(null);
  const from = useRef(null);
  const set = (dx, dy) => {
    const R = 48;
    const d = Math.hypot(dx, dy) || 1;
    const k = Math.min(1, R / d);
    if (knob.current) knob.current.style.transform = `translate(${dx * k}px, ${dy * k}px)`;
    if (ctl.current) ctl.current.joy = { x: (dx * k) / R, y: (dy * k) / R };
  };
  const end = () => {
    from.current = null;
    set(0, 0);
  };
  useEffect(() => () => ctl.current && (ctl.current.joy = { x: 0, y: 0 }), [ctl]);
  return (
    <div
      ref={ref}
      className={className}
      role="application"
      aria-label="Walk"
      onPointerDown={(e) => {
        onTouch?.();
        e.currentTarget.setPointerCapture?.(e.pointerId);
        const b = ref.current.getBoundingClientRect();
        from.current = [b.left + b.width / 2, b.top + b.height / 2];
        set(e.clientX - from.current[0], e.clientY - from.current[1]);
      }}
      onPointerMove={(e) => from.current && set(e.clientX - from.current[0], e.clientY - from.current[1])}
      onPointerUp={end}
      onPointerCancel={end}
      onLostPointerCapture={end}
      onContextMenu={(e) => e.preventDefault()}
    >
      <i ref={knob} />
    </div>
  );
}
