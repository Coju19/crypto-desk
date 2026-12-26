// Checks that the paper bot only trades at live prices. Run: node bot/test.js
const assert = require("assert");
const { S, E } = require("./engine");
const DAY = 86400, now = Date.parse("2026-12-05T00:06:00Z"), today = "2026-12-05";
const iso = ms => new Date(ms).toISOString();

// 260 days of a zigzag downtrend up to 4 Dec at 100, then today's 00:00 point at `last` and the live price
function coin(live, last, extra) {
  const closes = []; for (let i = 0; i < 260; i++) closes.push(+(100 + (259 - i) * 0.2 + (i % 2 ? 0 : 3)).toFixed(4));
  closes.push(last);
  return Object.assign({ id: "x", symbol: "x", price: live, updatedAt: iso(now), priceAt: iso(now - 30e3), t0: Date.parse(today + "T00:00:00Z") / 1000 - 260 * DAY, closes, vols: null }, extra);
}
function run(c, lastDate = "2026-12-04", pos) {
  S.coins = { x: c }; const st = E.newBook(100, lastDate); if (pos) st.pos.x = pos;
  const skipped = E.dailyRun(["x"], st, now); return { st, skipped };
}
const short = o => Object.assign({ type: "short", dir: -1, lev: 5, qty: 0.2, entry: 100, margin: 4, cost: 4.02, stop: 105, target: 90, liq: 117.5, date: "2026-12-02", last: 100, rules: [] }, o);
const tests = {
  "opens at the live price, with stop, target, size and liquidation from it"() {
    const { st } = run(coin(98, 98.4)), t = st.trades[0], q = st.pos.x;
    assert.equal(st.trades.length, 1); assert.equal(t.type, "short"); assert.equal(t.price, 98); assert.equal(t.date, today); assert.equal(t.at, iso(now));
    const s = t.stop / 98 - 1; assert(s >= 0.05 && s <= 0.25);
    assert(Math.abs(t.target - 98 * (1 - 2 * s)) < 1e-9); assert(Math.abs(q.qty * 98 - t.usd) < 1e-9); assert(Math.abs(t.liqPrice - 98 * (1 + 1 / t.lev - 0.025)) < 1e-9);
    assert.equal(E.liveCheck(st, { x: 98 }, iso(now)).length, 0, "must not close in the run that opened it");
  },
  "does not open when the setup is gone at the live price"() {
    assert.equal(run(coin(80, 98.4)).st.trades.length, 0); // crashed: oversold, so no short any more
  },
  "does not trade without a fresh live price"() {
    for (const c of [coin(null, 98.4), coin(98, 98.4, { priceAt: iso(now - 11 * 60e3) }), coin(98, 98.4, { updatedAt: iso(now - 11 * 60e3) })]) {
      const { st, skipped } = run(c); assert.equal(st.trades.length, 0); assert.deepEqual(skipped, ["x"]); assert.equal(st.lastDate, today); }
  },
  "opens nothing for days it missed"() {
    const { st } = run(coin(80, 98.4), "2026-11-28"); assert.equal(st.trades.length, 0); assert.equal(st.lastDate, today); assert.equal(st.equity.length, 7);
  },
  "closes on a signal at the live price only"() {
    const c = coin(140, 139); c.closes = c.closes.map((_, i) => 61 + i * 0.3 - (i % 3 ? 0 : 2)); c.price = 140;
    const { st } = run(c, "2026-12-01", short({ entry: 138, stop: 200, target: 20, liq: 190, last: 138, margin: 20 }));
    const t = st.trades.find(t => t.side === "close"); assert.match(t.why, /Signal turned to buy/); assert.equal(t.price, 140); assert.equal(t.date, today);
  },
  "stops of open trades still count on missed days"() {
    const c = coin(98, 98.4); c.closes[258] = 108; const { st } = run(c, "2026-12-02", short());
    assert.equal(st.trades[0].side, "close"); assert.equal(st.trades[0].date, "2026-12-03"); assert.equal(st.trades[0].price, 108);
  },
  "today's 00:00 price and the current price count as one day"() {
    const d = Date.parse("2026-12-03T00:00:00Z"), r = E.dailyChart({ prices: [[d, 1], [d + 864e5, 2], [d + 2 * 864e5, 3], [d + 2 * 864e5 + 3e5, 4]], total_volumes: [[d, 1e6], [d + 864e5, 2e6], [d + 2 * 864e5, 3e6], [d + 2 * 864e5 + 3e5, 4e6]] });
    assert.deepEqual(r, { t0: d / 1000, closes: [1, 2, 3], vols: [1, 2, 3] });
  },
};
for (const [name, f] of Object.entries(tests)) { f(); console.log("ok  " + name); }
