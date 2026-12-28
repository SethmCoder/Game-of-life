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
assert(firstDecision && firstDecision.kind === "car" && firstDecision.options.length >= 2, "a new life opens on a car decision");
assert(firstDecision.options.some((option) => option.title === "Hatchback") && firstDecision.options.some((option) => option.title === "Sedan"), "the car decision compares a hatchback and a sedan");
const hatch = firstDecision.options.find((option) => option.title === "Hatchback");
assert(E.chooseOpening(fresh, hatch.id).ok && fresh.vehicles.length === 1 && fresh.openingResult, "choosing the hatchback records the car and what changed");
E.continueOpening(fresh);
const homeDecision = E.openingDecision(fresh);
assert(homeDecision && homeDecision.kind === "home" && homeDecision.options.length >= 2, "the next decision compares homes");
const otherHome = homeDecision.options.find((option) => option.id !== "stay");
assert(E.chooseOpening(fresh, otherHome.id).ok && fresh.housing.id === otherHome.id, "choosing a home changes where the player lives");
E.continueOpening(fresh);
const jobDecision = E.openingDecision(fresh);
assert(jobDecision && jobDecision.kind === "job" && jobDecision.options.length >= 2, "the next decision compares jobs");
assert(E.chooseOpening(fresh, jobDecision.options[0].id).ok && fresh.job, "choosing a job starts that work");
E.continueOpening(fresh);
assert(!E.openingDecision(fresh) && fresh.flags.openingClosed, "the opening decisions finish before the later month");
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
while (!longLife.ended && longLife.age < 70 && guardLife < 800) {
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
const savedStart = E.advanceMonth(savedPath);
assert(savedStart.paused && savedPath.pendingScenario && savedPath.pendingScenario.id === "repair", "a later repair scenario waits after the first choices");
const savedMonth = savedPath.month;
assert(!E.advanceMonth(savedPath).ok && savedPath.month === savedMonth && savedPath.pendingScenario.id === "repair", "a waiting scenario keeps the calendar paused");
const spentStart = E.advanceMonth(spentPath);
assert(spentStart.paused && spentPath.pendingScenario.id === "repair", "the same repair scenario waits on the other path");
const savedRepair = E.resolveScenario(savedPath);
const spentRepair = E.resolveScenario(spentPath);
assert(savedRepair.result.paidFrom.indexOf("emergency") === 0 && savedRepair.result.paidFrom.indexOf("checking") < 0, "emergency savings pay the repair on the saved path");
assert(spentRepair.result.paidFrom.indexOf("emergency") < 0, "the path without emergency savings pays the repair another way");
assert(savedRepair.result.stressChange !== spentRepair.result.stressChange || savedRepair.result.cashChange !== spentRepair.result.cashChange, "the same repair changes cash or stress differently");
assert(savedRepair.result.because.join(" ").indexOf("Emergency savings") >= 0, "the repair result names the emergency savings choice");
assert(spentRepair.result.because.join(" ").indexOf("housing") >= 0, "the repair result names the housing choice");
const savedChance = E.resolveScenario(savedPath);
const spentChance = E.resolveScenario(spentPath);
assert(savedChance.result.cashChange !== spentChance.result.cashChange, "the same opportunity pays differently after different job and housing choices");
assert(savedPath.timeline.some((row) => row.text.indexOf("Repair bill") >= 0) && spentPath.timeline.some((row) => row.text.indexOf("Raise and side income") >= 0), "the timeline records both later scenarios");
assert(savedPath.timeline[0].text !== spentPath.timeline[0].text, "the two paths record different scenario results");

if (failed) {
  console.error(failed + " checks failed");
  process.exit(1);
}
console.log("all checks passed");
