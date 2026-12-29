const fs = require("fs");
const path = require("path");
const vm = require("vm");

const root = path.join(__dirname, "..");
const ctx = { console, window: {}, globalThis: {} };
ctx.globalThis = ctx;
ctx.window = ctx;
vm.createContext(ctx);
for (const file of ["js/content.js", "js/engine.js"]) {
  vm.runInContext(fs.readFileSync(path.join(root, file), "utf8"), ctx);
}

const E = ctx.LifeEngine;
const C = ctx.LifeContent;
let failed = 0;
function assert(cond, message) {
  if (!cond) {
    failed += 1;
    console.error("FAIL:", message);
  } else console.log("ok:", message);
}

assert(C.INDUSTRIES.length >= 15, "at least 15 industries");
assert(C.OCCUPATIONS.length >= 50, "at least 50 occupations");
assert(C.jobs.length >= 100, "at least 100 job listings");
assert(C.programs.length >= 40, "at least 40 education programs");
assert(C.vehicles.length >= 60, "at least 60 vehicles");
assert(C.housing.length >= 50, "at least 50 housing listings");
assert(C.events.length >= 100, "at least 100 life events");
assert(C.explanations.length >= 30, "at least 30 explanations");
assert(C.goals.length >= 25, "at least 25 goals");
assert(C.economicEvents.length >= 20, "at least 20 economic events");
assert(C.SCENARIOS.length >= 8, "eight starting scenarios");

const pay = E.mortgagePayment(200000, 0.06, 30);
assert(pay > 1190 && pay < 1210, "mortgage payment matches amortization");

const life = E.createLife({ name: "Sam", scenario: "career", location: "seattle", age: 18 });
assert(life.age === 18 && life.job, "early career starts at 18 with a job");
const before = life.checking;
const month = E.advanceMonth(life);
assert(month.ok, "a month can advance");
assert(life.checking !== before, "monthly income and expenses change cash");
assert(life.lifetime.earnings > 0 && life.lifetime.taxes > 0, "wages and taxes are recorded");
assert(life.checking >= 0 && life.savings >= 0, "cash accounts do not go negative");

const hardship = E.createLife({ name: "Rio", scenario: "hardship", location: "tacoma" });
const loan = hardship.debts.find((d) => d.kind === "personal");
const balance = loan.balance;
hardship.pending = null;
E.advanceMonth(hardship);
const after = hardship.debts.find((d) => d.kind === "personal");
assert(!after || after.balance !== balance, "loan balance changes after interest and payment");

const student = E.createLife({ name: "Lee", scenario: "independent", location: "seattle" });
const senior = C.jobs.find((j) => j.education === "degree" && j.experience >= 3);
assert(!E.qualified(student, senior).ok, "a degree job rejects an unqualified applicant");
const entry = C.jobs.find((j) => j.education === "none" && j.experience === 0);
assert(E.qualified(student, entry).ok, "an entry job accepts a new adult");

const school = E.createLife({ name: "Ash", scenario: "college", location: "seattle" });
assert(school.education && school.education.enrolled, "college scenario starts enrolled");
const locked = E.applyProgram(school, C.programs[1].id, "cash");
assert(!locked.ok, "cannot enroll in two programs at once");

const home = E.createLife({ name: "Mo", scenario: "career", location: "seattle" });
home.checking = 20000;
home.savings = 20000;
const rental = C.housing.find((h) => h.rent && h.location === "seattle");
const rent = E.rentHome(home, rental.id);
assert(rent.ok && home.housing.id === rental.id, "a qualified renter can move");
assert(home.checking + home.savings < 40000, "moving costs cash");

const carOwner = E.createLife({ name: "Kit", scenario: "career", location: "seattle" });
carOwner.checking = 30000;
const car = C.vehicles.find((v) => v.price > 4000 && v.price < 12000);
assert(E.buyVehicle(carOwner, car.id, "cash").ok, "a vehicle can be bought with cash");
const value = carOwner.vehicles[0].value;
carOwner.pending = null;
E.advanceMonth(carOwner);
assert(carOwner.vehicles[0] && carOwner.vehicles[0].value < value, "vehicle value depreciates");

const social = E.createLife({ name: "Nia", scenario: "family", location: "spokane" });
const family = social.relationships.family;
E.relationshipAction(social, "family");
assert(social.relationships.family > family, "time with family changes the relationship");

const timed = E.createLife({ name: "Bo", scenario: "independent", location: "seattle" });
timed.rng = 1;
let guard = 0;
let paused = false;
while (guard < 24 && !paused) {
  const result = E.advance(timed, 3);
  if (result.paused) paused = true;
  guard += 1;
}
assert(paused || timed.monthsLived >= 3, "multi-month advance runs");
if (timed.pending) {
  const lived = timed.monthsLived;
  const blocked = E.advance(timed, 6);
  assert(blocked.paused && timed.monthsLived === lived, "time advance does not skip a waiting event");
  E.resolveEvent(timed, 0);
  assert(!timed.pending, "an event can be resolved");
}

const saved = JSON.parse(JSON.stringify(life));
assert(saved.name === "Sam" && saved.version === 1, "save state is plain data");

const tax = E.takeHome(life, 4000);
assert(tax.net < tax.gross && tax.tax > 0, "take-home pay is below gross pay");

const titles = {};
C.events.forEach((event) => { titles[event.id] = true; });
assert(Object.keys(titles).length === C.events.length, "life events have unique ids");
assert(C.events.every((event) => event.title.indexOf("·") < 0), "event titles are not numbered copies");

const early = E.createLife({ name: "Sam", scenario: "career", location: "seattle", age: 18 });
early.pending = null;
E.advanceMonth(early);
assert(early.achievements.indexOf("finish-school") < 0, "starting a certificate does not finish a program");
assert(early.achievements.indexOf("debt-free-card") < 0, "having no card does not pay off a card");
assert(early.achievements.indexOf("no-high-interest") < 0, "a low-rate loan does not clear high-interest debt");
assert(E.nextStep(early).title.length > 0, "the next step is named");

