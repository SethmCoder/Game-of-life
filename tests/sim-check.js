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
assert(Sim.currentTalk(state).speaker === "Parents", "starts by talking with parents");
assert(Sim.answerTalk(state, "parents-ok").ok && Sim.currentTalk(state).speaker === "Instructor", "parents send the kid to the instructor");
assert(!Sim.takeJob(state, "cafe").ok, "child cannot take a teen job");
assert(!state.hasComputer, "fresh start has no computer");
assert(!Sim.tradeStock(state, "SBUX", 10, "buy", { ok: true, price: 100, timing: "Live" }).ok, "child cannot buy stock before a computer");
assert(!Sim.buyCar(state, "hatch", "cash").ok, "child cannot buy a car");
assert(!Sim.chooseHousing(state, "studio").ok, "child cannot rent a home");
assert(!Sim.choosePath(state, "uw").ok, "child cannot choose college");
assert(!Sim.growUp(state).ok, "cannot grow up before kid talks and a purchase");

assert(Sim.answerTalk(state, "start").ok && state.talkStep === "food", "instructor starts with food");
assert(Sim.answerTalk(state, "food-home").ok && state.choices.food === "home", "kid can choose food in conversation");
assert(Sim.answerTalk(state, "buy-food-now").ok && state.foodDays === 7 && !state.hungry, "kid purchase of groceries feeds the child");
assert(Sim.answerTalk(state, "buy-notebook").ok && state.kidPurchase === "notebook", "kid can buy a notebook");
assert(Sim.answerTalk(state, "school-public").ok && state.choices.school === "public", "kid can choose school");
assert(Sim.answerTalk(state, "do-chores").ok && state.choreDays === 1, "child can do chores");
assert(Sim.answerTalk(state, "save-5").ok && state.savings >= 13, "child can save");
assert(Sim.kidLessonsReady(state), "kid lessons are complete after the instructor talks");
assert(Sim.attendSchool(state).ok, "fed child can attend school");

assert(Sim.answerTalk(state, "grow-16").ok && state.age === 16 && state.stage === "teen", "grows from child to teen after kid talks");
assert(!Sim.tradeStock(state, "SBUX", 10, "buy", { ok: true, price: 100, timing: "Live" }).ok, "teen still cannot buy stock");
assert(!Sim.buyCar(state, "hatch", "finance").ok, "teen cannot buy a car");
assert(!Sim.chooseHousing(state, "studio").ok, "teen cannot rent yet");
assert(!Sim.choosePath(state, "uw").ok, "teen cannot choose college yet");

const quote = Quotes.normalizeQuote({ symbol: "SBUX", name: "Starbucks Corporation", last: "106.66", realTime: true, last_time: "2026-12-24" });
assert(quote.ok && quote.price === 106.66 && quote.timing === "Live", "quote parser keeps a real price and live flag");
const delayed = Quotes.normalizeQuote({ symbol: "MSFT", name: "Microsoft Corporation", last: "466.63", realTime: "false" });
assert(delayed.ok && delayed.timing === "Delayed", "delayed flag is labeled Delayed");
assert(!Quotes.normalizeQuote({ symbol: "AMZN", last: "--", realTime: false }).ok, "missing price is not turned into a fake quote");

assert(Sim.takeJob(state, "cafe").ok, "teen can take cafe job");
state.foodDays = 3;
state.hungry = false;
assert(Sim.workShift(state).ok, "teen can work a shift");

assert(Sim.answerTalk(state, "teen-next").ok, "teen instructor talk continues");
assert(Sim.answerTalk(state, "grow-18").ok && state.age === 18 && state.stage === "adult", "grows from teen to college age");
assert(Sim.answerTalk(state, "to-path").ok && state.talkStep === "path", "college-age talk asks for a path");
assert(Sim.answerTalk(state, "path-uw").ok && state.pathId === "uw", "can choose University of Washington");
assert(Sim.monthlyCosts(state).lines.some((line) => line.label.indexOf("UW") === 0), "UW tuition appears in monthly costs");
assert(Sim.answerTalk(state, "car-yes").ok, "college age can consider a car");
assert(Sim.answerTalk(state, "car-hatch").ok && state.choices.car === "hatch", "can choose a car");
state.cash = Math.max(state.cash, 80);
assert(Sim.answerTalk(state, "finance-car").ok && state.carId === "hatch", "college age can buy the chosen car");
assert(Sim.canDrive(state), "car owner at college age can drive");
assert(Sim.answerTalk(state, "home-family").ok && state.housingId === "family", "can choose how to live");
assert(!state.hasComputer && state.talkStep === "computer", "computer comes after housing talk");
assert(!Sim.tradeStock(state, "SBUX", 10, "buy", quote).ok, "stocks stay closed before the computer");
assert(Sim.answerTalk(state, "get-computer").ok && state.hasComputer, "parents give a computer at college age");
assert(!state.investingIntroduced, "investing is still closed before that talk");
assert(Sim.answerTalk(state, "invest-open").ok && state.investingIntroduced, "instructor introduces investing later");
state.cash = Math.max(state.cash, 40);
const beforeBuy = state.cash;
assert(Sim.tradeStock(state, "SBUX", 10, "buy", quote).ok && state.cash === beforeBuy - 10, "stock buy spends cash after the computer");
assert(Math.abs(state.holdings.SBUX - 10 / 106.66) < 1e-9, "shares follow the quoted price");
assert(!Sim.tradeStock(state, "AMZN", 10, "buy", { ok: false }).ok, "trade without a real quote is refused");

assert(Sim.chooseHousing(state, "studio").ok && state.housingId === "studio", "college age can rent");
const costs = Sim.monthlyCosts(state);
assert(costs.lines.some((line) => line.label === "Rent"), "rent appears in monthly costs");
assert(costs.lines.some((line) => line.label === "Gas"), "car gas appears in monthly costs");
assert(Sim.openCredit(state).ok && state.creditOpen, "college age can open credit");
assert(Sim.welcomeChild(state).ok && state.hasChild, "having a child is optional and recorded");

const other = Sim.createGame("easy");
Sim.answerTalk(other, "parents-ok");
Sim.answerTalk(other, "start");
Sim.answerTalk(other, "food-snack");
Sim.answerTalk(other, "food-later");
assert(Sim.buyKidItem(other, "comic").ok && other.kidPurchase === "comic", "shop purchase counts as a kid buy");

if (failed) {
  console.error(failed + " checks failed");
  process.exit(1);
}
console.log("all checks passed");
