const fs = require("fs");
const path = require("path");
const vm = require("vm");

const root = path.join(__dirname, "..");
const ctx = { console, globalThis: {} };
ctx.globalThis = ctx;
vm.createContext(ctx);
for (const file of ["js/data.js", "js/quotes.js", "js/sim.js", "js/guide.js"]) {
  vm.runInContext(fs.readFileSync(path.join(root, file), "utf8"), ctx);
}

const Sim = ctx.MapleSim;
const Quotes = ctx.MapleQuotes;
const Data = ctx.MapleData;
const Guide = ctx.MapleGuide;
let failed = 0;
function assert(cond, message) {
  if (!cond) {
    failed += 1;
    console.error("FAIL:", message);
  } else console.log("ok:", message);
}

const state = Sim.createGame("easy");
assert(state.age === 10 && state.stage === "child", "starts as a child");
assert(Guide.nextDecision(state, {}).id === "food", "a fresh child is guided to the food decision first");
assert(!Sim.takeJob(state, "cafe").ok, "child cannot take a teen job");
const childGoals = Sim.checkInReport(state, {}).goals;
const jobGoal = childGoals.find((goal) => goal.label.indexOf("teen or adult job") >= 0);
assert(jobGoal && jobGoal.pass === false, "a child who has only looked around does not count as employed or trained");
const investGoal = childGoals.find((goal) => goal.label === "Looked at investing");
assert(investGoal && investGoal.pass === false, "a fresh child has not looked at investing yet");
assert(childGoals.every((goal) => goal.pass === false), "a fresh game starts with every Town Hall goal not yet done");
assert(!Sim.attendSchool(state).ok, "school waits until food is bought");
const snackState = Sim.createGame("easy");
assert(Sim.buyMeal(snackState, "snack", "cash").ok && snackState.foodDays === 0 && snackState.hungry, "a snack does not put food at home");
assert(!Sim.checkInReport(snackState, {}).goals.find((goal) => goal.label === "Food at home").pass, "a snack does not mark food at home as done");
assert(Sim.buyMeal(state, "home", "cash").ok && state.foodDays > 0, "buying a meal puts food at home");
assert(Guide.nextDecision(state, {}).id === "school", "after food, the guide asks about school");
assert(Sim.checkInReport(state, {}).goals.find((goal) => goal.label === "Food at home").pass, "food at home counts only after a meal is bought");
assert(!Sim.tradeStock(state, "AAPL", 10, "buy", { ok: true, price: 100 }).ok, "child cannot buy stock");

for (let i = 0; i < 5; i++) {
  if (state.foodDays < 2) Sim.buyMeal(state, "home", "cash");
  assert(Sim.attendSchool(state).ok, "child school day " + (i + 1));
  if (i < 2) assert(Sim.doChores(state).ok, "chore day " + (i + 1));
  Sim.sleep(state);
}
assert(Sim.growUp(state).ok && state.age === 14, "grows from child to teen");

assert(Sim.takeJob(state, "cafe").ok, "teen can take cafe job");
assert(Sim.checkInReport(state, {}).goals.find((goal) => goal.label.indexOf("teen or adult job") >= 0).pass, "taking a teen job marks the job goal done");
if (state.foodDays < 1) Sim.buyMeal(state, "home", "cash");
const beforePay = state.cash;
assert(Sim.workShift(state).ok && state.cash === beforePay + 24, "teen cafe shift pays 3 hours at $8");

const quote = Quotes.normalizeQuote({ symbol: "AAPL", name: "Apple Inc.", last: "200.00", realTime: true, last_time: "2026-12-24" });
assert(quote.ok && quote.price === 200 && quote.timing === "Live", "quote parser keeps a real price and live flag");
const stringLive = Quotes.normalizeQuote({ symbol: "MSFT", name: "Microsoft Corporation", last: "466.63", realTime: "true" });
assert(stringLive.ok && stringLive.timing === "Live", "string live flag from the quote feed is labeled Live");
const delayed = Quotes.normalizeQuote({ symbol: "KO", name: "The Coca-Cola Company", last: "94.07", realTime: "false" });
assert(delayed.ok && delayed.timing === "Delayed", "string delayed flag is labeled Delayed");
assert(!Quotes.normalizeQuote({ symbol: "AAPL", last: "--", realTime: false }).ok, "missing price is not turned into a fake quote");