const fresh = E.createLife({ name: "Ada", scenario: "independent", location: "seattle" });
const firstDecision = E.openingDecision(fresh);
assert(firstDecision && firstDecision.kind === "path" && firstDecision.options.length === 7, "a new life opens on a path decision");
assert(["University", "College", "Trade school", "Apprenticeship", "Gap year", "Work", "Small business"].every((title) => firstDecision.options.some((option) => option.title === title)), "the path decision compares the Stage 1 starts");
assert(firstDecision.options.find((option) => option.id === "business").available === false, "a small business is shown as unpaid when startup cash is short");
const uniLife = E.createLife({ name: "Uni", scenario: "independent", location: "seattle" });
const gapLife = E.createLife({ name: "Gap", scenario: "independent", location: "seattle" });
assert(E.chooseOpening(uniLife, "university").ok && uniLife.education && uniLife.education.tuition > collegeLifeTuition(), "university starts a higher tuition than community college");
assert(E.chooseOpening(gapLife, "gap").ok && !gapLife.education && !gapLife.job, "a gap year starts with no tuition and no job");
assert(firstDecision.options[0].facts[0][1] !== firstDecision.options[1].facts[0][1] || firstDecision.options[0].facts[1][1] !== firstDecision.options[1].facts[1][1], "the paths show different costs or timing");
assert(firstDecision.teach.indexOf("always") < 0 || firstDecision.teach.indexOf("None of these is always") >= 0, "the path note does not name one best start");
function collegeLifeTuition() {
  const program = C.programs.find((item) => item.kind === "community" && !item.admitGpa) || C.programs[0];
  return program.tuition;
}
const collegeLife = E.createLife({ name: "College", scenario: "independent", location: "seattle" });
const tradeLife = E.createLife({ name: "Trade", scenario: "independent", location: "seattle" });
assert(E.chooseOpening(collegeLife, "college").ok && collegeLife.education && collegeLife.education.tuition > 0, "college starts tuition");
assert(E.chooseOpening(tradeLife, "trade").ok && tradeLife.education && tradeLife.education.stipend > 0 && tradeLife.education.left !== collegeLife.education.left, "an apprenticeship starts a stipend on a different schedule");
assert(E.chooseOpening(fresh, "work").ok && !fresh.job && fresh.openingResult, "choosing work records the path without hiring yet");
E.continueOpening(fresh);
const carDecision = E.openingDecision(fresh);
assert(carDecision && carDecision.kind === "car" && carDecision.options.length >= 2, "the next decision compares cars");
assert(carDecision.options.some((option) => option.title === "Hatchback") && carDecision.options.some((option) => option.title === "Sedan") && carDecision.options.some((option) => option.id === "no-car"), "the car decision compares no car, a hatchback, and a sedan");
const hatch = carDecision.options.find((option) => option.title === "Hatchback");
assert(hatch.facts.some((fact) => fact[0] === "Fuel") && hatch.facts.some((fact) => fact[0] === "Insurance") && hatch.facts.some((fact) => fact[0] === "Depreciation") && hatch.facts.some((fact) => fact[0] === "New or used"), "a car card shows fuel, insurance, depreciation, and whether it is used");
assert(E.chooseOpening(fresh, hatch.id).ok && !fresh.vehicles.length && fresh.flags.openingCarPick === hatch.id, "choosing the hatchback asks how to pay before the car is acquired");
E.continueOpening(fresh);
const payDecision = E.openingDecision(fresh);
assert(payDecision && payDecision.kind === "car-pay" && payDecision.options.some((option) => option.id === "pay-cash" && option.available === false) && payDecision.options.some((option) => option.id === "pay-finance") && payDecision.options.some((option) => option.id === "pay-lease"), "paying for the car compares buying, financing, and leasing, and marks a cash purchase the player cannot pay");
const cashTry = E.createLife({ name: "Cash", scenario: "independent", location: "seattle" });
E.chooseOpening(cashTry, "work");
E.continueOpening(cashTry);
const cashCar = E.openingDecision(cashTry).options.find((option) => option.title === "Hatchback");
E.chooseOpening(cashTry, cashCar.id);
E.continueOpening(cashTry);
assert(!E.chooseOpening(cashTry, "pay-cash").ok && !cashTry.vehicles.length, "buying outright is refused when checking cannot cover the price");
assert(E.chooseOpening(fresh, "pay-finance").ok && fresh.vehicles.length === 1 && fresh.debts.some((debt) => debt.kind === "auto"), "financing records the car, the down payment, and the loan");
E.continueOpening(fresh);
const homeDecision = E.openingDecision(fresh);
assert(homeDecision && homeDecision.kind === "home" && homeDecision.options.length >= 2, "the next decision compares homes");
assert(homeDecision.options.some((option) => option.id === "stay") && homeDecision.options.some((option) => option.id === "roommates") && homeDecision.options.some((option) => option.id === "family") && homeDecision.teach.indexOf("a month") >= 0 && homeDecision.teach.indexOf("Buying") >= 0, "the home decision compares renting alone, roommates, and family, and compares rent with the monthly cost of buying");
assert(!homeDecision.options.some((option) => option.id.indexOf("buy-") === 0), "buying is not offered when the deposit cannot be paid");
const buyer = E.createLife({ name: "Buyer", scenario: "independent", location: "seattle" });
buyer.flags.openingPath = "work";
buyer.flags.openingCar = "none";
buyer.checking = 80000;
buyer.savings = 20000;
buyer.credit.onTime = 20;
const buyHomeDecision = E.openingDecision(buyer);
const buyCard = buyHomeDecision.options.find((option) => option.id.indexOf("buy-") === 0);
assert(buyCard && buyHomeDecision.options.some((option) => option.id === "stay"), "buying is offered beside rent when the deposit can be paid");
assert(buyCard.facts.some((fact) => fact[0] === "Down payment") && buyCard.facts.some((fact) => fact[0] === "Monthly cost") && (buyCard.note || "").indexOf("not always better") >= 0, "the buy card shows the down payment, the monthly cost, and that buying is not always better");
assert(E.chooseOpening(buyer, buyCard.id).ok && !buyer.ownedHome, "choosing to buy asks for a mortgage before the home is bought");
E.continueOpening(buyer);
const mortgageDecision = E.openingDecision(buyer);
assert(mortgageDecision && mortgageDecision.kind === "mortgage" && mortgageDecision.options.length === 2, "buying compares two mortgage offers");
assert(mortgageDecision.options.every((option) => option.facts.some((fact) => fact[0] === "Down payment") && option.facts.some((fact) => fact[0] === "Monthly payment") && option.facts.some((fact) => fact[0] === "Total interest")), "each mortgage offer shows the down payment, the monthly payment, and the total interest");
assert(mortgageDecision.options[0].facts.find((fact) => fact[0] === "Total interest")[1] !== mortgageDecision.options[1].facts.find((fact) => fact[0] === "Total interest")[1], "the two mortgage offers have different total interest");
assert(E.chooseOpening(buyer, "mortgage-30").ok && buyer.ownedHome && buyer.debts.some((debt) => debt.kind === "mortgage" && debt.years === 30), "confirming a mortgage offer buys the home");
const aloneCost = E.livingCosts(fresh).housing;
assert(E.chooseOpening(fresh, "roommates").ok && fresh.housing.id === "roommate" && E.livingCosts(fresh).housing < aloneCost, "choosing roommates lowers the monthly housing cost");
E.continueOpening(fresh);
const insuranceDecision = E.openingDecision(fresh);
assert(insuranceDecision && insuranceDecision.kind === "insurance" && insuranceDecision.cover === "car" && insuranceDecision.options.length === 3, "car insurance compares a cheaper policy, a fuller policy, and no coverage");
assert(insuranceDecision.options.some((option) => option.id === "car-basic") && insuranceDecision.options.some((option) => option.id === "car-full") && insuranceDecision.options.find((option) => option.id === "car-basic").facts.find((fact) => fact[0] === "Deductible")[1] !== insuranceDecision.options.find((option) => option.id === "car-full").facts.find((fact) => fact[0] === "Deductible")[1], "the car policies differ in premium and deductible");
assert(insuranceDecision.options.every((option) => option.facts.some((fact) => fact[0] === "Premium") && option.facts.some((fact) => fact[0] === "Deductible")), "a car insurance card shows the premium and the deductible");
assert(E.chooseOpening(fresh, "car-full").ok && fresh.policies.car && fresh.policies.car.deductible === 150 && !fresh.flags.openingInsurance, "choosing car insurance does not finish the other insurance choices");
E.continueOpening(fresh);
const healthDecision = E.openingDecision(fresh);
assert(healthDecision && healthDecision.cover === "health" && healthDecision.options.some((option) => option.id === "health-basic") && healthDecision.options.some((option) => option.id === "decline-health"), "health insurance is a separate choice with its own premium and deductible");
assert(E.chooseOpening(fresh, "health-basic").ok && fresh.policies.car.kind === "car" && fresh.policies.health.kind === "health" && fresh.policies.car.deductible === 150, "choosing health insurance keeps the car policy");
E.continueOpening(fresh);
const homeCoverDecision = E.openingDecision(fresh);
assert(homeCoverDecision && homeCoverDecision.cover === "home" && homeCoverDecision.options.some((option) => option.facts.some((fact) => fact[1] === "Home")), "home insurance is a separate choice");
assert(E.chooseOpening(fresh, "decline-home").ok && fresh.policies.home.declined && fresh.policies.car.kind === "car" && fresh.policies.health.kind === "health" && fresh.flags.openingInsurance, "declining home insurance keeps the car and health policies");
E.continueOpening(fresh);
const jobDecision = E.openingDecision(fresh);
assert(jobDecision && jobDecision.kind === "job" && jobDecision.options.length >= 2, "the next decision compares jobs");
assert(jobDecision.options.every((option) => option.facts.some((fact) => fact[0] === "Pay") && option.facts.some((fact) => fact[0] === "Hours") && option.facts.some((fact) => fact[0] === "Commute") && option.facts.some((fact) => fact[0] === "Benefits")), "a job card compares pay, hours, commute, and benefits");
assert(E.chooseOpening(fresh, jobDecision.options[0].id).ok && fresh.job, "choosing a job starts that work");
E.continueOpening(fresh);
const budgetDecision = E.openingDecision(fresh);
assert(budgetDecision && budgetDecision.kind === "budget", "the next screen is the monthly budget");
const beforeBudget = E.budgetSnapshot(fresh);
assert(beforeBudget.takeHome > 0 && beforeBudget.housing > 0 && beforeBudget.food > 0 && beforeBudget.insurance > 0 && beforeBudget.other > 0, "the budget shows take-home pay, housing, food, insurance, and other spending");
assert(Math.abs((beforeBudget.takeHome - beforeBudget.housing - beforeBudget.car - beforeBudget.food - beforeBudget.insurance - beforeBudget.debt - beforeBudget.other - beforeBudget.tuition - beforeBudget.family) - beforeBudget.moneyLeft) < 0.02, "the budget lines add up to money left");
assert(E.adjustBudget(fresh, "food-down").ok && E.budgetSnapshot(fresh).food < beforeBudget.food && E.budgetSnapshot(fresh).moneyLeft > beforeBudget.moneyLeft, "spending less on food changes money left");
const savingsBefore = fresh.savings;
const savedMove = fresh.checking >= 50 ? E.adjustBudget(fresh, "save") : E.adjustBudget(fresh, "unsave");
assert(savedMove.ok && fresh.savings !== savingsBefore, "changing savings updates the savings balance");
assert(E.adjustBudget(fresh, "done").ok && !E.openingDecision(fresh) && fresh.flags.openingClosed, "the opening decisions finish before the later month");
assert(E.nextStep(fresh).view === "Decision" || E.nextStep(fresh).action === "advance" || E.nextStep(fresh).view, "a new independent life is pointed toward work or school");
const interviewJob = C.jobs.find((job) => job.education === "none" && job.experience === 0 && E.qualified(fresh, job).ok);
E.startInterview(fresh, interviewJob.id);
assert(fresh.interview.questions.length === 4, "an interview asks four questions");
assert(fresh.interview.questions.some((q) => q.q.indexOf("disagreed") >= 0), "an interview asks about a disagreement");

