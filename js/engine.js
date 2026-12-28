(function (root) {
  const C = root.LifeContent;
  const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];

  function round(n) { return Math.round((Number(n) || 0) * 100) / 100; }
  function money(n) {
    const v = round(n);
    return (v < 0 ? "-$" : "$") + Math.abs(v).toLocaleString("en-US", { minimumFractionDigits: 0, maximumFractionDigits: 0 });
  }
  function clamp(n, a, b) { return Math.max(a, Math.min(b, n)); }
  function locOf(state) { return C.LOCATIONS.find((l) => l.id === state.location) || C.LOCATIONS[0]; }
  function occOf(id) { return C.OCCUPATIONS.find((o) => o.id === id); }
  function jobOf(state) { return state.job; }

  function rng(state) {
    state.rng = (state.rng * 1664525 + 1013904223) >>> 0;
    return state.rng / 4294967296;
  }

  function log(state, text) {
    state.timeline.unshift({ age: state.age, year: state.year, month: state.month, text });
    state.timeline = state.timeline.slice(0, 200);
  }

  function note(state, text) {
    state.recent.unshift(text);
    state.recent = state.recent.slice(0, 8);
  }

  function debtTotal(state) {
    return round(state.debts.reduce((sum, d) => sum + d.balance, 0) + (state.card ? state.card.balance : 0));
  }

  function netWorth(state) {
    const home = state.ownedHome ? state.ownedHome.value : 0;
    const cars = state.vehicles.reduce((sum, v) => sum + v.value, 0);
    const invest = state.investments.reduce((sum, h) => sum + h.value, 0);
    const biz = state.business ? state.business.cash + state.business.equipment : 0;
    return round(state.checking + state.savings + state.emergency + state.retirement + home + cars + invest + biz - debtTotal(state));
  }

  function monthlyDebtPayment(state) {
    let pay = 0;
    state.debts.forEach((d) => { if (d.balance > 0) pay += d.payment; });
    if (state.card && state.card.balance > 0) pay += Math.max(25, state.card.balance * 0.03);
    return round(pay);
  }

  function livingCosts(state) {
    const loc = locOf(state);
    const housing = state.housing ? (state.housing.rent || state.housing.mortgage || 0) + (state.housing.utilities || 0) + (state.housing.insurance || 0) + (state.housing.maintenance || 0) + (state.housing.tax || 0) : 0;
    const food = 280 * loc.col * (state.household || 1);
    const transport = state.vehicles.length ? state.vehicles.reduce((sum, v) => sum + v.fuel + v.insurance + 25, 0) : 70 * loc.col;
    const health = 40 * loc.col + (state.age > 64 ? 90 : 0);
    const lifestyle = 80 * loc.col;
    const tuition = state.education && state.education.enrolled ? state.education.tuition : 0;
    const family = (state.children || 0) * 420 * loc.col;
    return {
      housing: round(housing),
      food: round(food),
      transport: round(transport),
      health: round(health),
      lifestyle: round(lifestyle),
      tuition: round(tuition),
      family: round(family),
      debt: monthlyDebtPayment(state),
    };
  }

  function expenseTotal(state) {
    const c = livingCosts(state);
    return round(c.housing + c.food + c.transport + c.health + c.lifestyle + c.tuition + c.family + c.debt);
  }

  function federalTax(annual) {
    const taxable = Math.max(0, annual - 15000);
    let tax = 0;
    const brackets = [[11600, 0.10], [47150, 0.12], [100525, 0.22], [191950, 0.24], [Infinity, 0.32]];
    let prev = 0;
    brackets.forEach((b) => {
      const slice = Math.max(0, Math.min(taxable, b[0]) - prev);
      tax += slice * b[1];
      prev = b[0];
    });
    return tax;
  }

  function takeHome(state, grossMonthly) {
    const annual = grossMonthly * 12;
    let tax = federalTax(annual);
    if (state.location === "portland") tax += Math.max(0, annual - 12000) * 0.07;
    const fica = annual * 0.0765;
    const net = (annual - tax - fica) / 12;
    return { gross: round(grossMonthly), tax: round((tax + fica) / 12), net: round(Math.max(0, net)) };
  }

  function mortgagePayment(principal, annualRate, years) {
    const r = annualRate / 12;
    const n = years * 12;
    if (r === 0) return round(principal / n);
    return round(principal * r * Math.pow(1 + r, n) / (Math.pow(1 + r, n) - 1));
  }

  function creditScore(state) {
    let score = 640;
    score += state.credit.onTime * 2;
    score -= state.credit.missed * 35;
    score -= state.credit.inquiries * 8;
    const util = state.card && state.card.limit ? state.card.balance / state.card.limit : 0;
    score -= Math.round(util * 80);
    score -= Math.min(40, debtTotal(state) / 2000);
    score += Math.min(30, state.credit.months / 6);
    return clamp(Math.round(score), 300, 850);
  }

  function createLife(setup) {
    const scenario = setup.scenario || "independent";
    const state = {
      version: 1,
      name: (setup.name || "Alex").slice(0, 24),
      scenario,
      location: setup.location || "seattle",
      interests: setup.interests || ["building"],
      careerInterest: setup.careerInterest || "software",
      age: setup.age || 18,
      year: 2026,
      month: 1,
      checking: 900,
      savings: 1400,
      emergency: 0,
      retirement: 0,
      debts: [],
      card: null,
      credit: { onTime: 0, missed: 0, inquiries: 0, months: 0 },
      education: null,
      credentials: [],
      experience: 0,
      skills: 1,
      job: null,
      jobMonths: 0,
      applications: [],
      interview: null,
      offer: null,
      housing: null,
      ownedHome: null,
      vehicles: [],
      investments: [],
      market: { index: 100, bond: 100, history: [100] },
      business: null,
      relationships: { family: 55, friends: 45, partner: 0, married: false },
      children: 0,
      health: 78,
      stress: 28,
      freeTime: 50,
      household: 1,
      economy: { inflation: 0.025, rates: 0.055, unemployment: 0.045, growth: 0.02, fuel: 1, housing: 1, priceLevel: 1 },
      pending: null,
      recent: [],
      timeline: [],
      history: { netWorth: [], income: [], expenses: [] },
      goals: [],
      achievements: [],
      explanations: [],
      monthsLived: 0,
      lifetime: { earnings: 0, taxes: 0, spent: 0 },
      ended: false,
      report: null,
      rng: 20261228,
      flags: {},
      studyHours: 12,
      workHours: 0,
    };
    applyScenario(state, scenario);
    state.housing = starterHousing(state);
    log(state, state.name + " starts at age " + state.age + " in " + locOf(state).name + ".");
    snapshot(state);
    return state;
  }

  function starterHousing(state) {
    if (state.scenario === "family" || state.scenario === "military") {
      return { id: "family-home", kind: "family", rent: state.scenario === "military" ? 0 : 200, utilities: 40, insurance: 0, maintenance: 0, tax: 0, neighborhood: "Family home", location: state.location };
    }
    const rent = Math.round(980 * locOf(state).col);
    return { id: "starter-rent", kind: "apartment", rent, utilities: 110, insurance: 12, maintenance: 0, tax: 0, neighborhood: "Starter apartment", location: state.location };
  }

  function applyScenario(state, scenario) {
    if (scenario === "family") {
      state.checking = 1600;
      state.savings = 3200;
      state.flags.familyHelp = 350;
      state.relationships.family = 70;
    } else if (scenario === "college") {
      const program = C.programs.find((p) => p.kind === "community");
      enroll(state, program.id, true);
      state.checking = 500;
      state.savings = 800;
    } else if (scenario === "trade") {
      const program = C.programs.find((p) => p.kind === "apprenticeship");
      enroll(state, program.id, true);
      state.checking = 700;
    } else if (scenario === "career") {
      state.credentials.push({ field: "software", kind: "certificate", name: "software certificate" });
      state.experience = 1;
      const listing = C.jobs.find((j) => j.industry === "software" && j.experience <= 1 && j.location === state.location) || C.jobs.find((j) => j.experience <= 1);
      hire(state, listing, listing.salaryMin, false);
      state.checking = 2200;
      state.savings = 1500;
    } else if (scenario === "hardship") {
      state.checking = 220;
      state.savings = 80;
      state.card = { balance: 2800, limit: 3000, apr: 0.24 };
      state.flags.hadCard = true;
      state.debts.push({ id: "personal", name: "Personal loan", balance: 4200, rate: 0.16, payment: 140, kind: "personal" });
      state.credit.missed = 1;
    } else if (scenario === "founder") {
      state.checking = 1800;
      state.savings = 4200;
      state.flags.idea = "consulting";
    } else if (scenario === "military") {
      state.job = { id: "service", title: "Service member in training", employer: "Armed forces", industry: "military", salary: 2100, hours: 45, benefits: true, retirementMatch: 0.05, location: state.location };
      state.checking = 1100;
      state.flags.serviceMonths = 0;
    }
  }

  function qualified(state, listing) {
    if (listing.education === "degree" && !state.credentials.some((c) => c.kind === "degree" || c.kind === "graduate")) {
      if (state.experience < listing.experience + 2) return { ok: false, reason: "This job asks for a degree or deeper experience." };
    }
    if (listing.education === "trade" && !state.credentials.some((c) => c.kind === "trade" || c.kind === "apprenticeship") && state.experience < listing.experience + 1) {
      return { ok: false, reason: "This job asks for trade training or related experience." };
    }
    if (state.experience + 1 < listing.experience) return { ok: false, reason: "This job asks for more experience." };
    return { ok: true };
  }

  function enroll(state, programId, silent) {
    const program = C.programs.find((p) => p.id === programId);
    if (!program) return { ok: false, message: "That program is not listed." };
    if (state.education && state.education.enrolled) return { ok: false, message: "Finish or leave the current program first." };
    if (program.admitGpa && (state.gpa || 2.6) < program.admitGpa && !state.credentials.length) {
      return { ok: false, message: "Admission asks for a stronger academic record." };
    }
    state.education = {
      enrolled: true,
      programId: program.id,
      name: program.name,
      field: program.field,
      kind: program.kind,
      tuition: program.tuition,
      left: program.months,
      total: program.months,
      performance: 72,
      stipend: program.stipend || 0,
    };
    state.gpa = state.gpa || 2.8;
    if (!silent) log(state, "Enrolled in " + program.name + ".");
    return { ok: true, message: "Enrolled in " + program.name + ". Tuition is " + money(program.tuition) + " a month." };
  }

  function applyProgram(state, programId, aid) {
    const result = enroll(state, programId, false);
    if (!result.ok) return result;
    if (aid === "loan" && state.education.tuition > 0) {
      const amount = state.education.tuition * Math.min(12, state.education.left);
      state.debts.push({ id: "student-" + state.monthsLived, name: "Student loan", balance: amount, rate: 0.055, payment: Math.max(40, amount / 120), kind: "student" });
      state.checking = round(state.checking + amount);
      note(state, "A student loan covered near-term tuition. The balance is " + money(amount) + ".");
      explain(state, "grant");
    } else if (aid === "grant" && state.education.tuition > 0) {
      state.education.tuition = round(state.education.tuition * 0.6);
      note(state, "A grant reduced tuition. Grants are not repaid.");
      explain(state, "grant");
    }
    return result;
  }

  function hire(state, listing, salary, silent) {
    state.job = {
      id: listing.id,
      title: listing.title,
      employer: listing.employer,
      industry: listing.industry,
      occupationId: listing.occupationId,
      salary: Math.round(salary),
      hours: listing.hours,
      benefits: listing.benefits,
      vacation: listing.vacation,
      retirementMatch: listing.retirementMatch,
      location: listing.location,
      level: listing.experience,
    };
    state.jobMonths = 0;
    state.workHours = listing.hours;
    if (listing.location && listing.location !== state.location && !listing.remote) {
      note(state, "This job is in " + listing.location + ". You still live in " + state.location + " until you move.");
    }
    if (!silent) log(state, "Started as " + listing.title + " at " + listing.employer + " for " + money(salary) + " a month.");
  }

  function startInterview(state, jobId) {
    const listing = C.jobs.find((j) => j.id === jobId);
    if (!listing) return { ok: false, message: "That listing is gone." };
    const q = qualified(state, listing);
    if (!q.ok) return { ok: false, message: q.reason };
    state.interview = {
      jobId,
      step: 0,
      score: 0,
      questions: [
        { q: "Why do you want this job?", options: [
          { id: "why-fit", text: "The work matches what I have practiced, and I want to grow in this team.", score: 2 },
          { id: "why-pay", text: "I mainly need the paycheck.", score: 0 },
          { id: "why-learn", text: "I want to learn the work and I can show related effort.", score: 1 },
        ] },
        { q: "Tell us about a difficult problem.", options: [
          { id: "prob-blame", text: "Other people caused it, so I waited.", score: 0 },
          { id: "prob-steps", text: "I broke it into steps, asked for the missing fact, and checked the result.", score: 2 },
          { id: "prob-solo", text: "I stayed late and fixed it alone without telling anyone.", score: 1 },
        ] },
        { q: "What are your salary expectations?", options: [
          { id: "pay-low", text: "Anything above the bottom of the range.", score: 1 },
          { id: "pay-mid", text: "Near the middle of the posted range, based on the work.", score: 2 },
          { id: "pay-high", text: "Above the posted range, with no flexibility.", score: 0 },
        ] },
      ],
    };
    return { ok: true, message: "Interview started." };
  }

  function answerInterview(state, optionId) {
    const interview = state.interview;
    if (!interview) return { ok: false, message: "No interview is open." };
    const question = interview.questions[interview.step];
    const option = question.options.find((o) => o.id === optionId);
    if (!option) return { ok: false, message: "Choose one response." };
    interview.score += option.score;
    interview.step += 1;
    if (interview.step < interview.questions.length) return { ok: true, message: "Next question." };
    const listing = C.jobs.find((j) => j.id === interview.jobId);
    const market = state.economy.unemployment > 0.07 ? -1 : 0;
    const passed = interview.score + market >= 4;
    state.interview = null;
    if (!passed) {
      note(state, listing.employer + " did not make an offer.");
      return { ok: true, message: "No offer this time. The answers and the labor market both mattered." };
    }
    const salary = Math.round((listing.salaryMin + listing.salaryMax) / 2 + (interview.score - 4) * 80);
    state.offer = { jobId: listing.id, salary, vacation: listing.vacation, remote: listing.remote };
    return { ok: true, message: listing.employer + " offered " + money(salary) + " a month. You can negotiate before accepting." };
  }

  function negotiate(state, ask) {
    if (!state.offer) return { ok: false, message: "No offer to negotiate." };
    const listing = C.jobs.find((j) => j.id === state.offer.jobId);
    const room = listing.salaryMax - state.offer.salary;
    if (ask === "salary") {
      const bump = state.economy.unemployment < 0.05 && state.experience >= listing.experience ? Math.min(room, 250) : Math.min(room, 80);
      if (bump <= 0) return { ok: false, message: "The employer held the salary. The labor market is not in your favor." };
      state.offer.salary += bump;
      return { ok: true, message: "Salary raised to " + money(state.offer.salary) + "." };
    }
    if (ask === "vacation") {
      state.offer.vacation += 2;
      return { ok: true, message: "Vacation increased by 2 days." };
    }
    if (ask === "remote" && (listing.industry === "software" || listing.industry === "technology" || listing.industry === "finance")) {
      state.offer.remote = true;
      return { ok: true, message: "Remote work added to the offer." };
    }
    return { ok: false, message: "That request was declined." };
  }

  function acceptOffer(state) {
    if (!state.offer) return { ok: false, message: "No offer is open." };
    const listing = C.jobs.find((j) => j.id === state.offer.jobId);
    if (state.job) log(state, "Left " + state.job.title + ".");
    hire(state, listing, state.offer.salary, false);
    state.job.vacation = state.offer.vacation;
    state.offer = null;
    return { ok: true, message: "You accepted the offer." };
  }

  function quitJob(state) {
    if (!state.job) return { ok: false, message: "You do not have a job." };
    log(state, "Quit " + state.job.title + " at " + state.job.employer + ".");
    state.job = null;
    state.stress = clamp(state.stress - 6, 0, 100);
    return { ok: true, message: "You left the job. Income stops until the next role." };
  }

  function buyVehicle(state, vehicleId, how) {
    const listing = C.vehicles.find((v) => v.id === vehicleId);
    if (!listing) return { ok: false, message: "That vehicle is not listed." };
    const price = Math.round(listing.price * (state.economy.priceLevel || 1));
    if (how === "cash") {
      if (state.checking < price) return { ok: false, message: "Not enough checking for a cash purchase." };
      state.checking = round(state.checking - price);
    } else if (how === "finance") {
      const score = creditScore(state);
      if (score < 580) return { ok: false, message: "The lender declined. The credit score is too low for this loan." };
      const down = round(price * 0.1);
      if (state.checking < down) return { ok: false, message: "Financing needs a 10% down payment." };
      state.checking = round(state.checking - down);
      const principal = price - down;
      const rate = score >= 720 ? 0.06 : score >= 640 ? 0.09 : 0.14;
      const payment = mortgagePayment(principal, rate, 5);
      state.debts.push({ id: "car-" + listing.id, name: listing.make + " loan", balance: principal, rate, payment, kind: "auto" });
      state.credit.inquiries += 1;
      explain(state, "debt");
    } else if (how === "lease") {
      const monthly = round(price * 0.018);
      state.flags.lease = { name: listing.make + " " + listing.model, payment: monthly, left: 36 };
      state.checking = round(state.checking - monthly);
      explain(state, "lease");
    } else return { ok: false, message: "Choose cash, finance, or lease." };
    if (how !== "lease") {
      state.vehicles.push({
        id: listing.id, name: listing.year + " " + listing.make + " " + listing.model,
        value: price, condition: listing.condition, mileage: listing.mileage, mpg: listing.mpg,
        fuel: Math.round((listing.powertrain === "electric" ? 45 : 120) * state.economy.fuel),
        insurance: listing.insurance, reliability: listing.reliability,
      });
    }
    log(state, "Acquired " + listing.year + " " + listing.make + " " + listing.model + " by " + how + ".");
    return { ok: true, message: "Vehicle acquired." };
  }

  function sellVehicle(state, vehicleId) {
    const index = state.vehicles.findIndex((v) => v.id === vehicleId);
    if (index < 0) return { ok: false, message: "You do not own that vehicle." };
    const car = state.vehicles[index];
    state.vehicles.splice(index, 1);
    state.checking = round(state.checking + car.value);
    log(state, "Sold " + car.name + " for " + money(car.value) + ".");
    return { ok: true, message: "Sold for " + money(car.value) + "." };
  }

  function rentHome(state, homeId) {
    const listing = C.housing.find((h) => h.id === homeId);
    if (!listing || !listing.rent) return { ok: false, message: "That listing is not for rent." };
    const income = state.job ? state.job.salary : 0;
    if (income < listing.rent * 2.2 && creditScore(state) < 640) return { ok: false, message: "The application was declined on income and credit." };
    const deposit = listing.rent;
    const move = Math.round(400 * locOf(state).col);
    if (state.checking + state.savings < deposit + move) return { ok: false, message: "Moving needs the deposit and moving costs." };
    let need = deposit + move;
    const fromCheck = Math.min(state.checking, need);
    state.checking = round(state.checking - fromCheck);
    need -= fromCheck;
    state.savings = round(state.savings - need);
    if (state.ownedHome) return { ok: false, message: "Sell the owned home before renting." };
    state.housing = { id: listing.id, kind: listing.kind, rent: listing.rent, utilities: listing.utilities, insurance: listing.insurance, maintenance: 0, tax: 0, neighborhood: listing.neighborhood, location: listing.location, deposit };
    state.location = listing.location;
    log(state, "Rented a " + listing.kind + " in " + listing.neighborhood + ".");
    explain(state, "rent");
    return { ok: true, message: "Lease started. Deposit and moving costs were paid." };
  }

  function buyHome(state, homeId) {
    const listing = C.housing.find((h) => h.id === homeId);
    if (!listing || !listing.price) return { ok: false, message: "That listing is not for sale." };
    const price = Math.round(listing.price * state.economy.housing);
    const down = round(price * 0.1);
    const closing = round(price * 0.03);
    if (state.checking + state.savings < down + closing) return { ok: false, message: "Buying needs a down payment and closing costs." };
    const score = creditScore(state);
    if (score < 620) return { ok: false, message: "The mortgage was declined because of credit." };
    let need = down + closing;
    const fromCheck = Math.min(state.checking, need);
    state.checking = round(state.checking - fromCheck);
    need -= fromCheck;
    state.savings = round(state.savings - need);
    const principal = price - down;
    const rate = state.economy.rates + (score >= 740 ? 0 : 0.01);
    const payment = mortgagePayment(principal, rate, 30);
    state.debts = state.debts.filter((d) => d.kind !== "mortgage");
    state.debts.push({ id: "mortgage", name: "Mortgage", balance: principal, rate, payment, kind: "mortgage", years: 30 });
    state.ownedHome = { id: listing.id, value: price, price };
    state.housing = { id: listing.id, kind: listing.kind, rent: 0, mortgage: payment, utilities: listing.utilities, insurance: listing.insurance, maintenance: listing.maintenance, tax: round(price * listing.taxRate / 12), neighborhood: listing.neighborhood, location: listing.location };
    state.location = listing.location;
    state.credit.inquiries += 1;
    log(state, "Bought a " + listing.kind + " in " + listing.neighborhood + ".");
    explain(state, "mortgage");
    return { ok: true, message: "Home purchased. Mortgage payment is " + money(payment) + "." };
  }

  function sellHome(state) {
    if (!state.ownedHome) return { ok: false, message: "You do not own a home." };
    const mortgage = state.debts.find((d) => d.kind === "mortgage");
    const proceeds = state.ownedHome.value - (mortgage ? mortgage.balance : 0) - state.ownedHome.value * 0.06;
    state.debts = state.debts.filter((d) => d.kind !== "mortgage");
    state.checking = round(state.checking + Math.max(0, proceeds));
    log(state, "Sold the home. Net proceeds " + money(Math.max(0, proceeds)) + ".");
    state.ownedHome = null;
    state.housing = starterHousing(state);
    return { ok: true, message: "Home sold." };
  }

  function extraMortgage(state, amount) {
    const mortgage = state.debts.find((d) => d.kind === "mortgage");
    amount = round(amount);
    if (!mortgage) return { ok: false, message: "No mortgage." };
    if (state.checking < amount) return { ok: false, message: "Not enough checking." };
    state.checking = round(state.checking - amount);
    mortgage.balance = round(Math.max(0, mortgage.balance - amount));
    return { ok: true, message: "Extra principal payment posted." };
  }

  function transfer(state, from, to, amount) {
    amount = round(amount);
    if (!(amount > 0)) return { ok: false, message: "Enter an amount." };
    if (state[from] == null || state[to] == null) return { ok: false, message: "Unknown account." };
    if (state[from] < amount) return { ok: false, message: "Not enough in " + from + "." };
    state[from] = round(state[from] - amount);
    state[to] = round(state[to] + amount);
    return { ok: true, message: "Moved " + money(amount) + " to " + to + "." };
  }

  function invest(state, kind, amount) {
    amount = round(amount);
    if (state.checking < amount || amount <= 0) return { ok: false, message: "Not enough checking." };
    const price = kind === "bond" ? state.market.bond : kind === "stock" ? state.market.index * (0.8 + rng(state) * 0.4) : state.market.index;
    state.checking = round(state.checking - amount);
    const existing = state.investments.find((h) => h.kind === kind);
    if (existing) {
      existing.units += amount / price;
      existing.value = round(existing.units * price);
    } else state.investments.push({ kind, units: amount / price, value: amount, price });
    explain(state, "invest");
    return { ok: true, message: "Bought " + kind + ". The price is simulated and labeled Simulated, not Live." };
  }

  function sellInvest(state, kind) {
    const holding = state.investments.find((h) => h.kind === kind);
    if (!holding) return { ok: false, message: "No holding of that kind." };
    state.checking = round(state.checking + holding.value);
    state.investments = state.investments.filter((h) => h.kind !== kind);
    return { ok: true, message: "Sold " + kind + "." };
  }

  function contributeRetirement(state, amount) {
    amount = round(amount);
    if (state.checking < amount || amount <= 0) return { ok: false, message: "Not enough checking." };
    state.checking = round(state.checking - amount);
    const match = state.job && state.job.benefits ? amount * (state.job.retirementMatch || 0) : 0;
    state.retirement = round(state.retirement + amount + match);
    explain(state, "match");
    return { ok: true, message: "Retirement contribution posted" + (match ? ", including an employer match of " + money(match) : "") + "." };
  }

  function startBusiness(state, category) {
    if (state.business) return { ok: false, message: "A business is already open." };
    const startup = 3500;
    if (state.checking + state.savings < startup) return { ok: false, message: "Startup costs are " + money(startup) + "." };
    let need = startup;
    const from = Math.min(state.checking, need);
    state.checking = round(state.checking - from);
    state.savings = round(state.savings - (need - from));
    state.business = { category: category || "consulting", cash: 1200, equipment: 1800, employees: 0, revenue: 0, profit: 0, months: 0, demand: 1 };
    log(state, "Started a " + state.business.category + " business.");
    explain(state, "cashflow");
    return { ok: true, message: "Business opened." };
  }

  function businessAction(state, action) {
    if (!state.business) return { ok: false, message: "No business." };
    if (action === "hire") {
      if (state.business.cash < 800) return { ok: false, message: "The business needs cash to hire." };
      state.business.employees += 1;
      state.business.cash -= 400;
      return { ok: true, message: "Hired an employee." };
    }
    if (action === "market") {
      if (state.checking < 300) return { ok: false, message: "Not enough personal cash for marketing." };
      state.checking -= 300;
      state.business.demand = round(state.business.demand + 0.08);
      return { ok: true, message: "Marketing raised demand a little." };
    }
    if (action === "close") {
      state.checking = round(state.checking + Math.max(0, state.business.cash));
      log(state, "Closed the business.");
      state.business = null;
      return { ok: true, message: "Business closed." };
    }
    return { ok: false, message: "Unknown business action." };
  }

  function relationshipAction(state, action) {
    if (action === "family") { state.relationships.family = clamp(state.relationships.family + 4, 0, 100); state.freeTime = clamp(state.freeTime - 4, 0, 100); }
    if (action === "friends") { state.relationships.friends = clamp(state.relationships.friends + 4, 0, 100); state.stress = clamp(state.stress - 3, 0, 100); }
    if (action === "date") { state.relationships.partner = clamp(state.relationships.partner + 8, 0, 100); state.freeTime = clamp(state.freeTime - 3, 0, 100); }
    if (action === "marry") {
      if (state.relationships.partner < 70) return { ok: false, message: "The relationship is not ready for marriage." };
      state.relationships.married = true;
      state.household = 2 + state.children;
      log(state, "Married.");
    }
    if (action === "child") {
      if (!state.relationships.married) return { ok: false, message: "This life records a child after marriage." };
      state.children += 1;
      state.household = 2 + state.children;
      log(state, "A child joined the household.");
    }
    if (action === "hobby") { state.stress = clamp(state.stress - 5, 0, 100); state.health = clamp(state.health + 1, 0, 100); }
    return { ok: true, message: "Time spent on " + action + "." };
  }

  function explain(state, id) {
    if (!state.explanations.includes(id)) state.explanations.push(id);
  }

  function happiness(state) {
    const security = clamp(50 + (state.checking + state.savings) / 200 - debtTotal(state) / 400, 0, 100);
    const work = state.job ? clamp(70 - state.stress / 3, 0, 100) : 40;
    const ties = (state.relationships.family + state.relationships.friends + state.relationships.partner) / 3;
    return Math.round((security + work + ties + state.health + state.freeTime) / 5);
  }

  function snapshot(state) {
    state.history.netWorth.push(netWorth(state));
    state.history.income.push(state.job ? state.job.salary : 0);
    state.history.expenses.push(expenseTotal(state));
    state.history.netWorth = state.history.netWorth.slice(-120);
    state.history.income = state.history.income.slice(-120);
    state.history.expenses = state.history.expenses.slice(-120);
  }

  function payDebt(state) {
    state.debts.forEach((debt) => {
      if (debt.balance <= 0) return;
      const interest = round(debt.balance * debt.rate / 12);
      debt.balance = round(debt.balance + interest);
      const pay = Math.min(debt.payment, debt.balance);
      if (state.checking >= pay) {
        state.checking = round(state.checking - pay);
        debt.balance = round(debt.balance - pay);
        state.credit.onTime += 1;
      } else {
        state.credit.missed += 1;
        state.stress = clamp(state.stress + 4, 0, 100);
      }
    });
    state.debts = state.debts.filter((d) => d.balance > 1);
    if (state.housing && state.housing.mortgage) {
      const mortgage = state.debts.find((d) => d.kind === "mortgage");
      state.housing.mortgage = mortgage ? mortgage.payment : 0;
    }
    if (state.card && state.card.balance > 0) {
      const interest = round(state.card.balance * state.card.apr / 12);
      state.card.balance = round(state.card.balance + interest);
      const pay = Math.min(state.card.balance, Math.max(25, state.card.balance * 0.04));
      if (state.checking >= pay) {
        state.checking = round(state.checking - pay);
        state.card.balance = round(state.card.balance - pay);
        state.credit.onTime += 1;
      } else state.credit.missed += 1;
    }
  }

  function updateMarket(state) {
    const shock = (rng(state) - 0.48) * 0.08 + state.economy.growth / 12;
    state.market.index = round(Math.max(20, state.market.index * (1 + shock)));
    state.market.bond = round(Math.max(20, state.market.bond * (1 + state.economy.rates / 24 + (rng(state) - 0.5) * 0.01)));
    state.market.history.push(state.market.index);
    state.market.history = state.market.history.slice(-120);
    state.investments.forEach((h) => {
      const price = h.kind === "bond" ? state.market.bond : state.market.index;
      h.price = price;
      h.value = round(h.units * price);
    });
    state.retirement = round(state.retirement * (1 + shock * 0.6 + 0.002));
  }

  function maybeEconomy(state) {
    if (rng(state) > 0.18) return;
    const event = C.economicEvents[Math.floor(rng(state) * C.economicEvents.length)];
    state.economy.inflation = clamp(state.economy.inflation + event.inflation, -0.01, 0.12);
    state.economy.rates = clamp(state.economy.rates + event.rates, 0.01, 0.16);
    state.economy.unemployment = clamp(state.economy.unemployment + event.unemployment, 0.02, 0.16);
    state.economy.growth = clamp(state.economy.growth + event.growth, -0.06, 0.08);
    state.economy.priceLevel = round((state.economy.priceLevel || 1) * (1 + state.economy.inflation / 12));
    if (event.fuel) state.economy.fuel = clamp(state.economy.fuel + event.fuel, 0.6, 2);
    if (event.housing) state.economy.housing = clamp(state.economy.housing + event.housing, 0.6, 1.8);
    note(state, event.title + ". The economy changed.");
    log(state, "Economic event: " + event.title + ".");
  }

  function pickEvent(state) {
    const pool = C.events.filter((event) => {
      if (event.category === "career" && !state.job) return false;
      if (event.category === "business" && !state.business) return false;
      if (event.category === "transportation" && !state.vehicles.length) return false;
      if (event.category === "housing" && !state.housing) return false;
      if (event.category === "education" && !(state.education && state.education.enrolled)) return false;
      return true;
    });
    if (!pool.length || rng(state) > 0.42) return null;
    return pool[Math.floor(rng(state) * pool.length)];
  }

  function resolveEvent(state, choiceIndex) {
    const event = state.pending;
    if (!event) return { ok: false, message: "No event is waiting." };
    const choice = event.choices[choiceIndex];
    if (!choice) return { ok: false, message: "Choose a response." };
    if (event.category === "financial") {
      const cost = 180 + Math.round(rng(state) * 400);
      if (choiceIndex === 0) state.checking = round(Math.max(0, state.checking - cost));
      if (choiceIndex === 1) state.savings = round(Math.max(0, state.savings - cost));
      if (choiceIndex === 2) {
      if (!state.card) state.card = { balance: 0, limit: 1500, apr: 0.22 };
      state.card.balance = round(state.card.balance + cost);
      state.flags.hadCard = true;
      }
      note(state, choice + ". Cost " + money(cost) + ".");
    } else if (event.category === "career") {
      if (choiceIndex === 0 && state.job) {
        state.job.salary = Math.round(state.job.salary * 1.12);
        state.location = state.location === "seattle" ? "portland" : "seattle";
        state.relationships.family = clamp(state.relationships.family - 6, 0, 100);
        log(state, "Relocated for a higher salary.");
      } else if (choiceIndex === 1) note(state, "You asked to stay remote. The employer may not agree next time.");
      else if (choiceIndex === 2 && state.job) { state.checking = round(state.checking + 1500); note(state, "A relocation package added cash."); }
      else note(state, "You declined the offer.");
      explain(state, "move");
    } else if (event.category === "education" && state.education) {
      if (choiceIndex === 0) { state.workHours = Math.max(0, state.workHours - 8); state.education.performance += 6; }
      if (choiceIndex === 1) { state.checking = round(Math.max(0, state.checking - 80)); state.education.performance += 4; }
      if (choiceIndex === 2) state.education.performance -= 5;
    } else if (event.category === "housing" && state.housing && state.housing.rent) {
      if (choiceIndex === 0) state.housing.rent = Math.round(state.housing.rent * 1.06);
      if (choiceIndex === 1) state.housing.rent = Math.round(state.housing.rent * 1.02);
      if (choiceIndex === 2) state.housing = starterHousing(state);
    } else if (event.category === "transportation" && state.vehicles[0]) {
      if (choiceIndex === 0) { state.checking = round(Math.max(0, state.checking - 420)); state.vehicles[0].condition = clamp(state.vehicles[0].condition + 8, 0, 100); }
      if (choiceIndex === 1) state.vehicles[0].reliability = clamp(state.vehicles[0].reliability - 12, 0, 100);
      if (choiceIndex === 2) sellVehicle(state, state.vehicles[0].id);
    } else if (event.category === "family") {
      if (choiceIndex === 0) { state.checking = round(Math.max(0, state.checking - 200)); state.relationships.family = clamp(state.relationships.family + 5, 0, 100); }
      if (choiceIndex === 1) state.relationships.family = clamp(state.relationships.family + 3, 0, 100);
      if (choiceIndex === 2) state.relationships.family = clamp(state.relationships.family - 4, 0, 100);
    } else if (event.category === "relationships") {
      if (choiceIndex === 0) { state.relationships.partner = clamp(state.relationships.partner + 5, 0, 100); state.relationships.friends = clamp(state.relationships.friends + 2, 0, 100); }
      if (choiceIndex === 1) state.stress = clamp(state.stress + 3, 0, 100);
      if (choiceIndex === 2) state.relationships.friends = clamp(state.relationships.friends + 2, 0, 100);
    } else if (event.category === "health") {
      if (choiceIndex === 0) { state.checking = round(Math.max(0, state.checking - 90)); state.health = clamp(state.health + 3, 0, 100); }
      if (choiceIndex === 1) state.health = clamp(state.health - 4, 0, 100);
      if (choiceIndex === 2) { state.checking = round(Math.max(0, state.checking - 220)); state.health = clamp(state.health + 2, 0, 100); }
      explain(state, "healthcost");
    } else if (event.category === "business" && state.business) {
      if (choiceIndex === 0) state.business.demand = round(Math.max(0.5, state.business.demand - 0.02));
      if (choiceIndex === 1) businessAction(state, "market");
    } else if (event.category === "economic") {
      if (choiceIndex === 1 && state.debts[0] && state.checking > 100) {
        state.checking = round(state.checking - 100);
        state.debts[0].balance = round(Math.max(0, state.debts[0].balance - 100));
      }
    }
    log(state, event.title + ": " + choice + ".");
    state.pending = null;
    return { ok: true, message: choice };
  }

  function advanceMonth(state) {
    if (state.ended) return { ok: false, message: "This life has ended.", paused: false };
    if (state.pending) return { ok: false, message: "Resolve the current event first.", paused: true };

    state.month += 1;
    if (state.month > 12) { state.month = 1; state.year += 1; state.age += 1; }
    state.monthsLived += 1;
    state.credit.months += 1;

    let gross = 0;
    if (state.job) gross += state.job.salary;
    if (state.education && state.education.stipend) gross += state.education.stipend;
    if (state.flags.familyHelp && state.monthsLived < 18 && rng(state) > 0.15) gross += state.flags.familyHelp;
    const pay = takeHome(state, gross);
    state.checking = round(state.checking + pay.net);
    state.lifetime.earnings = round(state.lifetime.earnings + pay.gross);
    state.lifetime.taxes = round(state.lifetime.taxes + pay.tax);

    if (state.business) {
      const revenue = round((1800 + state.business.employees * 1400) * state.business.demand * (1 + state.economy.growth));
      const costs = round(700 + state.business.employees * 1600);
      const profit = round(revenue - costs);
      state.business.revenue = revenue;
      state.business.profit = profit;
      state.business.cash = round(state.business.cash + profit);
      state.business.months += 1;
      if (state.business.cash < -2000) {
        log(state, "The business failed and closed.");
        state.business = null;
      } else if (profit > 0) {
        const draw = Math.min(profit, 800);
        state.business.cash = round(state.business.cash - draw);
        state.checking = round(state.checking + draw);
      }
    }

    const costs = livingCosts(state);
    const spend = expenseTotal(state) - costs.debt;
    if (state.checking >= spend) state.checking = round(state.checking - spend);
    else {
      const short = round(spend - state.checking);
      state.checking = 0;
      if (state.savings >= short) state.savings = round(state.savings - short);
      else {
        state.savings = 0;
        if (!state.card) state.card = { balance: 0, limit: 1000, apr: 0.24 };
        state.card.balance = round(state.card.balance + short);
        state.flags.hadCard = true;
        note(state, "Costs exceeded cash. The shortfall went to a card.");
      }
    }
    state.lifetime.spent = round(state.lifetime.spent + spend);
    const salesTax = round(spend * 0.04);
    if (state.checking >= salesTax) state.checking = round(state.checking - salesTax);

    payDebt(state);
    if (state.flags.lease) {
      if (state.checking >= state.flags.lease.payment) state.checking = round(state.checking - state.flags.lease.payment);
      state.flags.lease.left -= 1;
      if (state.flags.lease.left <= 0) state.flags.lease = null;
    }

    state.vehicles.forEach((car) => {
      car.mileage += 900;
      car.condition = clamp(car.condition - 0.4, 20, 100);
      car.value = round(Math.max(600, car.value * 0.992));
      if (car.value > car.mileage) car.value = car.value;
      car.fuel = Math.round(car.fuel * (0.98 + state.economy.fuel * 0.02));
    });
    if (state.ownedHome) state.ownedHome.value = round(state.ownedHome.value * (1 + (state.economy.housing - 1) * 0.01 + state.economy.inflation / 24));

    updateMarket(state);
    maybeEconomy(state);

    if (state.education && state.education.enrolled) {
      const load = state.studyHours + (state.job ? 8 : 0) - (state.stress > 70 ? 6 : 0);
      state.education.performance = clamp(state.education.performance + (load >= 16 ? 2 : -3) + (rng(state) - 0.5) * 4, 0, 100);
      state.education.left -= 1;
      if (state.education.performance < 45) note(state, "Course performance is low. A failed term is possible.");
      if (state.education.left <= 0) {
        if (state.education.performance >= 55) {
          const kind = state.education.kind === "apprenticeship" ? "apprenticeship" : state.education.kind === "trade" || state.education.kind === "certificate" ? "trade" : "degree";
          state.credentials.push({ field: state.education.field, kind, name: state.education.name });
          state.flags.finishedProgram = true;
          state.skills += 2;
          log(state, "Completed " + state.education.name + ".");
          state.education = null;
        } else {
          note(state, "The program ended without a credential because performance stayed low.");
          log(state, "Left a program without graduating.");
          state.education = null;
        }
      }
    }

    if (state.job && state.job.industry !== "military") {
      state.jobMonths += 1;
      state.experience = round(state.experience + 1 / 12);
      if (state.jobMonths > 0 && state.jobMonths % 12 === 0 && rng(state) > 0.35) {
        state.job.salary = Math.round(state.job.salary * 1.04);
        note(state, "Annual raise applied.");
      }
      if (state.jobMonths >= 18 && state.skills >= 3 && rng(state) > 0.7) {
        const occ = occOf(state.job.occupationId);
        if (occ && C.ladders[occ.industry] && occ.level + 1 < C.ladders[occ.industry].length) {
          state.job.title = C.ladders[occ.industry][occ.level + 1];
          state.job.occupationId = occ.industry.replace(/\s+/g, "-") + "-" + (occ.level + 1);
          state.job.salary = Math.round(state.job.salary * 1.12);
          state.skills += 1;
          log(state, "Promoted to " + state.job.title + ".");
        }
      }
      if (state.economy.unemployment > 0.08 && rng(state) < 0.04) {
        log(state, "Laid off from " + state.job.employer + ".");
        note(state, "A layoff ended the job.");
        state.job = null;
        explain(state, "layoff");
      }
      state.stress = clamp(state.stress + (state.job && state.job.hours > 40 ? 2 : 0) - 1, 0, 100);
    }

    if (state.flags.serviceMonths != null && state.job && state.job.industry === "military") {
      state.flags.serviceMonths += 1;
      if (state.flags.serviceMonths >= 36) {
        log(state, "Completed military service and returned to civilian work.");
        state.credentials.push({ field: "logistics", kind: "trade", name: "military service" });
        state.job = null;
        state.flags.serviceMonths = null;
      }
    }

    state.health = clamp(state.health + (state.stress > 65 ? -1 : 0) - (state.age > 70 ? 0.4 : 0), 0, 100);
    state.relationships.family = clamp(state.relationships.family - 0.3, 0, 100);
    state.relationships.friends = clamp(state.relationships.friends - 0.2, 0, 100);
    state.freeTime = clamp(60 - (state.job ? 18 : 0) - (state.education && state.education.enrolled ? 12 : 0) - state.children * 6, 5, 80);

    checkGoals(state);
    snapshot(state);

    const event = pickEvent(state);
    if (event) {
      state.pending = event;
      return { ok: true, paused: true, message: event.title };
    }

    if (state.health <= 0 || (state.age >= 78 && rng(state) < (state.age - 74) * 0.01)) {
      endLife(state);
      return { ok: true, paused: true, ended: true, message: "This life has ended." };
    }
    return { ok: true, paused: false, message: MONTHS[state.month - 1] + " " + state.year + "." };
  }

  function advance(state, months) {
    const notes = [];
    for (let i = 0; i < months; i += 1) {
      const result = advanceMonth(state);
      notes.push(result.message);
      if (!result.ok || result.paused) return { ok: result.ok, paused: true, message: result.message, notes };
    }
    return { ok: true, paused: false, message: months === 1 ? "Advanced 1 month." : "Advanced " + months + " months.", notes };
  }

  function checkGoals(state) {
    const done = [];
    if (state.savings + state.emergency >= 5000) done.push("save-5k");
    if (state.flags.hadCard && (!state.card || state.card.balance <= 0)) done.push("debt-free-card");
    if (state.emergency >= expenseTotal(state) * 3) done.push("emergency");
    if (state.jobMonths >= 12) done.push("first-job");
    if (state.flags.finishedProgram) done.push("finish-school");
    if (state.vehicles.some((v) => v.condition >= 70)) done.push("buy-car");
    if (state.ownedHome) done.push("buy-home");
    if (state.ownedHome && !state.debts.some((d) => d.kind === "mortgage")) done.push("mortgage-free");
    if (state.job && /senior|principal|manager|director|lead/i.test(state.job.title)) done.push("promotion");
    if (state.business) done.push("start-business");
    if (state.relationships.married) done.push("marry");
    if (state.children) done.push("child");
    if (state.retirement >= 250000) done.push("retire-save");
    if (state.investments.reduce((s, h) => s + h.value, 0) >= 10000) done.push("invest-10k");
    if (creditScore(state) >= 700) done.push("credit-700");
    done.forEach((id) => {
      if (!state.achievements.includes(id)) {
        state.achievements.push(id);
        const goal = C.goals.find((g) => g.id === id);
        if (goal) log(state, "Goal reached: " + goal.title + ".");
      }
    });
  }

  function endLife(state) {
    state.ended = true;
    state.report = {
      name: state.name,
      age: state.age,
      earnings: state.lifetime.earnings,
      taxes: state.lifetime.taxes,
      debt: debtTotal(state),
      netWorth: netWorth(state),
      homes: state.ownedHome ? 1 : 0,
      vehicles: state.vehicles.length,
      business: !!state.flags.hadBusiness || !!state.business,
      credentials: state.credentials.map((c) => c.name),
      retirement: state.retirement,
      married: state.relationships.married,
      children: state.children,
      goals: state.achievements.slice(),
      timeline: state.timeline.slice(0, 24),
    };
    log(state, "End of life at age " + state.age + ".");
  }

  function season(month) {
    if (month <= 2 || month === 12) return "Winter";
    if (month <= 5) return "Spring";
    if (month <= 8) return "Summer";
    return "Fall";
  }

  function stage(age) {
    if (age < 25) return "Independence";
    if (age < 35) return "Stability";
    if (age < 50) return "Established adulthood";
    if (age < 65) return "Later-life preparation";
    return "Retirement years";
  }

  function finishLife(state) {
    endLife(state);
    return { ok: true, message: "This life has ended." };
  }

  root.LifeEngine = {
    finishLife,
    MONTHS, money, round, createLife, advance, advanceMonth, resolveEvent,
    applyProgram, startInterview, answerInterview, negotiate, acceptOffer, quitJob,
    buyVehicle, sellVehicle, rentHome, buyHome, sellHome, extraMortgage, transfer,
    invest, sellInvest, contributeRetirement, startBusiness, businessAction, relationshipAction,
    qualified, creditScore, debtTotal, netWorth, livingCosts, expenseTotal, takeHome,
    mortgagePayment, happiness, season, stage, locOf, federalTax,
  };
})(typeof window !== "undefined" ? window : globalThis);
