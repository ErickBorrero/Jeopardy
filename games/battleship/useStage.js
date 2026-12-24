import { useEffect, useRef, useState } from 'react';
import { start3D, watch3D } from '../../shared/start3d.js';
import { Stage } from './world.js';

// The flat board in any browser, to try it out: add &flat=1 to the address.
const FLAT = new URLSearchParams(window.location.search).get('flat') === '1';

// Runs a Stage on a canvas. each(stage): called before every picture.
// A browser can refuse to draw 3D, or stop in the middle of a battle. Then the battle goes on on a flat board,
// and no3d says why. The canvas needs key={canvasKey}: one that had 3D on it can't be painted on.
// broken: not even that works.
export default function useStage(canvasRef, { phone = false, each }) {
  const stageRef = useRef(null);
  const [no3d, setNo3d] = useState(FLAT ? 'asked for' : null);
  const [broken, setBroken] = useState(false);
  const eachRef = useRef(each);
  eachRef.current = each;
  const flat = no3d != null;
  useEffect(() => {
    const canvas = canvasRef.current;
    const { stage, why } = start3D(canvas, () => new Stage(canvas, { phone, flat }));
    if (!stage) {
      if (flat) setBroken(true);
      else setNo3d(why);
      return undefined;
    }
    stageRef.current = stage;
    // For the automatic tests.
    canvas.stage = stage;
    const unwatch = watch3D(stage, setNo3d);
    let raf = 0;
    let last = performance.now();
    const frame = (t) => {
      raf = requestAnimationFrame(frame);
      const dt = (t - last) / 1000;
      last = t;
      eachRef.current(stage);
      stage.frame(dt);
    };
    raf = requestAnimationFrame(frame);
    return () => {
      cancelAnimationFrame(raf);
      unwatch();
      stage.dispose();
      stageRef.current = null;
    };
  }, [canvasRef, phone, flat]);
  return { stageRef, no3d: no3d === 'asked for' ? null : no3d, broken, canvasKey: flat ? 'flat' : '3d' };
}