const learner = E.createLife({ name: "Remy", scenario: "college", location: "seattle" });
assert(E.withdrawProgram(learner).ok && !learner.education, "a student can withdraw");
E.applyProgram(learner, C.programs[0].id, "cash");
const other = C.programs.find((program) => program.id !== learner.education.programId);
assert(E.changeMajor(learner, other.id).ok, "a student can change program");
learner.education.performance = 80;
assert(E.applyScholarship(learner).ok && learner.education.scholarship, "a scholarship can reduce tuition");

const driver = E.createLife({ name: "Lee", scenario: "career", location: "seattle" });
driver.checking = 8000;
const leaseCar = C.vehicles.find((vehicle) => vehicle.price < 6000);
assert(E.buyVehicle(driver, leaseCar.id, "lease").ok && driver.flags.lease, "a car can be leased");
assert(E.returnLease(driver).ok && !driver.flags.lease, "a lease can be returned");

const owner = E.createLife({ name: "Mo", scenario: "career", location: "seattle" });
owner.checking = 80000;
owner.savings = 40000;
owner.credit.onTime = 40;
const sale = C.housing.find((home) => home.price && home.location === "seattle");
assert(E.buyHome(owner, sale.id).ok, "a home can be bought");
const oldRate = owner.debts.find((debt) => debt.kind === "mortgage").rate;
owner.economy.rates = Math.max(0.02, oldRate - 0.02);
const refi = E.refinanceMortgage(owner);
assert(refi.ok && owner.debts.find((debt) => debt.kind === "mortgage").rate < oldRate, "a mortgage can be refinanced when the rate falls");

