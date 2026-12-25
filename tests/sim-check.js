const fs = require("fs");
const path = require("path");
const vm = require("vm");

const root = path.join(__dirname, "..");
const ctx = { console, globalThis: {} };
ctx.globalThis = ctx;
vm.createContext(ctx);
for (const file of ["js/data.js", "js/quotes.js", "js/sim.js"]) {
  vm.runInContext(fs.readFileSync(path.join(root, file), "utf8"), ctx);
}

const Sim = ctx.SeattleSim;
const Quotes = ctx.SeattleQuotes;
let failed = 0;
function assert(cond, message) {
  if (!cond) {
    failed += 1;
    console.error("FAIL:", message);
  } else console.log("ok:", message);
}

const state = Sim.createGame("easy");
assert(state.age === 10 && state.stage === "child", "starts as a child");
assert(state.foodDays === 0 && state.hungry, "fresh start has no food at home");
assert(!Sim.takeJob(state, "cafe").ok, "child cannot take a teen job");
assert(!Sim.tradeStock(state, "SBUX", 10, "buy", { ok: true, price: 100, timing: "Live" }).ok, "child cannot buy stock");
assert(!Sim.buyCar(state, "hatch", "cash").ok, "child cannot buy a car");
assert(!Sim.chooseHousing(state, "studio").ok, "child cannot rent a home");
assert(!Sim.growUp(state).ok, "cannot grow up before planning stock, car, and housing");

assert(Sim.setPlan(state, "stock", "SBUX").ok && state.plans.stock === "SBUX", "child can plan a stock");
assert(Sim.setPlan(state, "car", "hatch").ok && state.plans.car === "hatch", "child can plan a car");
assert(Sim.setPlan(state, "housing", "studio").ok && state.plans.housing === "studio", "child can plan housing");
assert(Sim.setPlan(state, "job", "cafe").ok, "child can plan a job");
assert(Sim.setPlan(state, "food", "home").ok, "child can plan food");
assert(Sim.setPlan(state, "school", "public").ok, "child can plan school");
assert(Sim.setPlan(state, "kids", "later").ok, "child can plan the family choice");
assert(Sim.setPlan(state, "stock", "MSFT").ok && state.plans.stock === "MSFT", "plans can still be changed");
assert(Sim.setPlan(state, "stock", "SBUX").ok, "plan can be changed back");

assert(Sim.buyMeal(state, "home").ok && state.foodDays === 7 && !state.hungry, "Pike Place meal feeds the child");
assert(Sim.attendSchool(state).ok, "fed child can attend school");
assert(Sim.doChores(state).ok, "child can do chores");

assert(Sim.growUp(state).ok && state.age === 16 && state.stage === "teen", "grows from child to teen after plans");
assert(!Sim.tradeStock(state, "SBUX", 10, "buy", { ok: true, price: 100, timing: "Live" }).ok, "teen still cannot buy stock");
assert(!Sim.chooseHousing(state, "studio").ok, "teen cannot rent yet");

const quote = Quotes.normalizeQuote({ symbol: "SBUX", name: "Starbucks Corporation", last: "106.66", realTime: true, last_time: "2026-12-24" });
assert(quote.ok && quote.price === 106.66 && quote.timing === "Live", "quote parser keeps a real price and live flag");
const delayed = Quotes.normalizeQuote({ symbol: "MSFT", name: "Microsoft Corporation", last: "466.63", realTime: "false" });
assert(delayed.ok && delayed.timing === "Delayed", "delayed flag is labeled Delayed");
assert(!Quotes.normalizeQuote({ symbol: "AMZN", last: "--", realTime: false }).ok, "missing price is not turned into a fake quote");

state.cash = Math.max(state.cash, 80);
assert(Sim.buyCar(state, "hatch", "finance").ok && state.carId === "hatch", "teen can carry out a planned car choice");
assert(state.plannedBuys.car, "planned car is recorded when bought");
assert(Sim.canDrive(state), "car owner at 16 can drive");

assert(Sim.takeJob(state, "cafe").ok, "teen can take cafe job");
assert(Sim.workShift(state).ok, "teen can work a shift");

assert(Sim.growUp(state).ok && state.age === 18 && state.stage === "adult", "grows from teen to adult");
state.cash = Math.max(state.cash, 40);
const beforeBuy = state.cash;
assert(Sim.tradeStock(state, "SBUX", 10, "buy", quote).ok && state.cash === beforeBuy - 10, "adult stock buy spends cash");
assert(Math.abs(state.holdings.SBUX - 10 / 106.66) < 1e-9, "shares follow the quoted price");
assert(state.plannedBuys.stock, "planned stock purchase is recorded");
assert(!Sim.tradeStock(state, "AMZN", 10, "buy", { ok: false }).ok, "trade without a real quote is refused");

assert(Sim.chooseHousing(state, "studio").ok && state.housingId === "studio", "adult can carry out planned housing");
assert(state.plannedBuys.housing, "planned housing is recorded");
const costs = Sim.monthlyCosts(state);
assert(costs.lines.some((line) => line.label === "Rent"), "rent appears in monthly costs");
assert(costs.lines.some((line) => line.label === "Gas"), "car gas appears in monthly costs");
assert(Sim.openCredit(state).ok && state.creditOpen, "adult can open credit");
assert(Sim.welcomeChild(state).ok && state.hasChild, "having a child is optional and recorded");

if (failed) {
  console.error(failed + " checks failed");
  process.exit(1);
}
console.log("all checks passed");