if (state.cash < 10) Sim.doChores(state);
state.cash = Math.max(state.cash, 20);
const beforeBuy = state.cash;
assert(Sim.tradeStock(state, "AAPL", 10, "buy", quote).ok && state.cash === beforeBuy - 10, "stock buy spends cash");
assert(Math.abs(state.holdings.AAPL - 10 / 200) < 1e-9, "shares follow the quoted price");

let teenSchool = 0;
let guard = 0;
while (teenSchool < 3 && guard < 12) {
  Sim.sleep(state);
  if (state.foodDays < 1) Sim.buyMeal(state, "home", "cash");
  if (Sim.attendSchool(state).ok) teenSchool += 1;
  guard += 1;
}
assert(Sim.growUp(state).ok && state.stage === "adult", "grows from teen to adult");

const foodBefore = state.foodDays;
const cashBeforeFood = state.cash;
assert(Sim.buyMeal(state, "takeout", "cash").ok, "takeout can be bought");
assert(state.foodDays === foodBefore + 3, "takeout adds 3 food days");
assert(state.cash < cashBeforeFood, "takeout costs cash");

state.cash = 800;
assert(Sim.chooseHousing(state, "oak").ok && state.housingId === "oak", "adult can buy the oak house");
assert(Sim.buyCar(state, "hatch", "cash").ok && state.carId === "hatch", "adult can buy the cheaper car");
assert(Sim.buyCar(state, "sedan", "cash").ok === false, "only one car can be owned");
const costs = Sim.monthlyCosts(state);
assert(costs.lines.some((line) => line.label === "Gas" && line.amount === 10), "hatchback gas cost is the cheaper car cost");
assert(Sim.setInsurance(state, "car", true).ok && state.carInsured, "car insurance can be turned on");
assert(Sim.monthlyCosts(state).lines.some((line) => line.label === "Car insurance" && line.amount === 8), "hatchback insurance is cheaper than the other cars");
assert(Sim.setHours(state, "full").ok, "adult can choose full-time hours");
assert(Sim.maxShifts(state) === 5, "full-time adult week is 5 shifts before a child");
assert(Sim.welcomeChild(state).ok && state.hasChild, "having a child is optional and recorded");
assert(Sim.maxShifts(state) === 4, "a child reduces full-time adult shifts from 5 to 4");
assert(Sim.monthlyCosts(state).lines.some((line) => line.label === "Child care" && line.amount === 35), "child care appears in monthly costs");

const walkTrip = Sim.travelEstimate(96 * 32, "walk");
const carTrip = Sim.travelEstimate(96 * 32, "car");
assert(walkTrip.minutes > carTrip.minutes && walkTrip.energy > carTrip.energy, "walking a long route costs more time and energy than driving");
const energyState = Sim.createGame("easy");
Sim.applyTravel(energyState, 40 * 32, "walk");
const walkEnergy = energyState.energy;
energyState.energy = 100;
Sim.applyTravel(energyState, 40 * 32, "car");
assert(walkEnergy < energyState.energy, "the same walk uses more energy than the same drive");
const stepState = Sim.createGame("easy");
for (let i = 0; i < 80; i++) Sim.applyTravel(stepState, 1.85, "walk");
assert(Sim.tripSummary(stepState).minutes > 0, "many short walking steps still add trip minutes");

const vacay = Sim.createGame("easy");
vacay.cash = 40;
const cashBeforeSkip = vacay.cash;
const dayBeforeSkip = vacay.day;
const weekBeforeSkip = vacay.week;
assert(Sim.skipVacation(vacay).ok && vacay.cash === cashBeforeSkip && vacay.day === dayBeforeSkip && vacay.week === weekBeforeSkip, "skipping a vacation leaves cash and the calendar unchanged");
assert(!Sim.takeVacation(vacay, "far", "walk").ok, "the farther trip cannot be walked");
assert(!Sim.takeVacation(vacay, "day", "car").ok, "a car vacation needs a car");
const dayBeforeTrip = vacay.day;
assert(Sim.takeVacation(vacay, "day", "walk").ok && vacay.cash === 34, "a walking day trip spends the listed cash price");
assert(vacay.day !== dayBeforeTrip || vacay.week !== weekBeforeSkip, "a vacation advances the calendar");
assert(Data.VACATIONS.easy.length === 3, "three vacation choices are offered");

if (failed) {
  console.error(failed + " checks failed");
  process.exit(1);
}
console.log("all checks passed");
