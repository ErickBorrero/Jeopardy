// The last thing `npm test` prints: one big PASS or FAIL.
const color = (n, t) => `\x1b[1;97;${n}m${t}\x1b[0m`;
const list = (tasks) => tasks.flatMap((t) => (t.type === 'suite' || t.tasks ? list(t.tasks ?? []) : [t]));

export default class Verdict {
  constructor(good) {
    this.good = good;
  }
  onFinished(files = [], errors = []) {
    const tests = list(files);
    const bad = tests.filter((t) => t.result?.state === 'fail').map((t) => `${t.suite?.name ? `${t.suite.name}: ` : ''}${t.name}`);
    const broken = files.filter((f) => f.result?.state === 'fail' && !list([f]).some((t) => t.result?.state === 'fail')).map((f) => f.name);
    const passed = tests.filter((t) => t.result?.state === 'pass').length;
    const fails = [...bad, ...broken, ...errors.map((e) => String(e?.message ?? e).split('\n')[0])];
    const box = (n, lines) => {
      const w = Math.max(...lines.map((l) => l.length)) + 4;
      return ['', color(n, ' '.repeat(w)), ...lines.map((l) => color(n, `  ${l}`.padEnd(w))), color(n, ' '.repeat(w)), ''].join('\n');
    };
    if (fails.length || (!passed && !tests.length)) console.log(box(41, [`FAIL. DO NOT DEPLOY. ${fails.length} check${fails.length === 1 ? '' : 's'} failed:`, ...fails.map((f) => `x ${f}`)]));
    else if (!passed) console.log(box(43, ['NOT CHECKED. This is not a pass.']));
    else console.log(box(42, [`PASS. ${this.good} (${passed})`]));
  }
}