const shop = E.createLife({ name: "Nia", scenario: "founder", location: "tacoma" });
shop.checking = 9000;
assert(E.startBusiness(shop, "retail").ok && shop.business.premises > 0, "a retail business opens with premises");
assert(E.businessAction(shop, "loan").ok && shop.business.loan > 0, "a business can take a loan");

const longLife = E.createLife({ name: "Pat", scenario: "career", location: "spokane" });
let guardLife = 0;
while (!longLife.ended && longLife.age < 70 && guardLife < 1200) {
  if (longLife.pendingScenario) E.resolveScenario(longLife);
  else if (longLife.pending) E.resolveEvent(longLife, 0);
  else E.advanceMonth(longLife);
  guardLife += 1;
}
assert(longLife.age >= 65, "a life can reach retirement age");
if (!longLife.flags.retired) E.retire(longLife);
assert(longLife.flags.retired, "retirement can be chosen");
E.finishLife(longLife);
assert(longLife.report && longLife.report.earnings > 0, "the lifetime report records earnings");

function preparedLife(name, housing, job, emergency) {
  const life = E.createLife({ name, scenario: "independent", location: "seattle" });
  life.job = job;
  life.housing = housing;
  life.emergency = emergency;
  life.monthsLived = 1;
  life.skills = 1;
  life.pending = null;
  return life;
}

