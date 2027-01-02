// Loads the trading engine from the page script in index.html, so the page, the bot and the tests all run the same rules.
const fs = require("fs"), path = require("path");
const html = fs.readFileSync(path.join(__dirname, "..", "index.html"), "utf8");
const pageScript = html.split("<script>").map(s => s.split("</script>")[0]).find(s => s.includes("const HOST ="));
if (!pageScript) throw new Error("Could not find the Crypto Desk engine in index.html");
const engine = pageScript.split("/* ---------- rendering")[0]
  .replace("const S = ", "globalThis.S = ").replace("const $ =", "globalThis.$ =");
globalThis.window = {}; // the page checks window.__deskServer; empty here
(0, eval)(engine + "\n;globalThis.E={simulate,dailyRun,liveCheck,yesterday,today,analyze,posValue,pickTrade,labData,LAB,dailyChart,freshPrice,newBook,statsOf,isTrend,trendNow,botCoins};");
module.exports = { S: globalThis.S, E: globalThis.E };
