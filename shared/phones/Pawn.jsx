// Somebody's game piece, on the TV (front: false) or on their own phone. It hops when its color changes. The picture
// stays the same one, so the old color is there until the new one has loaded.
import { useEffect, useRef } from 'react';

const HOP = [{ transform: 'none' }, { transform: 'translateY(-7%) scale(0.97, 1.05)' }, { transform: 'scale(1.05, 0.95)' }, { transform: 'none' }];

export default function Pawn({ color, front = false, ...rest }) {
  const img = useRef(null);
  const was = useRef(color);
  useEffect(() => {
    if (was.current === color) return;
    was.current = color;
    if (!window.matchMedia('(prefers-reduced-motion: reduce)').matches) img.current.animate?.(HOP, { duration: 240, easing: 'ease-out' });
  }, [color]);
  return <img alt="" {...rest} ref={img} src={`/join/${color}${front ? '-front' : ''}.webp`} />;
}