const steadyJob = { title: "Office assistant", employer: "City", industry: "government", salary: 3200, hours: 32, stability: "steady", location: "seattle" };
const marketJob = { title: "Line cook", employer: "Kitchen", industry: "hospitality", salary: 3200, hours: 40, stability: "market", location: "seattle" };
const cheaperHome = { neighborhood: "Ballard", rent: 968, utilities: 115, insurance: 64, commute: 18 };
const costlyHome = { neighborhood: "Capitol Hill", rent: 1501, utilities: 115, insurance: 52, commute: 12 };
const savedPath = preparedLife("Saved", cheaperHome, steadyJob, 900);
const spentPath = preparedLife("Spent", costlyHome, marketJob, 0);
savedPath.checking = 800;
spentPath.checking = 400;
function reachRepair(life, cardChoice, investChoice) {
  if (life.pendingScenario && life.pendingScenario.id === "card-choice") {
    E.resolveScenario(life, cardChoice || "pay-min");
    E.continueScenarioResult(life);
  }
  if (life.pendingScenario && life.pendingScenario.id === "invest-choice") {
    E.resolveScenario(life, investChoice || "leave-savings");
    E.continueScenarioResult(life);
  }
}
const savedStart = E.advanceMonth(savedPath);
assert(savedStart.paused && savedPath.pendingScenario && savedPath.pendingScenario.id === "card-choice" && savedPath.pendingScenario.choices.length === 3, "a card payment choice waits after the first month");
assert(savedPath.pendingScenario.choices.every((choice) => choice.payNow != null && choice.balanceLeft != null && choice.interest != null), "the card choice shows the payment, the balance left, and the interest if a balance stays");
assert(savedPath.pendingScenario.choices.find((choice) => choice.id === "pay-min").interest > 0 && savedPath.pendingScenario.choices.find((choice) => choice.id === "pay-full").interest === 0, "paying only the minimum shows interest on the balance that stays");
assert(savedPath.pendingScenario.choices.find((choice) => choice.id === "keep-cash").interest > savedPath.pendingScenario.choices.find((choice) => choice.id === "pay-min").interest, "keeping the cash shows higher interest than paying the minimum");
assert(savedPath.pendingScenario.description.indexOf("charged to the card") >= 0, "the card choice says what was charged");
const savedMonth = savedPath.month;
assert(!E.advanceMonth(savedPath).ok && savedPath.month === savedMonth && savedPath.pendingScenario.id === "card-choice", "a waiting scenario keeps the calendar paused");
const spentStart = E.advanceMonth(spentPath);
assert(spentStart.paused && spentPath.pendingScenario.id === "card-choice", "the same card choice waits on the other path");
E.resolveScenario(savedPath, "pay-min");
E.continueScenarioResult(savedPath);
assert(savedPath.pendingScenario.id === "invest-choice" && savedPath.pendingScenario.description.indexOf("can fall") >= 0, "the investing choice says a fund can fall");
assert(savedPath.pendingScenario.choices.map((choice) => choice.id).join(",") === "leave-savings,broad-fund,pay-debt", "the investing choice compares savings, a broad fund, and paying down debt");
reachRepair(savedPath);
reachRepair(spentPath);
assert(savedPath.pendingScenario.id === "repair-choice" && savedPath.pendingScenario.choices.length === 3, "a later repair choice waits after the money choices");
const delayLife = JSON.parse(JSON.stringify(savedPath));
const delayRepair = E.resolveScenario(delayLife, "delay");
const savedRepair = E.resolveScenario(savedPath, "repair");
const spentRepair = E.resolveScenario(spentPath, "repair");
assert(delayRepair.result.cost < savedRepair.result.cost, "delaying the repair costs less now than repairing it");
assert(savedRepair.result.paidFrom.indexOf("emergency") === 0 && savedRepair.result.paidFrom.indexOf("checking") < 0, "emergency savings pay the repair on the saved path");
assert(spentRepair.result.paidFrom.indexOf("emergency") < 0, "the path without emergency savings pays the repair another way");
assert(savedRepair.result.stressChange !== spentRepair.result.stressChange || savedRepair.result.cashChange !== spentRepair.result.cashChange, "the same repair changes cash or stress differently");
assert(savedRepair.result.because.join(" ").indexOf("Emergency savings") >= 0, "the repair result names the emergency savings choice");
const insuredLife = preparedLife("Insured", cheaperHome, steadyJob, 0);
const thinLife = preparedLife("Thin", cheaperHome, steadyJob, 0);
insuredLife.vehicles = [{ insurance: 100, reliability: 70, condition: 70 }];
thinLife.vehicles = [{ insurance: 70, reliability: 70, condition: 70 }];
insuredLife.housing.insurance = 20;
thinLife.housing.insurance = 20;
E.advanceMonth(insuredLife);
E.advanceMonth(thinLife);
reachRepair(insuredLife);
reachRepair(thinLife);
const insuredRepair = E.resolveScenario(insuredLife, "repair");
const thinRepair = E.resolveScenario(thinLife, "repair");
assert(insuredRepair.result.cost < thinRepair.result.cost, "car insurance lowers the repair cost");
const basicLife = preparedLife("Basic", cheaperHome, steadyJob, 0);
const fullLife = preparedLife("Full", cheaperHome, steadyJob, 0);
basicLife.policy = { name: "Basic", premium: 28, deductible: 800 };
fullLife.policy = { name: "Fuller", premium: 110, deductible: 150 };
basicLife.vehicles = [{ insurance: 100, reliability: 70, condition: 70 }];
fullLife.vehicles = [{ insurance: 100, reliability: 70, condition: 70 }];
E.advanceMonth(basicLife);
E.advanceMonth(fullLife);
reachRepair(basicLife);
reachRepair(fullLife);
assert(basicLife.pendingScenario.choices.every((choice) => choice.cost > 0), "the repair choices show a cost");
const basicRepair = E.resolveScenario(basicLife, "repair");
const fullRepair = E.resolveScenario(fullLife, "repair");
assert(fullRepair.result.cost < basicRepair.result.cost && fullRepair.result.cost === 150, "a lower deductible lowers the repair bill");
const replaceLife = preparedLife("Replace", cheaperHome, steadyJob, 0);
replaceLife.policy = { name: "Car insurance", kind: "car", premium: 62, deductible: 400 };
replaceLife.vehicles = [{ id: "missing", value: 4290, insurance: 100, reliability: 70, condition: 70 }];
E.advanceMonth(replaceLife);
reachRepair(replaceLife);
const replaceChoice = replaceLife.pendingScenario.choices.find((choice) => choice.id === "replace");
const repairChoice = replaceLife.pendingScenario.choices.find((choice) => choice.id === "repair");
assert(replaceChoice.cost > repairChoice.cost && replaceChoice.cost !== 400 && replaceChoice.price > replaceChoice.cost, "replacing the car costs more than repairing it and does not use the deductible as the replacement price");
assert(replaceChoice.price > 0 && replaceChoice.covers >= 0, "the replace choice shows the replacement price and what insurance covers");
const replaceResult = E.resolveScenario(replaceLife, "replace");
assert(replaceResult.result.cost === replaceChoice.cost && replaceLife.scenarioResult && replaceLife.pendingScenario.id === "promotion-choice", "choosing replace records the cash due and keeps the next step on the later decision");
assert(replaceLife.pendingScenario.choices.every((choice) => choice.pay != null && choice.hours != null && choice.commute != null && choice.benefits != null), "the job or promotion choice compares pay, hours, commute, and benefits");
E.continueScenarioResult(replaceLife);
const stayJob = E.resolveScenario(savedPath, "stay");
const promoJob = E.resolveScenario(spentPath, "promote");
assert(stayJob.result.choice === "stay" && promoJob.result.choice === "promote" && spentPath.job.salary > savedPath.job.salary && savedPath.job.salary >= 3200, "keeping the job and taking the promotion change the later result differently");
assert(savedPath.timeline.some((row) => row.text.indexOf("Car repair choice") >= 0) && spentPath.timeline.some((row) => row.text.indexOf("Job choice") >= 0), "the timeline records both later scenarios");
assert(savedPath.timeline[0].text !== spentPath.timeline[0].text, "the two paths record different scenario results");
const coverLife = E.createLife({ name: "Cover", scenario: "independent", location: "seattle" });
coverLife.policies = {
  car: { name: "Car insurance", kind: "car", premium: 62, deductible: 400 },
  health: { name: "Health insurance", kind: "health", premium: 47, deductible: 250 },
  home: { name: "Home insurance", kind: "home", declined: true, premium: 0, deductible: null },
};
coverLife.policy = coverLife.policies.car;
coverLife.job = steadyJob;
coverLife.housing = cheaperHome;
coverLife.monthsLived = 1;
coverLife.vehicles = [{ insurance: 40, reliability: 70, condition: 70, value: 3000 }];
coverLife.pending = null;
E.advanceMonth(coverLife);
reachRepair(coverLife, "pay-full", "broad-fund");
assert(coverLife.policies.health && coverLife.policies.health.kind === "health" && coverLife.pendingScenario.choices.find((choice) => choice.id === "repair").cost === 400, "a car repair uses the car deductible and does not remove health coverage");
const healthOnly = preparedLife("HealthOnly", cheaperHome, steadyJob, 0);
healthOnly.policies = { health: { name: "Health insurance", kind: "health", premium: 47, deductible: 250 } };
healthOnly.vehicles = [{ insurance: 40, reliability: 70, condition: 70 }];
healthOnly.housing.insurance = 20;
E.advanceMonth(healthOnly);
reachRepair(healthOnly);
assert(healthOnly.pendingScenario.choices.find((choice) => choice.id === "repair").cost > 400, "a health policy does not pay the car repair");
assert(coverLife.investments.some((row) => row.kind === "index"), "choosing the broad fund records the holding");
const billLife = preparedLife("Bills", cheaperHome, steadyJob, 0);
billLife.policies = {
  health: { name: "Fuller health policy", kind: "health", premium: 78, deductible: 150 },
  home: { name: "Home insurance", kind: "home", declined: true, premium: 0, deductible: null },
};
billLife.checking = 2000;
E.advanceMonth(billLife);
reachRepair(billLife);
E.resolveScenario(billLife, "repair");
E.continueScenarioResult(billLife);
E.resolveScenario(billLife, "stay");
E.continueScenarioResult(billLife);
assert(billLife.pendingScenario.id === "health-bill" && billLife.pendingScenario.choices.find((choice) => choice.id === "pay").cost === 150, "a health bill uses the health deductible");
E.resolveScenario(billLife, "pay");
E.continueScenarioResult(billLife);
assert(billLife.pendingScenario.id === "home-repair" && billLife.pendingScenario.choices.find((choice) => choice.id === "pay").cost === 920, "a declined home policy leaves the full home repair due");
const laterBillLife = preparedLife("DelayBill", cheaperHome, steadyJob, 0);
laterBillLife.policies = {
  health: { name: "Fuller health policy", kind: "health", premium: 78, deductible: 150 },
  home: { name: "Fuller home policy", kind: "home", premium: 36, deductible: 250 },
};
laterBillLife.checking = 4000;
E.advanceMonth(laterBillLife);
reachRepair(laterBillLife);
E.resolveScenario(laterBillLife, "repair");
E.continueScenarioResult(laterBillLife);
E.resolveScenario(laterBillLife, "stay");
E.continueScenarioResult(laterBillLife);
assert(laterBillLife.pendingScenario.choices.find((choice) => choice.id === "delay").later === 150, "delaying the health bill still shows the deductible that comes due later");
E.resolveScenario(laterBillLife, "delay");
E.continueScenarioResult(laterBillLife);
assert(laterBillLife.pendingScenario.id === "home-repair" && laterBillLife.pendingScenario.choices.find((choice) => choice.id === "pay").cost === 250, "a home repair uses the home deductible");
E.resolveScenario(laterBillLife, "pay");
E.continueScenarioResult(laterBillLife);
assert(laterBillLife.pendingScenario.id === "career-choice" && laterBillLife.pendingScenario.choices.length === 3, "a later career choice waits after the home repair");
assert(laterBillLife.pendingScenario.choices.every((choice) => choice.pay != null && choice.hours != null && choice.training != null), "the career choice shows pay, hours, and training cost");
assert(laterBillLife.pendingScenario.description.indexOf("not guaranteed") >= 0, "the career choice says the higher pay is not guaranteed");
const keepCash = laterBillLife.checking + laterBillLife.savings + laterBillLife.emergency;
const keepPay = laterBillLife.job.salary;
E.resolveScenario(laterBillLife, "keep-job");
E.continueScenarioResult(laterBillLife);
assert(laterBillLife.job.salary === keepPay && laterBillLife.checking + laterBillLife.savings + laterBillLife.emergency === keepCash, "keeping the current job leaves pay and cash unchanged");
assert(laterBillLife.pendingScenario.id === "family-choice" && laterBillLife.pendingScenario.choices.length === 3, "an optional family choice waits after the career choice");
assert(laterBillLife.pendingScenario.choices.every((choice) => choice.change != null && choice.monthlyAfter != null), "the family choice shows the monthly cost change");
const stayCost = E.expenseTotal(laterBillLife);
E.resolveScenario(laterBillLife, "stay-household");
E.continueScenarioResult(laterBillLife);
assert(E.expenseTotal(laterBillLife) === stayCost && laterBillLife.flags.scenariosDone, "staying as you are leaves the monthly cost unchanged");
const monthResult = E.advanceMonth(laterBillLife);
assert(monthResult.ok && laterBillLife.flags.unpaidBills.length === 0 && laterBillLife.recent.some((line) => line.indexOf("delayed health bill came due") >= 0 && line.indexOf("$150") >= 0), "a delayed health bill comes due the next month");

