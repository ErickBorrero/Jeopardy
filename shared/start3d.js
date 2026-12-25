// 3D in a browser that may say no, or stop halfway: its graphics crash (after a few crashes Chrome leaves 3D
// off until it's restarted), or they're turned off, or a rule on the computer blocks them.
// A stage is a game's 3D view. It has a canvas, a renderer, and rebuild(), for when everything it had put in
// the graphics memory is gone.

// make(): builds the stage on this canvas. Returns { stage }, or { why } with the browser's own reason.
export function start3D(canvas, make) {
  let why = '';
  const hear = (e) => (why = e.statusMessage || why);
  canvas.addEventListener('webglcontextcreationerror', hear);
  try {
    return { stage: make() };
  } catch (e) {
    return { why: why || String(e?.message ?? e) };
  } finally {
    canvas.removeEventListener('webglcontextcreationerror', hear);
  }
}

// Graphics that crash usually come back in a second or two, and the game just goes on. When they don't,
// tell(why) is called, and tell(null) if they come back later after all. The seconds only count while someone's
// looking: a phone that's put away can lose its graphics too, and gets them back when it's picked up.
// Returns a function that stops watching.
export function watch3D(stage, tell) {
  const { canvas } = stage;
  let timer = 0;
  let left = 0;
  const tick = () => {
    if (!document.hidden) left -= 1;
    if (left > 0) timer = setTimeout(tick, 1000);
    else tell('it stopped');
  };
  const lost = () => {
    clearTimeout(timer);
    left = 3;
    timer = setTimeout(tick, 1000);
  };
  const back = () => {
    clearTimeout(timer);
    stage.rebuild();
    if (left <= 0) tell(null);
  };
  canvas.addEventListener('webglcontextlost', lost);
  canvas.addEventListener('webglcontextrestored', back);
  return () => {
    clearTimeout(timer);
    canvas.removeEventListener('webglcontextlost', lost);
    canvas.removeEventListener('webglcontextrestored', back);
  };
}

// Done with a stage. When its canvas is off the page, this hands the graphics memory back. The browser would
// keep it for every game that's been played, and run out.
export function stop3D({ canvas, renderer }) {
  renderer.dispose();
  if (!canvas.isConnected) renderer.forceContextLoss();
}

// What to do about it, in a sentence or two. why: from start3D or watch3D.
export function bringBack3D(why = '') {
  if (/policy/i.test(why)) return 'A rule on this computer turns 3D off here, so try another browser.';
  if (/Android|iPhone|iPad|Mobi/i.test(navigator.userAgent)) return 'To get 3D back, close the browser and open it again.';
  return 'To get 3D back, restart the browser: in Chrome, type chrome://restart in the address bar. Still no 3D? Search its settings for “graphics acceleration” and turn that on.';
}

// The graphics chip that draws this page, like "Intel(R) Iris(R) Xe Graphics" (laptops often have two), or null when the
// browser does without one. Chrome does that once its graphics have crashed a few times, until it's restarted. Then
// everything on the TV is slow, not only the 3D games.
export function graphicsChip() {
  const gl = document.createElement('canvas').getContext('webgl');
  if (!gl) return null;
  let name = '';
  try {
    name = String(gl.getParameter(gl.getExtension('WEBGL_debug_renderer_info').UNMASKED_RENDERER_WEBGL));
    gl.getExtension('WEBGL_lose_context').loseContext(); // hand the memory back
  } catch {
    /* it doesn't tell */
  }
  if (/SwiftShader|llvmpipe|Basic Render/i.test(name)) return null;
  return (name.match(/^ANGLE \([^,]*, (.+?)(?: \(0x| Direct3D| Vulkan| OpenGL|,|\)$)/)?.[1] ?? name).slice(0, 60);
}
