import { useEffect, useRef, useState } from 'react';
import { Stage } from './world.js';

// Runs a Stage on a canvas. each(stage): called before every picture.
export default function useStage(canvasRef, { phone = false, each }) {
  const stageRef = useRef(null);
  const [broken, setBroken] = useState(false);
  const eachRef = useRef(each);
  eachRef.current = each;
  useEffect(() => {
    let stage;
    try {
      stage = new Stage(canvasRef.current, { phone });
    } catch {
      setBroken(true);
      return undefined;
    }
    stageRef.current = stage;
    // For the automatic tests.
    canvasRef.current.stage = stage;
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
      stage.dispose();
      stageRef.current = null;
    };
  }, [canvasRef, phone]);
  return { stageRef, broken };
}