function reachCareer(life) {
  E.advanceMonth(life);
  reachRepair(life);
  E.resolveScenario(life, "repair");
  E.continueScenarioResult(life);
  E.resolveScenario(life, "stay");
  E.continueScenarioResult(life);
  E.resolveScenario(life, "pay");
  E.continueScenarioResult(life);
  E.resolveScenario(life, "pay");
  E.continueScenarioResult(life);
}

const betterLife = preparedLife("Better", cheaperHome, steadyJob, 0);
betterLife.checking = 5000;
reachCareer(betterLife);
const betterBefore = betterLife.job.salary;
const betterCash = betterLife.checking + betterLife.savings + betterLife.emergency;
const betterOffer = betterLife.pendingScenario.choices.find((choice) => choice.id === "better-job");
E.resolveScenario(betterLife, "better-job");
E.continueScenarioResult(betterLife);
assert(betterCash - (betterLife.checking + betterLife.savings + betterLife.emergency) === 1200, "applying for a better job charges the training cost");
assert(betterLife.job.salary === betterBefore && betterLife.credentials.some((item) => item.name === "Harbor certificate"), "without a qualification, the higher pay does not start");
assert(betterLife.scenarioResults.some((row) => row.choice === "better-job" && row.summary.indexOf("not guaranteed") >= 0), "the better-job result says the higher pay was not guaranteed");
assert(betterOffer.pay > betterBefore && betterOffer.training === 1200, "the better job lists higher pay and a training cost");

const changeLife = preparedLife("Change", cheaperHome, steadyJob, 0);
changeLife.checking = 5000;
reachCareer(changeLife);
const changeTitle = changeLife.job.title;
const changeCash = changeLife.checking + changeLife.savings + changeLife.emergency;
E.resolveScenario(changeLife, "change-career");
E.continueScenarioResult(changeLife);
assert(changeLife.job.title !== changeTitle, "changing careers moves the player into a different role");
assert(changeCash - (changeLife.checking + changeLife.savings + changeLife.emergency) === 800, "changing careers charges the training cost");

const partnerLife = preparedLife("Partner", cheaperHome, steadyJob, 0);
partnerLife.checking = 5000;
reachCareer(partnerLife);
E.resolveScenario(partnerLife, "keep-job");
E.continueScenarioResult(partnerLife);
const partnerOffer = partnerLife.pendingScenario.choices.find((choice) => choice.id === "partner");
const childOffer = partnerLife.pendingScenario.choices.find((choice) => choice.id === "child");
assert(partnerOffer.change < 0 && childOffer.change > 0, "sharing costs lowers the monthly cost and a child raises it");
const partnerBefore = E.expenseTotal(partnerLife);
E.resolveScenario(partnerLife, "partner");
E.continueScenarioResult(partnerLife);
assert(E.expenseTotal(partnerLife) === partnerOffer.monthlyAfter && E.expenseTotal(partnerLife) < partnerBefore, "sharing costs changes the monthly cost shown on the card");

