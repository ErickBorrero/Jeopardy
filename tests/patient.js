// Google doesn't always answer right away. Asks again a few times, and waits longer each time.
export const WAITS = [1500, 3000, 6000, 12000, 20000];
export async function patient(ask, waits = WAITS, sleep = (ms) => new Promise((r) => setTimeout(r, ms))) {
  for (let i = 0; ; i++) {
    try {
      return await ask();
    } catch (e) {
      if (i >= waits.length) throw e;
      await sleep(waits[i]);
    }
  }
}
// How long a check of the Google Sheet may take. All that waiting has to fit in it, or it's cut off before the last try.
export const TIME = 180000;
