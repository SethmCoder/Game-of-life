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

if (failed) {
  console.error(failed + " checks failed");
  process.exit(1);
}
console.log("all checks passed");