const childLife = preparedLife("Child", cheaperHome, steadyJob, 0);
childLife.checking = 5000;
reachCareer(childLife);
E.resolveScenario(childLife, "keep-job");
E.continueScenarioResult(childLife);
const childBefore = E.expenseTotal(childLife);
const childShown = childLife.pendingScenario.choices.find((choice) => choice.id === "child");
E.resolveScenario(childLife, "child");
E.continueScenarioResult(childLife);
assert(childLife.children === 1 && E.expenseTotal(childLife) === childShown.monthlyAfter && E.expenseTotal(childLife) > childBefore, "taking on a child raises the monthly cost shown on the card");

assert(longLife.report.savings != null && longLife.report.investments != null && longLife.report.homeEquity != null && longLife.report.monthlyCosts != null, "the retirement report records savings, investments, home equity, and monthly costs");
assert(longLife.report.debt != null && longLife.report.note.indexOf("does not score") >= 0, "the retirement report includes remaining debt and does not score the life only by money");
assert(longLife.report.earlierChoices.some((line) => line.indexOf("Career:") === 0) && longLife.report.earlierChoices.some((line) => line.indexOf("Household:") === 0), "the retirement report names earlier career and household choices");
assert(longLife.report.age === longLife.age && longLife.report.age > 18, "the retirement report uses the age the life actually reached");

function liveUntil(life, ready) {
  let guard = 0;
  while (!life.ended && !ready(life) && guard < 800) {
    if (life.pendingScenario) {
      E.resolveScenario(life);
      E.continueScenarioResult(life);
    } else if (life.pending) E.resolveEvent(life, 0);
    else E.advanceMonth(life);
    guard += 1;
  }
}

