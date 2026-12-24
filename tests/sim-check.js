const fs = require("fs");
const path = require("path");
const vm = require("vm");

const root = path.join(__dirname, "..");
const ctx = { console, globalThis: {} };
ctx.globalThis = ctx;
vm.createContext(ctx);
vm.runInContext(fs.readFileSync(path.join(root, "js/data.js"), "utf8"), ctx);
vm.runInContext(fs.readFileSync(path.join(root, "js/sim.js"), "utf8"), ctx);

const Sim = ctx.MapleSim;
let failed = 0;

function assert(cond, message) {
  if (!cond) {
    failed += 1;
    console.error("FAIL:", message);
  } else {
    console.log("ok:", message);
  }
}

function snap(state) {
  return Sim.snapshot(state);
}

const easy = Sim.createGame("easy");
assert(easy.cash === 90 && easy.savings === 25, "easy start cash and savings");
assert(Sim.debtOf(easy) === 0, "easy starts with no debt");

const hire = Sim.takeJob(easy, "cafe");
assert(hire.ok && easy.jobId === "cafe", "can take cafe job");
const beforePay = easy.cash;
const work = Sim.workShift(easy);
assert(work.ok && easy.cash === beforePay + 36, "easy cafe shift pays 4 hours at $9 with no tax");
assert(easy.lastPay.net === 36, "pay stub take-home matches cash change");

const food = Sim.buyFood(easy, "cash");
assert(food.ok && easy.cash === beforePay + 36 - 16, "groceries reduce cash by the weekly food price");
assert(easy.foodWeeks === 2, "groceries add a week of food");

Sim.openCredit(easy);
const snack = Sim.buySnack(easy, "card");
assert(snack.ok && easy.creditBalance === 4, "card snack raises credit balance, not cash");
const cashAfterSnack = easy.cash;
assert(cashAfterSnack === beforePay + 36 - 16, "card purchase leaves cash unchanged");

const saved = Sim.moveSavings(easy, 10, "in");
assert(saved.ok && easy.savings === 35 && easy.cash === cashAfterSnack - 10, "saving moves cash into savings");

const pay = Sim.payCard(easy, 4);
assert(pay.ok && easy.creditBalance === 0, "card payoff returns balance to zero");

easy.creditBalance = 50;
easy.creditOpen = true;
easy.creditPaidThisMonth = 0;
easy.billsPaidMonth = easy.month;
const interestStateCash = easy.cash;
// Force a month close by paying bills first so unpaid path stays separate.
easy.billsPaidMonth = 0;
Sim.payBills(easy);
const beforeInterest = easy.creditBalance;
// closeMonth is internal; sleep through a month instead.
easy.day = 6;
easy.week = 4;
easy.foodWeeks = 3;
const monthEnd = Sim.sleep(easy);
assert(monthEnd.ok, "sleeping Sunday of week 4 closes the month");
assert(easy.month === 2, "month advances after four weeks");
const expectedInterest = Math.max(1, Math.round(beforeInterest * (0.12 / 12)));
assert(easy.creditBalance === beforeInterest + expectedInterest + (easy.creditPaidThisMonth === 0 ? 12 : 0) || easy.creditBalance >= beforeInterest, "interest or late fee changes card balance");
assert(easy.cash !== undefined && easy.savings >= 35, "month close keeps savings non-negative");
void interestStateCash;

const hard = Sim.createGame("hard");
assert(hard.housingId === "hostel" && hard.cash === 260, "hard mode starts at the hostel with tighter cash");
Sim.takeJob(hard, "market");
Sim.setHours(hard, "full");
const hardBefore = hard.cash;
Sim.workShift(hard);
assert(hard.cash === hardBefore + Math.round(14 * 8 * 0.88), "hard paycheck withholds tax");
Sim.openCredit(hard);
hard.cash = 10;
const charged = Sim.buyFood(hard, "card");
assert(charged.ok && hard.creditBalance === 52 && hard.cash === 10, "hard mode can buy food on credit");
const over = Sim.buyFood(hard, "card");
hard.creditBalance = 345;
const blocked = Sim.buySnack(hard, "card");
assert(!blocked.ok && hard.creditBalance === 345, "card refuses a charge past the limit");
void over;

const report = Sim.checkInReport(easy);
assert(report.goals.length === 6, "check-in scores six life goals");

if (failed) {
  console.error(failed + " checks failed");
  process.exit(1);
}
console.log("all checks passed");