const yearLife = preparedLife("Years", Object.assign({}, cheaperHome), Object.assign({}, steadyJob), 0);
yearLife.checking = 8000;
yearLife.savings = 4000;
reachCareer(yearLife);
E.resolveScenario(yearLife, "keep-job");
E.continueScenarioResult(yearLife);
E.resolveScenario(yearLife, "stay-household");
E.continueScenarioResult(yearLife);
assert(yearLife.age === 18 && !yearLife.pendingScenario, "the household choice leaves the life still at 18");
liveUntil(yearLife, (life) => life.age > 18);
assert(yearLife.age > 18, "months after the household choice raise the age past 18");
liveUntil(yearLife, (life) => life.pendingScenario && life.pendingScenario.id === "cash-plan");
assert(yearLife.pendingScenario && yearLife.pendingScenario.id === "cash-plan" && yearLife.age >= 19 && yearLife.age < 60, "a leftover-cash choice appears during the later years, before retirement planning");
assert(yearLife.pendingScenario.choices.map((choice) => choice.id).join(",") === "keep-checking,save-leftover,invest-leftover", "leftover cash compares checking, savings, and investing");
assert(yearLife.pendingScenario.choices.every((choice) => choice.monthly != null && choice.pay != null && choice.costs != null && choice.leftover != null), "the leftover-cash choice shows pay, costs, leftover, and the monthly amount");
assert(yearLife.pendingScenario.leftover === Math.max(0, yearLife.pendingScenario.pay - yearLife.pendingScenario.costs), "the leftover shown is monthly pay minus monthly costs");
assert(yearLife.pendingScenario.choices.find((choice) => choice.id === "save-leftover").monthly === Math.round(yearLife.pendingScenario.leftover / 2) && yearLife.pendingScenario.choices.find((choice) => choice.id === "invest-leftover").monthly === Math.round(yearLife.pendingScenario.leftover / 2), "saving and investing move about half of the leftover");
assert(yearLife.pendingScenario.choices.find((choice) => choice.id === "save-leftover").monthly > 200, "the savings amount is a real share of the leftover, not a small fixed transfer");
assert(yearLife.pendingScenario.choices.find((choice) => choice.id === "invest-leftover").note.indexOf("can fall") >= 0, "the investing choice says the fund can fall");
assert(yearLife.pendingScenario.description.indexOf("follows the leftover") >= 0, "the leftover-cash choice says the monthly amount follows the leftover if pay or costs change");
E.resolveScenario(yearLife, "keep-checking");
E.continueScenarioResult(yearLife);
assert(yearLife.flags.cashPlan === "keep-checking" && !yearLife.flags.laterSaveHalf && !yearLife.flags.laterInvestHalf, "keeping leftover cash in checking does not start a monthly transfer");
liveUntil(yearLife, (life) => life.pendingScenario && life.pendingScenario.id === "rent-buy");
assert(yearLife.pendingScenario && yearLife.pendingScenario.id === "rent-buy" && yearLife.age >= 22, "a rent versus buy choice appears after the player is past 18");
assert(yearLife.pendingScenario.description.indexOf("not always better") >= 0, "the rent versus buy choice does not say buying is always better");
assert(yearLife.pendingScenario.choices.length === 2 && yearLife.pendingScenario.choices.every((choice) => choice.cashSpent > 0 && choice.years === 5 && choice.cashLeft != null && choice.leavesWith != null), "the rent versus buy choice shows cash spent and what each path leaves");
assert(yearLife.pendingScenario.choices.some((choice) => choice.mortgage > 0 && choice.equity > 0), "the buy path shows home equity, not only cash spent");
const rentPath = yearLife.pendingScenario.choices.find((choice) => choice.id === "keep-rent");
const buyPath = yearLife.pendingScenario.choices.find((choice) => choice.id === "buy-home");
assert(rentPath && rentPath.equity === 0 && rentPath.leavesWith === rentPath.cashLeft, "keeping rent leaves the renter with the cash still held");
assert(buyPath && Math.abs(buyPath.leavesWith - (buyPath.cashLeft + buyPath.equity)) < 0.02, "buying leaves the player with cash plus home equity");
assert(buyPath.cashSpent > buyPath.down && buyPath.cashSpent !== buyPath.leavesWith, "the buy cash spent is not treated as the whole result");
assert(buyPath.interestPaid > buyPath.principalPaid && buyPath.principalPaid > 0, "the buy card shows that early mortgage payments are mostly interest");
const rentChoice = yearLife.pendingScenario.choices[0].id;
E.resolveScenario(yearLife, rentChoice);
E.continueScenarioResult(yearLife);
assert(yearLife.flags.housingYears === rentChoice, "the later housing choice is recorded");
liveUntil(yearLife, (life) => life.pendingScenario && life.pendingScenario.id === "retire-plan");
assert(yearLife.pendingScenario && yearLife.pendingScenario.id === "retire-plan" && yearLife.age >= 60, "a retirement planning choice appears before the end");
assert(yearLife.pendingScenario.choices.map((choice) => choice.id).join(",") === "keep-savings,save-more,invest-more", "retirement planning compares current savings, saving more, and investing more");
assert(yearLife.pendingScenario.choices.every((choice) => choice.monthly != null), "retirement planning shows the monthly cost");
assert(yearLife.pendingScenario.choices.find((choice) => choice.id === "save-more").note.indexOf("ordinary savings") >= 0 && yearLife.pendingScenario.choices.find((choice) => choice.id === "save-more").note.indexOf("retirement savings") >= 0, "save more says the money goes to ordinary savings, not retirement savings");
const savingsBeforePlan = yearLife.savings;
const costsAtPlan = E.expenseTotal(yearLife);
yearLife.checking = Math.max(yearLife.checking, 400);
E.resolveScenario(yearLife, "save-more");
E.continueScenarioResult(yearLife);
assert(yearLife.flags.extraSave === 150 && !yearLife.ended, "saving more starts a monthly transfer and the life continues");
let saveMonths = 0;
while (!yearLife.ended && saveMonths < 240) {
  if (yearLife.pendingScenario) {
    E.resolveScenario(yearLife);
    E.continueScenarioResult(yearLife);
  } else if (yearLife.pending) E.resolveEvent(yearLife, 0);
  else E.advanceMonth(yearLife);
  saveMonths += 1;
}
assert(yearLife.ended && yearLife.age >= 65 && yearLife.report, "after the planning choice the life reaches a retirement ending on its own");
assert(yearLife.savings >= savingsBeforePlan + 150 * 12, "saving more increases the savings the later months produce");
assert(yearLife.report.savings === yearLife.savings && yearLife.report.retirement === yearLife.retirement && yearLife.report.cash === yearLife.checking, "the retirement report matches the cash, savings, and retirement savings the choices left");
assert(E.expenseTotal(yearLife) > costsAtPlan || yearLife.economy.priceLevel > 1, "advancing years lets living costs rise with prices");
assert(yearLife.report.age === yearLife.age && yearLife.report.age >= 65, "the retirement report uses the age at the retirement ending");
assert(Math.abs(yearLife.report.netWorth - (yearLife.report.cash + yearLife.report.savings + yearLife.report.investments + yearLife.report.homeEquity - yearLife.report.debt)) < 0.02, "report net worth equals cash, savings, investments, and home equity, minus debt");
assert(yearLife.report.monthlyCostsStart > 0 && yearLife.report.monthlyCosts < 12000 && yearLife.report.monthlyCosts < yearLife.report.monthlyCostsStart * 4, "ending monthly costs stay in a range that can be compared with the starting budget");
assert(yearLife.report.earlierChoices.some((line) => line.indexOf("ordinary savings") >= 0), "the report says save more went to ordinary savings");
assert(yearLife.report.earlierChoices.some((line) => line.indexOf("Leftover cash: kept in checking") >= 0), "the report records the leftover-cash choice");
const saveCashLife = preparedLife("CashSave", Object.assign({}, cheaperHome), Object.assign({}, steadyJob), 0);
saveCashLife.checking = 8000;
saveCashLife.savings = 4000;
reachCareer(saveCashLife);
E.resolveScenario(saveCashLife, "keep-job");
E.continueScenarioResult(saveCashLife);
E.resolveScenario(saveCashLife, "stay-household");
E.continueScenarioResult(saveCashLife);
liveUntil(saveCashLife, (life) => life.pendingScenario && life.pendingScenario.id === "cash-plan");
const halfAtChoice = saveCashLife.pendingScenario.choices.find((choice) => choice.id === "save-leftover").monthly;
E.resolveScenario(saveCashLife, "save-leftover");
E.continueScenarioResult(saveCashLife);
assert(saveCashLife.flags.laterSaveHalf && !saveCashLife.flags.laterInvestHalf && halfAtChoice > 200, "saving about half of the leftover sets a monthly share");
const savingsAtCashPlan = saveCashLife.savings;
if (saveCashLife.pending) E.resolveEvent(saveCashLife, 0);
if (!saveCashLife.pendingScenario) E.advanceMonth(saveCashLife);
assert(saveCashLife.savings >= savingsAtCashPlan + halfAtChoice, "the leftover-cash savings choice moves about half of the leftover into ordinary savings");
if (saveCashLife.pendingScenario) {
  E.resolveScenario(saveCashLife);
  E.continueScenarioResult(saveCashLife);
}
if (saveCashLife.pending) E.resolveEvent(saveCashLife, 0);
saveCashLife.job.salary = Math.round(saveCashLife.job.salary * 1.25);
const halfAfterRaise = Math.round(Math.max(0, Math.round(E.takeHome(saveCashLife, saveCashLife.job.salary).net) - Math.round(E.expenseTotal(saveCashLife))) / 2);
const savingsBeforeRaiseMonth = saveCashLife.savings;
E.advanceMonth(saveCashLife);
assert(halfAfterRaise > halfAtChoice && saveCashLife.savings >= savingsBeforeRaiseMonth + halfAfterRaise, "after pay changes, the savings transfer follows the leftover");
const priceLife = E.createLife({ name: "Prices", scenario: "career", location: "seattle" });
const priceStart = priceLife.economy.priceLevel;
let priceGuard = 0;
while (priceLife.age < 19 && priceGuard < 40) {
  if (priceLife.pendingScenario) {
    E.resolveScenario(priceLife);
    E.continueScenarioResult(priceLife);
  } else if (priceLife.pending) E.resolveEvent(priceLife, 0);
  else E.advanceMonth(priceLife);
  priceGuard += 1;
}
assert(priceLife.age >= 19 && priceLife.economy.priceLevel > priceStart && priceLife.economy.priceLevel < priceStart * 1.12, "a yearly price increase is not applied as a full yearly jump every month");
const workLife = preparedLife("WorkAgain", cheaperHome, steadyJob, 0);
workLife.flags.scenariosDone = true;
workLife.job = null;
workLife.pending = null;
E.advanceMonth(workLife);
assert(workLife.pendingScenario && workLife.pendingScenario.id === "work-again" && workLife.pendingScenario.choices.length === 3, "a job choice appears after the job ends");
E.resolveScenario(workLife, workLife.pendingScenario.choices[0].id);
E.continueScenarioResult(workLife);
assert(workLife.job && workLife.job.salary > 0, "choosing a later job starts wages again");

if (failed) {
  console.error(failed + " checks failed");
  process.exit(1);
}
console.log("all checks passed");
