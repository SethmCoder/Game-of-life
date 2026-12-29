(function (root) {
  const C = root.LifeContent;
  const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];

  function round(n) { return Math.round((Number(n) || 0) * 100) / 100; }
  function money(n) {
    const v = round(n);
    return (v < 0 ? "-$" : "$") + Math.abs(v).toLocaleString("en-US", { minimumFractionDigits: 0, maximumFractionDigits: 0 });
  }

  function moneyExact(n) {
    const v = round(n);
    return (v < 0 ? "-$" : "$") + Math.abs(v).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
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
    const prices = (state.economy && state.economy.priceLevel) || 1;
    const shared = state.flags && state.flags.sharedCosts ? 0.7 : 1;
    const rent = state.housing ? (state.housing.rent || 0) : 0;
    const mortgage = state.housing ? (state.housing.mortgage || 0) : 0;
    const housingOther = state.housing ? ((state.housing.utilities || 0) + (state.housing.insurance || 0) + (state.housing.maintenance || 0) + (state.housing.tax || 0)) * prices : 0;
    const housing = (rent + mortgage + housingOther) * shared;
    const foodLevel = state.budget && state.budget.food ? state.budget.food : 1;
    const spendLevel = state.budget && state.budget.spend ? state.budget.spend : 1;
    const food = 280 * loc.col * prices * (state.household || 1) * foodLevel * (state.flags && state.flags.sharedCosts ? 0.85 : 1);
    const transport = (state.vehicles.length ? state.vehicles.reduce((sum, v) => sum + v.fuel + v.insurance + 25, 0) : 70 * loc.col) * prices;
    const health = (40 * loc.col + (state.age > 64 ? 90 : 0) + policyPremiums(state)) * prices;
    const lifestyle = 80 * loc.col * spendLevel * prices;
    const tuition = state.education && state.education.enrolled ? state.education.tuition : 0;
    const family = (state.children || 0) * 420 * loc.col * prices;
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
      pendingScenario: null,
      scenarioResults: [],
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
      budget: { food: 1, spend: 1 },
    };
    applyScenario(state, scenario);
    if (state.job) state.flags.startIndustry = state.job.industry;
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
    return { id: "starter-rent", kind: "apartment", rent, utilities: 110, insurance: 12, maintenance: 0, tax: 0, commute: 28, neighborhood: "Starter apartment", location: state.location };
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
      salary: Math.round(salary * ((state.economy && state.economy.priceLevel) || 1)),
      hours: listing.hours,
      benefits: listing.benefits,
      vacation: listing.vacation,
      retirementMatch: listing.retirementMatch,
      location: listing.location,
      level: listing.experience,
      stability: listing.stability || "market",
    };
    state.jobMonths = 0;
    state.workHours = listing.hours;
    if (listing.location && listing.location !== state.location && !listing.remote) {
      note(state, "This job is in " + listing.location + ". You still live in " + state.location + " until you move.");
    }
    if (!state.flags.startIndustry) state.flags.startIndustry = listing.industry;
    if (!silent) log(state, "Started as " + listing.title + " at " + listing.employer + " for " + money(salary) + " a month.");
  }

  function interviewQuestions(listing) {
    const payLead = listing.industry === "hospitality" || listing.industry === "transportation";
    return [
      { q: "Why do you want this job?", options: [
        { id: "why-fit", text: "The work matches what I have practiced, and I want to grow in this team.", score: listing.industry === "software" ? 2 : 1 },
        { id: "why-pay", text: "I need reliable pay, and I can do the hours.", score: payLead ? 2 : 0 },
        { id: "why-learn", text: "I want to learn the work and I can show related effort.", score: 1 },
      ] },
      { q: "Tell us about a difficult problem.", options: [
        { id: "prob-blame", text: "Other people caused it, so I waited.", score: 0 },
        { id: "prob-steps", text: "I broke it into steps, asked for the missing fact, and checked the result.", score: 2 },
        { id: "prob-solo", text: "I stayed late and fixed it alone without telling anyone.", score: listing.stability === "steady" ? 0 : 1 },
      ] },
      { q: "A colleague disagreed with your approach. What did you do?", options: [
        { id: "talk-listen", text: "I asked what they saw, then we tested the safer option.", score: 2 },
        { id: "talk-win", text: "I held my position until they agreed.", score: 0 },
        { id: "talk-manager", text: "I asked a manager to decide before we lost more time.", score: 1 },
      ] },
      { q: "What are your salary expectations?", options: [
        { id: "pay-low", text: "Anything above the bottom of the range.", score: 1 },
        { id: "pay-mid", text: "Near the middle of the posted range, based on the work.", score: 2 },
        { id: "pay-high", text: "Above the posted range, with no flexibility.", score: 0 },
      ] },
    ];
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
      questions: interviewQuestions(listing),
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
    const passed = interview.score + market >= 5;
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
    if (ask === "bonus") {
      const bonus = state.economy.unemployment < 0.06 ? 800 : 250;
      state.offer.bonus = (state.offer.bonus || 0) + bonus;
      return { ok: true, message: "Signing bonus set to " + money(state.offer.bonus) + "." };
    }
    if (ask === "benefits" && !listing.benefits) {
      state.offer.benefits = true;
      return { ok: true, message: "The offer now includes benefits." };
    }
    if (ask === "hours" && listing.hours > 32) {
      state.offer.hours = listing.hours - 4;
      state.offer.salary = Math.round(state.offer.salary * 0.92);
      return { ok: true, message: "Hours reduced. Salary adjusted to " + money(state.offer.salary) + "." };
    }
    return { ok: false, message: "That request was declined." };
  }

  function acceptOffer(state) {
    if (!state.offer) return { ok: false, message: "No offer is open." };
    const listing = C.jobs.find((j) => j.id === state.offer.jobId);
    if (state.job) log(state, "Left " + state.job.title + ".");
    hire(state, listing, state.offer.salary, false);
    state.job.vacation = state.offer.vacation;
    if (state.offer.hours) state.job.hours = state.offer.hours;
    if (state.offer.benefits) state.job.benefits = true;
    if (state.offer.remote) state.job.remote = true;
    if (state.offer.bonus) state.checking = round(state.checking + state.offer.bonus);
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
      if (state.checking + state.savings < down) return { ok: false, message: "Financing needs a 10% down payment of " + money(down) + "." };
      let downNeed = down;
      const downFromCheck = Math.min(state.checking, downNeed);
      state.checking = round(state.checking - downFromCheck);
      downNeed -= downFromCheck;
      state.savings = round(state.savings - downNeed);
      const principal = price - down;
      const rate = score >= 720 ? 0.06 : score >= 640 ? 0.09 : 0.14;
      const payment = mortgagePayment(principal, rate, 5);
      state.debts.push({ id: "car-" + listing.id, name: listing.make + " loan", balance: principal, rate, payment, kind: "auto" });
      state.credit.inquiries += 1;
      state.flags.hadDebt = true;
      explain(state, "debt");
      listing.financedPayment = payment;
    } else if (how === "lease") {
      if (state.flags.lease) return { ok: false, message: "Return the current lease before starting another." };
      const monthly = round(price * 0.018);
      if (state.checking < monthly) return { ok: false, message: "The first lease payment is " + money(monthly) + "." };
      state.flags.lease = { name: listing.year + " " + listing.make + " " + listing.model, payment: monthly, left: 36, vehicleId: listing.id };
      state.checking = round(state.checking - monthly);
      explain(state, "lease");
    } else return { ok: false, message: "Choose cash, finance, or lease." };
    state.vehicles.push({
      id: listing.id, name: listing.year + " " + listing.make + " " + listing.model,
      value: how === "lease" ? 0 : price, condition: listing.condition, mileage: listing.mileage, mpg: listing.mpg,
      fuelBase: listing.powertrain === "electric" ? 45 : 120,
      fuel: Math.round((listing.powertrain === "electric" ? 45 : 120) * state.economy.fuel),
      insurance: listing.insurance, reliability: listing.reliability, leased: how === "lease",
    });
    log(state, "Acquired " + listing.year + " " + listing.make + " " + listing.model + " by " + how + ".");
    const financed = state.debts.find((debt) => debt.id === "car-" + listing.id);
    return { ok: true, message: how === "lease" ? "Lease started. You can use the car. You do not own it." : how === "finance" ? "Vehicle financed. Down payment " + money(round(price * 0.1)) + ". Loan payment " + money(financed ? financed.payment : 0) + " a month." : "Vehicle bought with cash." };
  }

  function sellVehicle(state, vehicleId) {
    const index = state.vehicles.findIndex((v) => v.id === vehicleId);
    if (index < 0) return { ok: false, message: "You do not own that vehicle." };
    const car = state.vehicles[index];
    if (car.leased) return { ok: false, message: "A leased car is returned, not sold." };
    state.vehicles.splice(index, 1);
    state.checking = round(state.checking + car.value);
    log(state, "Sold " + car.name + " for " + money(car.value) + ".");
    return { ok: true, message: "Sold for " + money(car.value) + "." };
  }

  function rentHome(state, homeId, opening) {
    const listing = C.housing.find((h) => h.id === homeId);
    if (!listing || !listing.rent) return { ok: false, message: "That listing is not for rent." };
    const income = state.job ? state.job.salary : 0;
    if (!opening && income < listing.rent * 2.2 && creditScore(state) < 640) return { ok: false, message: "The application was declined on income and credit." };
    const deposit = listing.rent;
    const move = Math.round(400 * locOf(state).col);
    if (state.checking + state.savings < deposit + move) return { ok: false, message: "Moving needs the deposit and moving costs." };
    let need = deposit + move;
    const fromCheck = Math.min(state.checking, need);
    state.checking = round(state.checking - fromCheck);
    need -= fromCheck;
    state.savings = round(state.savings - need);
    if (state.ownedHome) return { ok: false, message: "Sell the owned home before renting." };
    state.housing = { id: listing.id, kind: listing.kind, rent: listing.rent, utilities: listing.utilities, insurance: listing.insurance, maintenance: 0, tax: 0, commute: listing.commute, neighborhood: listing.neighborhood, location: listing.location, deposit };
    state.flags.housingChoice = listing.neighborhood + " rent " + listing.rent;
    state.location = listing.location;
    log(state, "Rented " + (/^[aeiou]/i.test(listing.kind) ? "an " : "a ") + listing.kind + " in " + listing.neighborhood + ".");
    explain(state, "rent");
    return { ok: true, message: "Lease started. Deposit and moving costs were paid." };
  }

  function mortgageOffers(state, homeId) {
    const listing = C.housing.find((home) => home.id === homeId);
    if (!listing || !listing.price) return [];
    const price = Math.round(listing.price * state.economy.housing);
    const closing = round(price * 0.03);
    const score = creditScore(state);
    const base = state.economy.rates + (score >= 740 ? 0 : 0.01);
    return [
      { id: "mortgage-30", lender: "Harbor Mutual", downRate: 0.1, years: 30, rate: base + 0.004 },
      { id: "mortgage-15", lender: "Cedar Credit", downRate: 0.2, years: 15, rate: Math.max(0.03, base - 0.004) },
    ].map((offer) => {
      const down = round(price * offer.downRate);
      const principal = price - down;
      const payment = mortgagePayment(principal, offer.rate, offer.years);
      const interest = round(payment * offer.years * 12 - principal);
      return { id: offer.id, lender: offer.lender, down, closing, years: offer.years, rate: offer.rate, payment, interest, due: down + closing, price };
    });
  }

  function mortgageDecision(state) {
    const offers = mortgageOffers(state, state.flags.openingBuyPick);
    return {
      kind: "mortgage",
      title: "Which mortgage?",
      teach: "The home is not bought yet. Compare the down payment, the monthly payment, and the total interest before you confirm. A lower monthly payment can still cost more interest. Neither offer is always the better one. Buying is not always better than renting.",
      options: offers.map((offer) => ({
        id: offer.id,
        title: offer.lender,
        art: offer.years === 15 ? "mortgageShort" : "mortgage",
        subtitle: offer.years + "-year mortgage",
        available: state.checking + state.savings >= offer.due && creditScore(state) >= 620,
        facts: [
          ["Down payment", money(offer.down)],
          ["Closing costs", money(offer.closing)],
          ["Rate", Math.round(offer.rate * 1000) / 10 + "%"],
          ["Monthly payment", money(offer.payment)],
          ["Total interest", money(offer.interest)],
        ],
      })),
    };
  }

  function buyHome(state, homeId, offerId) {
    const listing = C.housing.find((h) => h.id === homeId);
    if (!listing || !listing.price) return { ok: false, message: "That listing is not for sale." };
    const offers = mortgageOffers(state, homeId);
    const offer = offers.find((item) => item.id === offerId) || offers[0];
    if (!offer) return { ok: false, message: "That listing is not for sale." };
    const price = offer.price;
    const down = offer.down;
    const closing = offer.closing;
    if (state.checking + state.savings < down + closing) return { ok: false, message: "Buying needs a down payment and closing costs." };
    const score = creditScore(state);
    if (score < 620) return { ok: false, message: "The mortgage was declined because of credit." };
    let need = down + closing;
    const fromCheck = Math.min(state.checking, need);
    state.checking = round(state.checking - fromCheck);
    need -= fromCheck;
    state.savings = round(state.savings - need);
    const principal = price - down;
    const rate = offer.rate;
    const payment = offer.payment;
    const years = offer.years;
    state.debts = state.debts.filter((d) => d.kind !== "mortgage");
    state.debts.push({ id: "mortgage", name: offer.lender + " mortgage", balance: principal, rate, payment, kind: "mortgage", years });
    state.ownedHome = { id: listing.id, value: price, price };
    state.housing = { id: listing.id, kind: listing.kind, rent: 0, mortgage: payment, utilities: listing.utilities, insurance: listing.insurance, maintenance: listing.maintenance, tax: round(price * listing.taxRate / 12), neighborhood: listing.neighborhood, location: listing.location };
    state.location = listing.location;
    state.credit.inquiries += 1;
    log(state, "Bought a " + listing.kind + " in " + listing.neighborhood + ".");
    explain(state, "mortgage");
    return { ok: true, message: "Home purchased with " + offer.lender + ". Mortgage payment is " + money(payment) + ". Total interest is " + money(offer.interest) + "." };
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

  const BUSINESS = {
    consulting: { startup: 2800, equipment: 900, premises: 0, insurance: 40, revenue: 2100 },
    technology: { startup: 5200, equipment: 2400, premises: 420, insurance: 70, revenue: 2800 },
    retail: { startup: 6400, equipment: 1800, premises: 900, insurance: 90, revenue: 3200 },
    construction: { startup: 7000, equipment: 3200, premises: 280, insurance: 110, revenue: 3400 },
    manufacturing: { startup: 9000, equipment: 4800, premises: 700, insurance: 130, revenue: 3800 },
    transportation: { startup: 5600, equipment: 2600, premises: 240, insurance: 120, revenue: 3000 },
    hospitality: { startup: 7800, equipment: 2200, premises: 1100, insurance: 100, revenue: 3500 },
    "professional services": { startup: 3400, equipment: 800, premises: 180, insurance: 50, revenue: 2400 },
  };

  function startBusiness(state, category) {
    if (state.business) return { ok: false, message: "A business is already open." };
    const plan = BUSINESS[category] || BUSINESS.consulting;
    const startup = plan.startup;
    if (state.checking + state.savings < startup) return { ok: false, message: "Startup costs are " + money(startup) + "." };
    let need = startup;
    const from = Math.min(state.checking, need);
    state.checking = round(state.checking - from);
    state.savings = round(state.savings - (need - from));
    state.business = {
      category: category || "consulting",
      cash: round(startup * 0.25),
      equipment: plan.equipment,
      premises: plan.premises,
      insurance: plan.insurance,
      baseRevenue: plan.revenue,
      employees: 0,
      revenue: 0,
      profit: 0,
      months: 0,
      demand: 1,
      loan: 0,
      loanPayment: 0,
    };
    state.flags.hadBusiness = true;
    log(state, "Started a " + state.business.category + " business.");
    explain(state, "cashflow");
    return { ok: true, message: "Business opened. Startup cost " + money(startup) + "." };
  }

  function businessAction(state, action) {
    if (!state.business) return { ok: false, message: "No business." };
    if (action === "hire") {
      if (state.business.cash < 800) return { ok: false, message: "The business needs cash to hire." };
      state.business.employees += 1;
      state.business.cash = round(state.business.cash - 400);
      return { ok: true, message: "Hired an employee. Payroll rises next month." };
    }
    if (action === "market") {
      if (state.business.cash < 300 && state.checking < 300) return { ok: false, message: "Marketing needs $300." };
      if (state.business.cash >= 300) state.business.cash = round(state.business.cash - 300);
      else state.checking = round(state.checking - 300);
      state.business.demand = round(state.business.demand + 0.08);
      return { ok: true, message: "Marketing raised demand a little. It does not guarantee sales." };
    }
    if (action === "equipment") {
      if (state.business.cash < 1200) return { ok: false, message: "Equipment costs $1,200 from business cash." };
      state.business.cash = round(state.business.cash - 1200);
      state.business.equipment = round(state.business.equipment + 1200);
      state.business.demand = round(state.business.demand + 0.04);
      return { ok: true, message: "Bought equipment. Capacity rose a little." };
    }
    if (action === "expand") {
      if (state.business.cash < 800) return { ok: false, message: "A larger premises needs $800 from business cash." };
      state.business.cash = round(state.business.cash - 800);
      state.business.premises = round(state.business.premises + 180);
      state.business.demand = round(state.business.demand + 0.06);
      return { ok: true, message: "Premises expanded. Monthly premises cost rose." };
    }
    if (action === "loan") {
      if (state.business.loan > 0) return { ok: false, message: "A business loan is already open." };
      if (creditScore(state) < 600) return { ok: false, message: "The lender declined the business loan." };
      const amount = 4000;
      state.business.loan = amount;
      state.business.loanPayment = mortgagePayment(amount, 0.11, 3);
      state.business.cash = round(state.business.cash + amount);
      state.credit.inquiries += 1;
      return { ok: true, message: "Business loan of " + money(amount) + " added. Payment " + money(state.business.loanPayment) + " a month." };
    }
    if (action === "close") {
      state.checking = round(state.checking + Math.max(0, state.business.cash) - Math.max(0, state.business.loan || 0));
      if (state.business.loan > Math.max(0, state.business.cash)) {
        state.debts.push({ id: "biz-left", name: "Business loan balance", balance: round(state.business.loan - Math.max(0, state.business.cash)), rate: 0.11, payment: 120, kind: "personal" });
      }
      log(state, "Closed the business.");
      state.business = null;
      return { ok: true, message: "Business closed. Remaining cash came back, and any unpaid business loan stayed with you." };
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
    // The yearly price change is applied once a year, not again on each economic event.
    if (event.fuel) state.economy.fuel = clamp(state.economy.fuel + event.fuel, 0.6, 2);
    if (event.housing) state.economy.housing = clamp(state.economy.housing + event.housing, 0.6, 1.8);
    note(state, event.title + ". The economy changed.");
    log(state, "Economic event: " + event.title + ".");
  }

  function pickEvent(state) {
    if ((state.flags.eventWait || 0) > 0) {
      state.flags.eventWait -= 1;
      return null;
    }
    const seen = state.flags.seenEvents || [];
    const interestCats = {
      building: ["housing", "business"],
      care: ["health", "family"],
      numbers: ["financial", "economic"],
      outdoors: ["transportation"],
      teaching: ["education"],
      machines: ["transportation", "career"],
      design: ["career"],
      service: ["relationships", "career"],
    };
    const pool = [];
    C.events.forEach((event) => {
      if (event.category === "career" && !state.job) return;
      if (event.category === "business" && !state.business) return;
      if (event.category === "transportation" && !state.vehicles.length) return;
      if (event.category === "housing" && !state.housing) return;
      if (event.category === "education" && !(state.education && state.education.enrolled)) return;
      if (seen.indexOf(event.id) >= 0) return;
      pool.push(event);
      (state.interests || []).forEach((interest) => {
        if ((interestCats[interest] || []).indexOf(event.category) >= 0) pool.push(event);
      });
    });
    if (!pool.length || rng(state) > 0.28) return null;
    const event = pool[Math.floor(rng(state) * pool.length)];
    state.flags.seenEvents = seen.concat([event.id]).slice(-40);
    state.flags.eventWait = 2;
    return event;
  }

  function spend(state, amount, preferSavings) {
    amount = round(amount);
    if (preferSavings && state.savings >= amount) {
      state.savings = round(state.savings - amount);
      return "savings";
    }
    if (state.checking >= amount) {
      state.checking = round(state.checking - amount);
      return "checking";
    }
    if (state.savings >= amount) {
      state.savings = round(state.savings - amount);
      return "savings";
    }
    const short = round(amount - state.checking - state.savings);
    state.checking = 0;
    state.savings = 0;
    if (!state.card) state.card = { balance: 0, limit: 1500, apr: 0.22 };
    state.card.balance = round(state.card.balance + short);
    state.flags.hadCard = true;
    return "card";
  }

  function resolveEvent(state, choiceIndex) {
    const event = state.pending;
    if (!event) return { ok: false, message: "No event is waiting." };
    const choice = event.choices[choiceIndex];
    if (!choice) return { ok: false, message: "Choose a response." };
    const text = choice.toLowerCase();
    let outcome = choice + ".";

    if (event.id === "career-0" && state.job) {
      if (choiceIndex === 0) {
        state.job.salary = Math.round(state.job.salary * 1.12);
        state.location = state.location === "seattle" ? "portland" : "seattle";
        state.housing = starterHousing(state);
        state.flags.relocated = true;
        state.relationships.family = clamp(state.relationships.family - 6, 0, 100);
        outcome = "You relocated. Salary rose, housing restarted, and family time dropped.";
      } else if (choiceIndex === 1) {
        state.job.remote = rng(state) > 0.45;
        outcome = state.job.remote ? "The employer agreed to remote work. Pay stayed the same." : "The employer declined remote work. You kept the current job.";
      } else if (choiceIndex === 2) {
        state.checking = round(state.checking + 1500);
        outcome = "A relocation package added $1,500. You have not moved yet.";
      } else outcome = "You declined the offer and kept the current job and city.";
      explain(state, "move");
    } else if (event.category === "financial") {
      const cost = 160 + Math.round(rng(state) * 280);
      if (text.indexOf("saving") >= 0 || text.indexOf("emergency") >= 0) {
        spend(state, cost, true);
        outcome = choice + ". " + money(cost) + " came from savings when savings could cover it.";
      } else if (text.indexOf("card") >= 0) {
        if (!state.card) state.card = { balance: 0, limit: 1500, apr: 0.22 };
        state.card.balance = round(state.card.balance + cost);
        state.flags.hadCard = true;
        outcome = choice + ". " + money(cost) + " went on the card and will gather interest.";
        explain(state, "debt");
      } else if (text.indexOf("plan") >= 0 || text.indexOf("delay") >= 0 || text.indexOf("contest") >= 0 || text.indexOf("dispute") >= 0) {
        spend(state, round(cost * 0.4), false);
        state.stress = clamp(state.stress + 2, 0, 100);
        outcome = choice + ". Part of the cost moved to a later month, and stress rose.";
      } else if (text.indexOf("decline") >= 0 || text.indexOf("skip") >= 0 || text.indexOf("ignore") >= 0 || text.indexOf("without") >= 0) {
        state.relationships.friends = clamp(state.relationships.friends - 2, 0, 100);
        outcome = choice + ". No cash left, and the request stayed unmet.";
      } else {
        const from = spend(state, cost, false);
        outcome = choice + ". Cost " + money(cost) + " from " + from + ".";
      }
    } else if (event.category === "career" && state.job) {
      if (choiceIndex === 0) {
        state.job.salary = Math.round(state.job.salary * 1.03);
        state.stress = clamp(state.stress + 2, 0, 100);
        outcome = choice + ". Pay or standing improved a little, and the week got heavier.";
      } else if (choiceIndex === 1) {
        state.stress = clamp(state.stress - 1, 0, 100);
        outcome = choice + ". You protected the current arrangement.";
      } else {
        state.skills += 1;
        outcome = choice + ". You spent time on the longer path.";
      }
    } else if (event.category === "education" && state.education) {
      if (text.indexOf("change major") >= 0) {
        const other = C.programs.find((p) => p.kind === state.education.kind && p.id !== state.education.programId);
        if (other) changeMajor(state, other.id);
        outcome = "You changed program. Some progress carried over.";
      } else if (text.indexOf("apply") >= 0 && event.title.indexOf("Scholarship") >= 0) {
        const result = applyScholarship(state);
        outcome = result.message;
      } else if (choiceIndex === 0) {
        state.studyHours = 20;
        state.education.performance = clamp(state.education.performance + 5, 0, 100);
        outcome = choice + ". Study time rose and performance improved.";
      } else if (choiceIndex === 1) {
        spend(state, 80, false);
        state.education.performance = clamp(state.education.performance + 3, 0, 100);
        outcome = choice + ". A small cost bought some help.";
      } else {
        state.education.performance = clamp(state.education.performance - 4, 0, 100);
        outcome = choice + ". Performance slipped.";
      }
    } else if (event.category === "housing" && state.housing) {
      if (text.indexOf("renew") >= 0 && state.housing.rent) {
        state.housing.rent = Math.round(state.housing.rent * 1.06);
        outcome = "Rent renewed at " + money(state.housing.rent) + ".";
      } else if (text.indexOf("negotiat") >= 0 && state.housing.rent) {
        state.housing.rent = Math.round(state.housing.rent * 1.02);
        outcome = "The landlord accepted a smaller increase. Rent is now " + money(state.housing.rent) + ".";
      } else if (text.indexOf("move") >= 0) {
        state.housing = starterHousing(state);
        outcome = "You moved back to a starter apartment. Moving costs still apply on the next lease.";
      } else if (choiceIndex === 0) {
        outcome = choice + ". The housing issue was handled without a rent change.";
      } else {
        spend(state, 90, false);
        outcome = choice + ". You paid a small housing cost.";
      }
    } else if (event.category === "transportation" && state.vehicles[0]) {
      if (text.indexOf("sell") >= 0) {
        const sold = sellVehicle(state, state.vehicles[0].id);
        outcome = sold.message;
      } else if (choiceIndex === 0) {
        spend(state, 280, false);
        state.vehicles[0].condition = clamp(state.vehicles[0].condition + 8, 0, 100);
        outcome = choice + ". The repair cost cash and improved condition.";
      } else {
        state.vehicles[0].reliability = clamp(state.vehicles[0].reliability - 8, 0, 100);
        outcome = choice + ". Reliability dropped.";
      }
    } else if (event.category === "family" || event.category === "relationships") {
      if (choiceIndex === 0) {
        if (event.category === "family") spend(state, 120, false);
        state.relationships.family = clamp(state.relationships.family + 4, 0, 100);
        state.relationships.friends = clamp(state.relationships.friends + 3, 0, 100);
        state.freeTime = clamp(state.freeTime - 3, 0, 100);
        if (text.indexOf("travel") >= 0 || text.indexOf("go") === 0) state.flags.traveled = true;
        outcome = choice + ". The relationship improved, and time or cash was used.";
      } else if (choiceIndex === 2) {
        state.relationships.family = clamp(state.relationships.family - 3, 0, 100);
        outcome = choice + ". The tie weakened a little.";
      } else {
        state.stress = clamp(state.stress + 2, 0, 100);
        outcome = choice + ". You kept the current schedule.";
      }
    } else if (event.category === "health") {
      if (choiceIndex === 1) {
        state.health = clamp(state.health - 3, 0, 100);
        outcome = choice + ". Waiting saved money now and health slipped.";
      } else {
        spend(state, choiceIndex === 2 ? 180 : 80, false);
        state.health = clamp(state.health + 3, 0, 100);
        outcome = choice + ". Care cost money and health improved.";
      }
      explain(state, "healthcost");
    } else if (event.category === "business" && state.business) {
      if (text.indexOf("hire") >= 0) outcome = businessAction(state, "hire").message;
      else if (text.indexOf("market") >= 0 || text.indexOf("service") >= 0) outcome = businessAction(state, "market").message;
      else if (text.indexOf("loan") >= 0) outcome = businessAction(state, "loan").message;
      else if (text.indexOf("personal cash") >= 0) {
        const move = Math.min(600, state.checking);
        state.checking = round(state.checking - move);
        state.business.cash = round(state.business.cash + move);
        outcome = "Moved " + money(move) + " of personal cash into the business.";
      } else if (choiceIndex === 0) {
        state.business.demand = round(Math.max(0.5, state.business.demand - 0.03));
        outcome = choice + ". Costs or demand were cut.";
      } else outcome = choice + ". The business held its current plan.";
    } else if (event.category === "economic") {
      if (text.indexOf("refinance") >= 0) outcome = refinanceMortgage(state).message;
      else if (text.indexOf("extra") >= 0 && state.debts[0]) {
        const pay = Math.min(100, state.checking, state.debts[0].balance);
        state.checking = round(state.checking - pay);
        state.debts[0].balance = round(state.debts[0].balance - pay);
        outcome = "Paid " + money(pay) + " extra on " + state.debts[0].name + ".";
      } else if (text.indexOf("buy more") >= 0) outcome = invest(state, "index", Math.min(200, state.checking)).message;
      else if (text.indexOf("sell") >= 0 && state.investments[0]) outcome = sellInvest(state, state.investments[0].kind).message;
      else outcome = choice + ". You waited and let the economy move on its own.";
    } else {
      outcome = choice + ". The month continues from here.";
    }

    log(state, event.title + ": " + choice + ".");
    note(state, outcome);
    state.pending = null;
    return { ok: true, message: outcome };
  }

  function payCard(state, amount) {
    amount = round(amount);
    if (!state.card || state.card.balance <= 0) return { ok: false, message: "There is no card balance." };
    if (state.checking < amount || amount <= 0) return { ok: false, message: "Not enough checking." };
    const pay = Math.min(amount, state.card.balance);
    state.checking = round(state.checking - pay);
    state.card.balance = round(state.card.balance - pay);
    state.credit.onTime += 1;
    explain(state, "credit");
    return { ok: true, message: "Paid " + money(pay) + " on the card. Balance is now " + money(state.card.balance) + "." };
  }

  function advanceMonth(state) {
    if (state.ended) return { ok: false, message: "This life has ended.", paused: false };
    if (state.pendingScenario) return { ok: false, message: "See what happened first.", paused: true };
    if (state.pending) return { ok: false, message: "Resolve the current event first.", paused: true };

    state.month += 1;
    if (state.month > 12) {
      state.month = 1;
      state.year += 1;
      state.age += 1;
      applyYearlyPrices(state);
    }
    state.monthsLived += 1;
    state.credit.months += 1;
    if (state.flags.startingMonthlyCosts == null) state.flags.startingMonthlyCosts = expenseTotal(state);

    let gross = 0;
    if (state.job) gross += state.job.salary;
    if (state.education && state.education.stipend) gross += state.education.stipend;
    if (state.flags.familyHelp && state.monthsLived < 18 && rng(state) > 0.15) gross += state.flags.familyHelp;
    const pay = takeHome(state, gross);
    state.checking = round(state.checking + pay.net);
    state.lifetime.earnings = round(state.lifetime.earnings + pay.gross);
    state.lifetime.taxes = round(state.lifetime.taxes + pay.tax);

    if (state.business) {
      const revenue = round((state.business.baseRevenue || 1800) * state.business.demand * (1 + state.business.employees * 0.4) * (1 + state.economy.growth));
      const payroll = state.business.employees * 1700;
      const costs = round((state.business.premises || 0) + (state.business.insurance || 40) + payroll + 220);
      const profit = round(revenue - costs);
      const tax = profit > 0 ? round(profit * 0.12) : 0;
      state.business.revenue = revenue;
      state.business.profit = round(profit - tax);
      state.business.cash = round(state.business.cash + profit - tax);
      if (state.business.loan > 0) {
        const pay = Math.min(state.business.loanPayment || 0, state.business.loan);
        state.business.cash = round(state.business.cash - pay);
        state.business.loan = round(Math.max(0, state.business.loan - pay * 0.7));
      }
      state.business.months += 1;
      if (state.business.profit > 0) state.flags.businessProfitMonths = (state.flags.businessProfitMonths || 0) + 1;
      if (state.business.cash < -2000) {
        log(state, "The business failed and closed.");
        if (state.business.loan > 0) state.debts.push({ id: "biz-fail", name: "Business loan balance", balance: state.business.loan, rate: 0.11, payment: 120, kind: "personal" });
        state.business = null;
      } else if (state.business.profit > 0) {
        const draw = Math.min(state.business.profit, 800);
        state.business.cash = round(state.business.cash - draw);
        state.checking = round(state.checking + draw);
      }
    }
    if (state.flags.retired && state.retirement > 0) {
      const draw = round(Math.min(state.retirement, Math.max(400, state.retirement * 0.04 / 12)));
      state.retirement = round(state.retirement - draw);
      state.checking = round(state.checking + draw);
    }

    if (state.flags.unpaidBills && state.flags.unpaidBills.length) {
      state.flags.unpaidBills.forEach((bill) => {
        const paid = payFromReserves(state, bill.amount);
        const line = bill.label + " came due. Paid " + money(bill.amount) + (paid.from ? " from " + paid.from : "") + ".";
        log(state, line);
        note(state, line);
      });
      state.flags.unpaidBills = [];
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
    applyYearPlan(state);

    if (state.flags.lease) {
      if (state.checking >= state.flags.lease.payment) state.checking = round(state.checking - state.flags.lease.payment);
      else {
        state.stress = clamp(state.stress + 3, 0, 100);
        note(state, "The lease payment was missed.");
      }
      state.flags.lease.left -= 1;
      if (state.flags.lease.left <= 0) {
        state.vehicles = state.vehicles.filter((v) => !v.leased);
        note(state, "The lease ended. The car went back.");
        state.flags.lease = null;
      }
    }

    state.vehicles.forEach((car) => {
      car.mileage += 900;
      car.condition = clamp(car.condition - 0.4, 20, 100);
      car.value = round(Math.max(600, car.value * 0.992));
      if (car.value > car.mileage) car.value = car.value;
      if (car.fuelBase == null) car.fuelBase = car.fuel || 120;
      car.fuel = Math.round(car.fuelBase * (state.economy.fuel || 1));
    });
    if (state.ownedHome) state.ownedHome.value = round(state.ownedHome.value * (1 + (state.economy.housing - 1) * 0.01 + state.economy.inflation / 24));

    updateMarket(state);
    maybeEconomy(state);

    if (state.education && state.education.enrolled) {
      const load = state.studyHours + (state.job ? 8 : 0) - (state.stress > 70 ? 6 : 0);
      state.education.performance = clamp(state.education.performance + (load >= 16 ? 2 : -3) + (rng(state) - 0.5) * 4, 0, 100);
      state.education.left -= 1;
      if (state.education.performance < 45) {
        state.education.failedTerms = (state.education.failedTerms || 0) + 1;
        state.education.left += 2;
        note(state, "A course was failed. The program gained two months.");
        log(state, "Failed a course in " + state.education.name + ".");
      } else if (state.education.performance < 55) note(state, "Course performance is low. A failed term is possible.");
      if (state.education.failedTerms >= 3) {
        note(state, "The program ended after repeated failed courses.");
        log(state, "Left " + state.education.name + " after failed courses.");
        state.education = null;
      } else if (state.education.left <= 0) {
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

    const later = startLaterScenarios(state);
    if (later) return later;

    if (state.flags.retirePlanDone && state.age >= 65) {
      if (!state.flags.retired) retire(state);
      endLife(state);
      return { ok: true, paused: true, ended: true, message: "This life has ended." };
    }

    const years = startYearChoices(state);
    if (years) return years;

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
    if (state.business || state.flags.hadBusiness) done.push("start-business");
    if ((state.flags.businessProfitMonths || 0) >= 12) done.push("business-profit");
    if (state.flags.changedMajor || (state.credentials.length && state.education)) done.push("return-school");
    if (state.flags.relocated) done.push("relocate");
    if (state.job && state.flags.startIndustry && state.job.industry !== state.flags.startIndustry) done.push("change-industry");
    if (state.flags.retired && state.flags.retireAge < 60) done.push("retire-60");
    if (state.flags.traveled) done.push("travel");
    if ((state.card && state.card.apr > 0.12 && state.card.balance > 0) || state.debts.some((d) => d.rate > 0.12 && d.balance > 0)) state.flags.hadHighInterest = true;
    if (state.flags.hadHighInterest && !state.debts.some((d) => d.rate > 0.12 && d.balance > 0) && !(state.card && state.card.apr > 0.12 && state.card.balance > 0)) done.push("no-high-interest");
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
      netWorth: round(state.checking + state.savings + state.investments.reduce((sum, row) => sum + row.value, 0) + homeEquity(state) - debtTotal(state)),
      homes: state.ownedHome ? 1 : 0,
      vehicles: state.vehicles.length,
      business: !!state.flags.hadBusiness || !!state.business,
      credentials: state.credentials.map((c) => c.name),
      retirement: state.retirement,
      married: state.relationships.married,
      children: state.children,
      goals: state.achievements.slice(),
      timeline: state.timeline.slice(0, 24),
      scenarios: (state.scenarioResults || []).map((row) => row.summary),
      cash: state.checking,
      savings: state.savings,
      investments: round(state.investments.reduce((sum, row) => sum + row.value, 0)),
      homeEquity: homeEquity(state),
      monthlyCostsStart: state.flags.startingMonthlyCosts == null ? expenseTotal(state) : state.flags.startingMonthlyCosts,
      monthlyCosts: expenseTotal(state),
      quality: happiness(state),
      earlierChoices: earlierChoices(state),
      note: "This report uses savings, investments, home equity, remaining debt, and monthly costs. It does not score the life only by money.",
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

  function housingCost(state) {
    const housing = state.housing || {};
    return round((housing.rent || 0) + (housing.mortgage || 0) + (housing.utilities || 0) + (housing.insurance || 0));
  }

  function payFromReserves(state, amount) {
    amount = round(amount);
    const used = { emergency: 0, savings: 0, checking: 0, card: 0 };
    let left = amount;
    ["emergency", "savings", "checking"].forEach((name) => {
      const take = Math.min(state[name] || 0, left);
      state[name] = round((state[name] || 0) - take);
      used[name] = round(take);
      left = round(left - take);
    });
    if (left > 0) {
      if (!state.card) state.card = { balance: 0, limit: 1500, apr: 0.22 };
      state.card.balance = round(state.card.balance + left);
      used.card = left;
      state.flags.hadCard = true;
    }
    let from = "card";
    if (!used.card && !used.checking && !used.savings) from = "emergency";
    else if (!used.card && !used.checking) from = used.emergency ? "emergency and savings" : "savings";
    else if (!used.card) from = used.emergency || used.savings ? "cash on hand" : "checking";
    return { from, card: used.card, used };
  }

  function repairScenario(state) {
    let cost = 720;
    const because = [];
    const homeName = state.housing && state.housing.neighborhood ? state.housing.neighborhood : "the current home";
    const insurance = state.housing ? state.housing.insurance || 0 : 0;
    if (insurance >= 40) {
      cost -= 160;
      because.push("The " + homeName + " choice included insurance of " + money(insurance) + ", which lowered the repair.");
    } else {
      because.push("The " + homeName + " insurance is " + money(insurance) + ", so the repair stayed close to the full bill.");
    }
    if (state.vehicles[0] && !state.vehicles[0].leased && state.vehicles[0].condition < 70) {
      cost += 90;
      because.push("The car's condition added to the repair.");
    }
    const commute = state.housing && state.housing.commute ? state.housing.commute : 20;
    let stress = 2;
    if (commute >= 24) {
      stress += 2;
      because.push("The commute is " + commute + " minutes, which added stress while the repair was handled.");
    } else {
      because.push("The commute is " + commute + " minutes.");
    }
    if (housingCost(state) >= 1500) {
      stress += 2;
      because.push("The " + homeName + " monthly housing cost is " + money(housingCost(state)) + ", so cash was already tighter.");
    } else {
      because.push("The " + homeName + " monthly housing cost is " + money(housingCost(state)) + ".");
    }
    if (debtTotal(state) > 1000) {
      stress += 2;
      because.push("Existing debt of " + money(debtTotal(state)) + " made the bill harder to carry.");
    }
    const before = { checking: state.checking, savings: state.savings, emergency: state.emergency, card: state.card ? state.card.balance : 0, stress: state.stress };
    const paid = payFromReserves(state, cost);
    const paidParts = [];
    if (paid.used.emergency) paidParts.push("emergency " + money(paid.used.emergency));
    if (paid.used.savings) paidParts.push("savings " + money(paid.used.savings));
    if (paid.used.checking) paidParts.push("checking " + money(paid.used.checking));
    if (paid.used.card) paidParts.push("a card " + money(paid.used.card));
    paid.from = paidParts.join(" and ") || paid.from;
    if (paid.used.emergency >= cost) {
      because.push("Emergency savings covered the bill, so checking and the card were left alone.");
    } else if (paid.used.emergency > 0) {
      stress += 1;
      because.push("Emergency savings covered " + money(paid.used.emergency) + " of the bill. The rest came from the other accounts.");
    } else if (paid.used.card) {
      stress += 6;
      because.push("There was no emergency fund, and cash on hand did not cover the bill. " + money(paid.used.card) + " went on a card.");
    } else if (paid.used.checking) {
      stress += 3;
      because.push("There was no emergency fund. The bill used " + paid.from + ".");
    } else {
      stress += 2;
      because.push("There was no emergency fund, so the bill came from savings.");
    }
    state.stress = clamp(state.stress + stress, 0, 100);
    const cashChange = round((state.checking + state.savings + state.emergency) - (before.checking + before.savings + before.emergency) - paid.card);
    return {
      title: "Repair bill",
      kind: "setback",
      cost,
      cashChange,
      stressChange: state.stress - before.stress,
      paidFrom: paid.from,
      because,
      summary: "Repair bill " + money(cost) + ". Cash changed by " + money(cashChange) + ". Stress changed by " + (state.stress - before.stress) + ". Paid from " + paid.from + ". " + because.join(" "),
    };
  }

  function opportunityScenario(state) {
    const because = [];
    let cash = 180;
    let stress = 1;
    const commute = state.housing && state.housing.commute ? state.housing.commute : 20;
    const steady = state.job && state.job.stability === "steady";
    if (steady) {
      cash += 140;
      because.push("The job is listed as steady, so the raise was larger.");
    } else {
      because.push("The job is listed as market-based, so the raise was smaller.");
    }
    if (state.skills >= 2) {
      cash += 60;
      because.push("Skills of " + state.skills + " added to the opportunity.");
    } else {
      because.push("Skills are " + state.skills + ".");
    }
    if (commute <= 16) {
      cash += 90;
      because.push("The " + commute + "-minute commute left time for the extra work.");
    } else {
      stress += 2;
      because.push("The " + commute + "-minute commute used time, so the extra pay was smaller and stress rose.");
    }
    if (state.job && state.job.hours > 36) {
      cash -= 40;
      stress += 1;
      because.push("The job's " + state.job.hours + " hours left less room for the extra work.");
    }
    cash = Math.max(80, cash);
    const beforeStress = state.stress;
    state.checking = round(state.checking + cash);
    if (state.job && steady) state.job.salary = Math.round(state.job.salary + 80);
    state.stress = clamp(state.stress + stress, 0, 100);
    return {
      title: "Raise and side income",
      kind: "opportunity",
      cashChange: cash,
      stressChange: state.stress - beforeStress,
      because,
      summary: "Raise and side income added " + money(cash) + ". Stress changed by " + (state.stress - beforeStress) + ". " + because.join(" "),
    };
  }

  function policyOf(state, kind) {
    const held = state.policies && state.policies[kind];
    if (held && !held.declined && held.deductible != null) return held;
    if (!state.policies && state.policy && state.policy.deductible != null) {
      if (kind === "car" && state.policy.kind !== "health" && state.policy.kind !== "home") return state.policy;
      if (state.policy.kind === kind) return state.policy;
    }
    return null;
  }

  function policyPremiums(state) {
    return ["car", "health", "home"].reduce((sum, kind) => {
      const policy = policyOf(state, kind);
      return sum + (policy && policy.premium ? policy.premium : 0);
    }, 0);
  }

  function carPolicy(state) {
    return policyOf(state, "car");
  }

  function replacementPrice(state) {
    const car = state.vehicles && state.vehicles[0];
    const listing = car && car.id ? C.vehicles.find((item) => item.id === car.id) : null;
    const base = listing || carListing("hatchback") || C.vehicles[0];
    return Math.round(base.price * ((state.economy && state.economy.priceLevel) || 1));
  }

  function repairQuote(state, choice) {
    const car = state.vehicles[0];
    const policy = carPolicy(state);
    const deductible = policy ? policy.deductible : null;
    if (choice === "replace") {
      const price = replacementPrice(state);
      const damaged = car && car.value > 0 ? round(car.value * 0.55) : round(price * 0.4);
      let covers = 0;
      if (policy) covers = Math.min(price, Math.max(0, damaged - policy.deductible));
      else if (car && (car.insurance || 0) >= 90) covers = 200;
      const cost = Math.max(0, price - covers);
      return { cost, insured: covers > 0, bill: price, price, covers, deductible, kind: "replace" };
    }
    const bill = choice === "delay" ? 140 : 900;
    let cost = bill;
    let insured = false;
    let covers = 0;
    if (policy && choice !== "delay") {
      cost = Math.min(bill, policy.deductible);
      covers = Math.max(0, bill - cost);
      insured = true;
    } else {
      const covered = car ? (car.insurance || 0) >= 90 : (state.housing && state.housing.insurance || 0) >= 40;
      if (covered && choice !== "delay") {
        covers = 180;
        cost -= covers;
      }
      insured = covered;
    }
    if (choice === "delay" && car && car.reliability < 60) cost += 80;
    return { cost: Math.max(80, cost), insured, bill, covers, deductible, kind: choice };
  }

  function repairChoiceScenario(state, choice) {
    choice = choice || "repair";
    const quote = repairQuote(state, choice);
    const before = { checking: state.checking, savings: state.savings, emergency: state.emergency, card: state.card ? state.card.balance : 0, stress: state.stress };
    const paid = payFromReserves(state, quote.cost);
    const paidParts = [];
    if (paid.used.emergency) paidParts.push("emergency " + money(paid.used.emergency));
    if (paid.used.savings) paidParts.push("savings " + money(paid.used.savings));
    if (paid.used.checking) paidParts.push("checking " + money(paid.used.checking));
    if (paid.used.card) paidParts.push("a card " + money(paid.used.card));
    paid.from = paidParts.join(" and ") || paid.from;
    let stress = choice === "delay" ? 5 : choice === "replace" ? 2 : 3;
    if (paid.used && paid.used.emergency > 0) stress -= 1;
    if (!paid.used || paid.used.emergency < quote.cost) stress += 2;
    if (choice === "delay" && state.vehicles[0]) state.vehicles[0].reliability = clamp((state.vehicles[0].reliability || 50) - 8, 0, 100);
    if (choice === "repair" && state.vehicles[0]) state.vehicles[0].condition = clamp((state.vehicles[0].condition || 50) + 6, 0, 100);
    if (choice === "replace" && state.vehicles[0]) {
      state.vehicles[0].value = state.vehicles[0].leased ? 0 : quote.price;
      state.vehicles[0].condition = clamp(Math.max(state.vehicles[0].condition || 50, 72), 0, 100);
      state.vehicles[0].reliability = clamp(Math.max(state.vehicles[0].reliability || 50, 70), 0, 100);
    }
    state.stress = clamp(state.stress + stress, 0, 100);
    const cashChange = round((state.checking + state.savings + state.emergency) - (before.checking + before.savings + before.emergency) - (paid.card || 0));
    const because = [
      choice === "replace" ? "Replacing the car cost more now and avoided keeping the damaged one." : choice === "delay" ? "Delaying kept more cash now. The car's reliability fell, so the next problem can cost more." : "Repairing kept the current car and paid the repair bill.",
      choice === "replace" ? "The replacement price was " + money(quote.price) + ". Car insurance covered " + money(quote.covers || 0) + ". Cash due was " + money(quote.cost) + "." : quote.deductible != null ? "The car policy deductible is " + money(quote.deductible) + ". The repair bill was " + money(quote.bill) + ", and the amount paid was " + money(quote.cost) + "." : quote.insured ? "The car coverage on the current car lowered the bill." : "There was no car policy for this bill. Health or home insurance does not pay a car repair.",
      policyOf(state, "health") ? "Health insurance stayed in place. It was not used for this car bill." : "No health policy was in place for a health bill.",
      paid.used && paid.used.emergency > 0 ? "Emergency savings paid " + money(paid.used.emergency) + " of the bill." : "There was no emergency fund for this bill.",
      paid.from ? "The bill was paid from " + paid.from + "." : "",
    ].filter(Boolean);
    return {
      title: "Car repair",
      kind: "setback",
      choice,
      cost: quote.cost,
      price: quote.price || null,
      covers: quote.covers || 0,
      cashChange,
      stressChange: state.stress - before.stress,
      paidFrom: paid.from,
      because,
      summary: "Car repair choice: " + choice + ". Cost " + money(quote.cost) + ". Cash changed by " + money(cashChange) + ". Stress changed by " + (state.stress - before.stress) + ". " + because.join(" "),
    };
  }

  function startLaterScenarios(state) {
    if (state.flags.scenariosDone || state.pendingScenario) return null;
    if (!state.job || state.monthsLived < 1) return null;
    state.pendingScenario = cardChoiceScenario(state);
    return { ok: true, paused: true, message: state.pendingScenario.title };
  }

  function cardMinimum(state) {
    const balance = state.card && state.card.balance ? state.card.balance : 0;
    return Math.min(balance, Math.max(25, round(balance * 0.03)));
  }

  function cardInterest(state, balance) {
    const apr = state.card && state.card.apr ? state.card.apr : 0.22;
    return round(Math.max(0, balance) * apr / 12);
  }

  function cardChoiceScenario(state) {
    if (!state.card) state.card = { balance: 0, limit: 1500, apr: 0.22 };
    if (!(state.card.balance > 0)) {
      state.card.balance = 600;
      state.card.charged = "groceries and a household bill";
    } else if (!state.card.charged) {
      state.card.charged = "the earlier charges already on the card";
    }
    state.flags.hadCard = true;
    const balance = state.card.balance;
    const minimum = cardMinimum(state);
    return {
      id: "card-choice",
      title: "Credit card payment",
      description: "The " + money(balance) + " balance came from " + state.card.charged + " charged to the card. Pay it in full, pay only the minimum, or keep the cash. A larger unpaid balance is charged more interest. Paying in full is not the only allowed choice.",
      choices: [
        { id: "pay-full", label: "Pay in full", payNow: balance, balanceLeft: 0, interest: 0 },
        { id: "pay-min", label: "Pay the minimum", payNow: minimum, balanceLeft: round(balance - minimum), interest: cardInterest(state, balance - minimum) },
        { id: "keep-cash", label: "Keep the cash", payNow: 0, balanceLeft: balance, interest: cardInterest(state, balance) },
      ],
    };
  }

  function payCardChoice(state, choice) {
    const choices = state.pendingScenario && state.pendingScenario.choices ? state.pendingScenario.choices : cardChoiceScenario(state).choices;
    const quote = choices.find((item) => item.id === choice) || choices[1];
    const before = { checking: state.checking, savings: state.savings, emergency: state.emergency, stress: state.stress, balance: state.card.balance };
    const cash = round((state.checking || 0) + (state.savings || 0) + (state.emergency || 0));
    const pay = Math.min(quote.payNow, cash);
    let need = pay;
    ["emergency", "savings", "checking"].forEach((name) => {
      const take = Math.min(state[name] || 0, need);
      state[name] = round((state[name] || 0) - take);
      need = round(need - take);
    });
    state.card.balance = round(Math.max(0, before.balance - pay));
    if (pay > 0) state.credit.onTime += 1;
    const because = [
      choice === "pay-full" ? "Paying in full was chosen." : choice === "pay-min" ? "Paying only the minimum left a balance." : "Keeping the cash left the card balance unpaid.",
      pay < quote.payNow ? "Cash on hand covered " + money(pay) + " of the " + money(quote.payNow) + " payment." : "The payment was " + money(pay) + ".",
      "The card balance is now " + money(state.card.balance) + ". Interest if that balance stays is " + moneyExact(cardInterest(state, state.card.balance)) + " next month.",
      "Paying less now keeps cash and costs more later if the balance stays. Neither choice is always better.",
    ];
    return {
      title: "Credit card payment",
      kind: "money",
      choice,
      cost: pay,
      interest: cardInterest(state, state.card.balance),
      cashChange: round((state.checking + state.savings + state.emergency) - (before.checking + before.savings + before.emergency)),
      stressChange: 0,
      because,
      summary: "Card choice: " + choice + ". Paid " + money(quote.payNow) + ". Balance left " + money(state.card.balance) + ". Interest if the balance stays " + money(cardInterest(state, state.card.balance)) + ". " + because.join(" "),
    };
  }

  function investAmount(state) {
    return Math.min(200, Math.max(0, state.savings) + Math.max(0, state.checking));
  }

  function investChoiceScenario(state) {
    const amount = investAmount(state);
    const debt = debtTotal(state);
    return {
      id: "invest-choice",
      title: "Savings, a fund, or debt",
      description: "There is " + money(amount) + " that can stay in savings, go into a broad fund, or pay down debt. A fund can fall. Savings stay available. Paying debt lowers what is owed. None of these is always the better choice.",
      choices: [
        { id: "leave-savings", label: "Leave it in savings", amount, note: "Savings stay available" },
        { id: "broad-fund", label: "Put it in a broad fund", amount, note: "A fund can fall" },
        { id: "pay-debt", label: "Pay down debt", amount, note: debt > 0 ? "Debt owed " + money(debt) : "No debt is owed" },
      ],
    };
  }

  function takeInvestCash(state, amount) {
    let need = amount;
    const fromSave = Math.min(state.savings, need);
    state.savings = round(state.savings - fromSave);
    need = round(need - fromSave);
    const fromCheck = Math.min(state.checking, need);
    state.checking = round(state.checking - fromCheck);
    return round(fromSave + fromCheck);
  }

  function investChoiceResult(state, choice) {
    const amount = investAmount(state);
    const before = { checking: state.checking, savings: state.savings, debt: debtTotal(state), invested: state.investments.reduce((sum, row) => sum + row.value, 0) };
    let moved = 0;
    if (choice === "broad-fund" && amount > 0) {
      moved = takeInvestCash(state, amount);
      const price = state.market.index;
      const existing = state.investments.find((row) => row.kind === "index");
      if (existing) {
        existing.units += moved / price;
        existing.value = round(existing.units * price);
      } else state.investments.push({ kind: "index", units: moved / price, value: moved, price });
    } else if (choice === "pay-debt" && amount > 0) {
      moved = takeInvestCash(state, amount);
      let left = moved;
      if (state.card && state.card.balance > 0) {
        const pay = Math.min(left, state.card.balance);
        state.card.balance = round(state.card.balance - pay);
        left = round(left - pay);
      }
      state.debts.forEach((debt) => {
        if (left <= 0 || debt.balance <= 0) return;
        const pay = Math.min(left, debt.balance);
        debt.balance = round(debt.balance - pay);
        left = round(left - pay);
      });
      if (left > 0) state.savings = round(state.savings + left);
    }
    const because = choice === "broad-fund"
      ? ["The money moved into a broad fund. The price is simulated.", "A fund can fall. A lower price later is not a promise that the fund recovers.", "Leaving the money in savings would have kept it available."]
      : choice === "pay-debt"
        ? ["The money paid down debt. Debt changed from " + money(before.debt) + " to " + money(debtTotal(state)) + ".", "Paying debt lowers what is owed and also lowers the cash that was available.", "A fund was not bought, so this choice does not rise or fall with the market."]
        : ["The money stayed in savings.", "Savings can cover a later bill. A fund was not bought.", "A broad fund can fall, so leaving the money in savings is not always the worse choice."];
    return {
      title: "Savings, a fund, or debt",
      kind: "money",
      choice,
      cashChange: round((state.checking + state.savings) - (before.checking + before.savings)),
      stressChange: 0,
      because,
      summary: "Investing choice: " + choice + ". " + because.join(" "),
    };
  }

  function repairPending(state) {
    const repair = repairQuote(state, "repair");
    const replace = repairQuote(state, "replace");
    const delay = repairQuote(state, "delay");
    return {
      id: "repair-choice",
      title: "Car repair",
      description: "The car needs work after the choices already made. Repair it, replace it, or delay. A repair uses the car policy. Health or home insurance does not pay this bill. Replacing the car uses the replacement price, minus what car insurance covers.",
      choices: [
        { id: "repair", label: "Repair it", cost: repair.cost, bill: repair.bill, covers: repair.covers || 0 },
        { id: "replace", label: "Replace it", cost: replace.cost, bill: replace.price, price: replace.price, covers: replace.covers || 0 },
        { id: "delay", label: "Delay the repair", cost: delay.cost, bill: delay.bill },
      ],
    };
  }

  function promotionOffer(state) {
    const job = state.job || { title: "Current job", salary: 0, hours: 0, benefits: false };
    const commute = (state.housing && state.housing.commute) || 0;
    return {
      title: job.title && /senior|lead|manager/i.test(job.title) ? job.title : "Promotion",
      pay: Math.round((job.salary || 0) * 1.12),
      hours: (job.hours || 32) + 4,
      commute: commute + 8,
      benefits: true,
    };
  }

  function promotionScenario(state, choice) {
    const offer = promotionOffer(state);
    const before = { salary: state.job ? state.job.salary : 0, hours: state.job ? state.job.hours : 0, stress: state.stress, commute: (state.housing && state.housing.commute) || 0 };
    if (choice === "promote" && state.job) {
      state.job.salary = offer.pay;
      state.job.hours = offer.hours;
      state.job.benefits = true;
      state.job.title = offer.title === "Promotion" ? state.job.title : offer.title;
      if (state.housing) state.housing.commute = offer.commute;
      state.stress = clamp(state.stress + 2, 0, 100);
    }
    const because = choice === "promote"
      ? ["The promotion raised pay from " + money(before.salary) + " to " + money(state.job.salary) + " a month.", "Hours went from " + before.hours + " to " + state.job.hours + " a week, and the commute went from " + before.commute + " to " + ((state.housing && state.housing.commute) || before.commute) + " minutes.", "Benefits are now included.", "Higher pay is not always the better choice if the hours or commute are worse."]
      : ["The current job stayed at " + money(before.salary) + " a month, " + before.hours + " hours a week, and a " + before.commute + "-minute commute.", "Benefits stayed " + (state.job && state.job.benefits ? "included" : "not included") + ".", "Keeping the current job is not always the better choice if the promotion's pay or benefits matter more."];
    return {
      title: "Job or promotion",
      kind: "opportunity",
      choice,
      cashChange: 0,
      stressChange: state.stress - before.stress,
      because,
      summary: "Job choice: " + (choice === "promote" ? "accepted the promotion" : "kept the current job") + ". " + because.join(" "),
    };
  }

  function resolveScenario(state, choiceId) {
    const pending = state.pendingScenario;
    if (!pending) return { ok: false, message: "No later scenario is waiting." };
    if ((pending.id === "repair-choice" || pending.id === "repair") && choiceId && ["repair", "replace", "delay"].indexOf(choiceId) < 0) {
      return { ok: false, message: "Choose repair, replace, or delay." };
    }
    if (pending.id === "card-choice" && choiceId && ["pay-full", "pay-min", "keep-cash"].indexOf(choiceId) < 0) {
      return { ok: false, message: "Choose to pay in full, pay the minimum, or keep the cash." };
    }
    if (pending.id === "invest-choice" && choiceId && ["leave-savings", "broad-fund", "pay-debt"].indexOf(choiceId) < 0) {
      return { ok: false, message: "Choose savings, a broad fund, or paying down debt." };
    }
    if ((pending.id === "health-bill" || pending.id === "home-repair") && choiceId && ["pay", "delay"].indexOf(choiceId) < 0) {
      return { ok: false, message: "Choose to pay or delay." };
    }
    if (pending.id === "career-choice" && choiceId && ["keep-job", "better-job", "change-career"].indexOf(choiceId) < 0) {
      return { ok: false, message: "Choose the current job, a better job, or a career change." };
    }
    if (pending.id === "family-choice" && choiceId && ["stay-household", "partner", "child"].indexOf(choiceId) < 0) {
      return { ok: false, message: "Choose to stay, share costs, or take on a child." };
    }
    if (pending.id === "rent-buy" && choiceId && pending.choices.every((choice) => choice.id !== choiceId)) {
      return { ok: false, message: "Choose one housing path." };
    }
    if (pending.id === "cash-plan" && choiceId && ["keep-checking", "save-leftover", "invest-leftover"].indexOf(choiceId) < 0) {
      return { ok: false, message: "Choose checking, savings, or investing for the leftover cash." };
    }
    if (pending.id === "retire-plan" && choiceId && ["keep-savings", "save-more", "invest-more"].indexOf(choiceId) < 0) {
      return { ok: false, message: "Choose current savings, save more, or invest more." };
    }
    if (pending.id === "work-again" && choiceId && pending.choices.every((choice) => choice.id !== choiceId)) {
      return { ok: false, message: "Choose a job or keep looking." };
    }
    let result;
    if (pending.id === "card-choice") result = payCardChoice(state, choiceId || "pay-min");
    else if (pending.id === "invest-choice") result = investChoiceResult(state, choiceId || "leave-savings");
    else if (pending.id === "repair-choice" || pending.id === "repair") result = repairChoiceScenario(state, choiceId || "repair");
    else if (pending.id === "promotion-choice") result = promotionScenario(state, choiceId === "promote" ? "promote" : "stay");
    else if (pending.id === "health-bill") result = billResult(state, "health", choiceId || "pay");
    else if (pending.id === "home-repair") result = billResult(state, "home", choiceId || "pay");
    else if (pending.id === "career-choice") result = careerResult(state, choiceId || "keep-job");
    else if (pending.id === "family-choice") result = familyResult(state, choiceId || "stay-household");
    else if (pending.id === "rent-buy") result = rentBuyResult(state, choiceId || pending.choices[0].id);
    else if (pending.id === "cash-plan") result = cashPlanResult(state, choiceId || "keep-checking");
    else if (pending.id === "retire-plan") result = retirePlanResult(state, choiceId || "keep-savings");
    else if (pending.id === "work-again") result = workAgainResult(state, choiceId || pending.choices[0].id);
    else result = opportunityScenario(state);
    state.scenarioResults = state.scenarioResults || [];
    state.scenarioResults.push(result);
    log(state, result.summary);
    note(state, result.summary);
    state.pendingScenario = null;
    state.scenarioResult = result;
    if (pending.id === "card-choice") {
      state.pendingScenario = investChoiceScenario(state);
      return { ok: true, message: result.summary, result, next: true };
    }
    if (pending.id === "invest-choice") {
      state.pendingScenario = repairPending(state);
      return { ok: true, message: result.summary, result, next: true };
    }
    if (pending.id === "repair" || pending.id === "repair-choice") {
      const offer = promotionOffer(state);
      const job = state.job || {};
      const commute = (state.housing && state.housing.commute) || 0;
      state.pendingScenario = {
        id: "promotion-choice",
        title: "Job or promotion",
        description: "A promotion is available beside the current job. Compare pay, hours, commute, and benefits. Higher pay is not always the better choice.",
        choices: [
          { id: "stay", label: "Keep the current job", pay: job.salary || 0, hours: job.hours || 0, commute, benefits: !!job.benefits },
          { id: "promote", label: "Take the promotion", pay: offer.pay, hours: offer.hours, commute: offer.commute, benefits: offer.benefits },
        ],
      };
      return { ok: true, message: result.summary, result, next: true };
    }
    if (pending.id === "promotion-choice") {
      state.pendingScenario = billPending(state, "health");
      return { ok: true, message: result.summary, result, next: true };
    }
    if (pending.id === "health-bill") {
      state.pendingScenario = billPending(state, "home");
      return { ok: true, message: result.summary, result, next: true };
    }
    if (pending.id === "home-repair") {
      state.pendingScenario = careerPending(state);
      return { ok: true, message: result.summary, result, next: true };
    }
    if (pending.id === "career-choice") {
      state.pendingScenario = familyPending(state);
      return { ok: true, message: result.summary, result, next: true };
    }
    if (pending.id === "family-choice") {
      state.flags.scenariosDone = true;
      return { ok: true, message: result.summary, result, next: false };
    }
    if (pending.id === "rent-buy") {
      state.flags.rentBuyDone = true;
      return { ok: true, message: result.summary, result, next: false };
    }
    if (pending.id === "cash-plan") {
      state.flags.cashPlanDone = true;
      return { ok: true, message: result.summary, result, next: false };
    }
    if (pending.id === "retire-plan") {
      state.flags.retirePlanDone = true;
      return { ok: true, message: result.summary, result, next: false };
    }
    if (pending.id === "work-again") {
      return { ok: true, message: result.summary, result, next: false };
    }
    state.flags.scenariosDone = true;
    return { ok: true, message: result.summary, result, next: false };
  }

  function startYearChoices(state) {
    if (state.pendingScenario || !state.flags.scenariosDone) return null;
    if (!state.job && !state.flags.retired && (state.flags.jobSearchMonth == null || state.monthsLived - state.flags.jobSearchMonth >= 6)) {
      state.pendingScenario = workAgainPending(state);
      return { ok: true, paused: true, message: state.pendingScenario.title };
    }
    if (!state.flags.cashPlanDone && state.age >= 19) {
      state.pendingScenario = cashPlanPending(state);
      return { ok: true, paused: true, message: state.pendingScenario.title };
    }
    if (!state.flags.rentBuyDone && state.age >= 22) {
      state.pendingScenario = rentBuyPending(state);
      return { ok: true, paused: true, message: state.pendingScenario.title };
    }
    if (state.flags.rentBuyDone && !state.flags.retirePlanDone && state.age >= 60) {
      state.pendingScenario = retirePlanPending(state);
      return { ok: true, paused: true, message: state.pendingScenario.title };
    }
    return null;
  }

  function saleListing(state) {
    const homes = C.housing.filter((home) => home.price && home.location === state.location);
    return homes.sort((a, b) => a.price - b.price)[0] || C.housing.find((home) => home.price);
  }

  function cashOnHand(state) {
    return round((state.checking || 0) + (state.savings || 0) + (state.emergency || 0));
  }

  function applyYearlyPrices(state) {
    const inflation = state.economy.inflation == null ? 0.025 : state.economy.inflation;
    state.economy.priceLevel = Math.round(((state.economy.priceLevel || 1) * (1 + inflation)) * 1e6) / 1e6;
    if (state.job && state.job.salary) state.job.salary = round(state.job.salary * (1 + inflation));
    if (state.education && state.education.stipend) state.education.stipend = round(state.education.stipend * (1 + inflation));
    if (state.housing && state.housing.rent) state.housing.rent = Math.round(state.housing.rent * (1 + inflation));
    state.economy.inflation = clamp(inflation + (0.025 - inflation) * 0.5, 0, 0.06);
  }

  function mortgagePaidSplit(principal, annualRate, years, paidMonths) {
    const payment = mortgagePayment(principal, annualRate, years);
    const rate = annualRate / 12;
    let balance = principal;
    let interestPaid = 0;
    let principalPaid = 0;
    for (let i = 0; i < paidMonths; i += 1) {
      const interest = balance * rate;
      const towardPrincipal = Math.max(0, Math.min(balance, payment - interest));
      interestPaid += interest;
      principalPaid += towardPrincipal;
      balance = Math.max(0, balance + interest - payment);
    }
    return { balance: round(balance), interestPaid: round(interestPaid), principalPaid: round(principalPaid) };
  }

  function mortgageBalanceAfter(principal, annualRate, years, paidMonths) {
    return mortgagePaidSplit(principal, annualRate, years, paidMonths).balance;
  }

  function fiveYearCash(state, months, openingSpend, housingNow, housingThen) {
    const gross = (state.job ? state.job.salary : 0) + (state.education && state.education.stipend ? state.education.stipend : 0);
    const pay = takeHomePay(state, gross).net;
    const surplus = pay - expenseTotal(state) + housingNow - housingThen;
    return round(cashOnHand(state) - openingSpend + surplus * months);
  }

  function rentBuyPending(state) {
    const years = 5;
    const months = years * 12;
    const cashNow = cashOnHand(state);
    const prices = (state.economy && state.economy.priceLevel) || 1;
    const shared = state.flags && state.flags.sharedCosts ? 0.7 : 1;
    const housingNow = livingCosts(state).housing;
    const rentNow = state.housing ? (state.housing.rent || 0) : 0;
    const rentMonthly = round(rentNow * shared);
    const rentHousing = round((rentNow + ((state.housing && state.housing.utilities) || 0) * prices) * shared);
    const rentSpent = round(rentMonthly * months);
    if (state.ownedHome) {
      const mortgage = state.debts.find((debt) => debt.kind === "mortgage");
      const ownMonthly = round(((state.housing.mortgage || 0) + ((state.housing.tax || 0) + (state.housing.insurance || 0) + (state.housing.maintenance || 0)) * prices) * shared);
      const ownSpent = round(ownMonthly * months);
      const equity = mortgage ? round(Math.max(0, state.ownedHome.value - mortgageBalanceAfter(mortgage.balance, mortgage.rate, mortgage.years || 30, months))) : round(state.ownedHome.value);
      const keepLeft = fiveYearCash(state, months, 0, housingNow, housingNow);
      const sellRent = rentMonthly || round(980 * prices * shared);
      const sellLeft = fiveYearCash(state, months, -equity, housingNow, rentHousing);
      return {
        id: "rent-buy",
        title: "Rent or keep the home?",
        description: "Compare five years of keeping this home with five years of selling and renting. Each card shows cash spent and what the choice leaves, including home equity or the cash a renter still holds. Cash left uses the current pay and current costs. Prices and pay can still change. Buying or keeping a home is not always better.",
        cashNow,
        choices: [
          { id: "keep-home", label: "Keep this home", monthly: ownMonthly, years, cashSpent: ownSpent, cashLeft: keepLeft, equity, leavesWith: round(keepLeft + equity), mortgage: state.housing.mortgage || 0, note: "Mortgage payments are cash spent, and part of them can become home equity. The cash left is not the whole result." },
          { id: "sell-rent", label: "Sell and rent", monthly: sellRent, years, cashSpent: round(sellRent * months), cashLeft: sellLeft, equity: 0, leavesWith: sellLeft, mortgage: 0, note: "Selling turns home equity into cash. Rent is then cash spent. The renter keeps the cash that remains, and has no home equity." },
        ],
      };
    }
    const listing = saleListing(state);
    const offer = listing ? mortgageOffers(state, listing.id)[0] : null;
    const ownMonthly = offer ? round((offer.payment + (listing.insurance + listing.maintenance + offer.price * listing.taxRate / 12) * prices) * shared) : 0;
    const buyHousing = offer ? round((offer.payment + (listing.utilities + listing.insurance + listing.maintenance + offer.price * listing.taxRate / 12) * prices) * shared) : housingNow;
    const buySpent = offer ? round(offer.due + ownMonthly * months) : 0;
    const principal = offer ? offer.price - offer.down : 0;
    const mortgageSplit = offer ? mortgagePaidSplit(principal, offer.rate, offer.years, months) : { balance: 0, interestPaid: 0, principalPaid: 0 };
    const equity = offer ? round(Math.max(0, offer.price - mortgageSplit.balance)) : 0;
    const rentLeft = fiveYearCash(state, months, 0, housingNow, housingNow);
    const buyLeft = offer ? fiveYearCash(state, months, offer.due, housingNow, buyHousing) : cashNow;
    return {
      id: "rent-buy",
      title: "Rent or buy?",
      description: "Compare five years of renting with five years of buying. Cash spent and what each choice leaves are both shown. The down payment becomes home equity, not money that simply disappears. The renter still holds the cash that remains. Cash left uses the current pay and current costs. Prices and pay can still change. Buying is not always better.",
      homeId: listing ? listing.id : null,
      cashNow,
      choices: [
        { id: "keep-rent", label: "Keep renting", monthly: rentMonthly, years, cashSpent: rentSpent, cashLeft: rentLeft, equity: 0, leavesWith: rentLeft, mortgage: 0, note: "Rent is cash spent. After five years the renter still holds the cash that remains, and has no home equity." },
        { id: "buy-home", label: "Buy a home", monthly: ownMonthly, years, cashSpent: buySpent, cashLeft: buyLeft, equity, leavesWith: round(buyLeft + equity), mortgage: offer ? offer.payment : 0, down: offer ? offer.due : 0, principalPaid: mortgageSplit.principalPaid, interestPaid: mortgageSplit.interestPaid, note: "Most early mortgage payments are interest, so home equity rises by the down payment plus the principal paid, not by the full mortgage payment. Buying is not always better." },
      ],
    };
  }

  function rentBuyResult(state, choice) {
    const pending = rentBuyPending(state);
    const picked = pending.choices.find((item) => item.id === choice) || pending.choices[0];
    const before = state.checking + state.savings;
    const because = [
      pending.choices[0].label + " spends " + money(pending.choices[0].cashSpent) + " and leaves " + money(pending.choices[0].leavesWith) + ".",
      pending.choices[1].label + " spends " + money(pending.choices[1].cashSpent) + " and leaves " + money(pending.choices[1].leavesWith) + ", including home equity of " + money(pending.choices[1].equity) + ".",
      "Buying is not always better.",
    ];
    state.flags.housingYears = picked.id;
    if (picked.id === "buy-home") {
      const bought = buyHome(state, pending.homeId, "mortgage-30");
      if (bought.ok) because.push("The home was bought. The down payment and closing costs left checking and savings, and the mortgage payment is " + money(state.housing.mortgage) + " a month.");
      else because.push(bought.message + " Renting continued.");
    } else if (picked.id === "sell-rent") {
      const sold = sellHome(state);
      because.push(sold.ok ? sold.message : sold.message);
    } else if (picked.id === "keep-home") {
      because.push("The home stayed. The mortgage continues.");
    } else {
      because.push("Renting continued at " + money(picked.monthly) + " a month.");
    }
    return {
      title: pending.title,
      kind: "housing",
      choice: picked.id,
      cashChange: round((state.checking + state.savings) - before),
      stressChange: 0,
      because,
      summary: "Housing years: " + picked.label + ". " + because.join(" "),
    };
  }

  function monthlyPayOf(state) {
    const gross = (state.job ? state.job.salary : 0) + (state.education && state.education.stipend ? state.education.stipend : 0);
    return takeHome(state, gross).net;
  }

  function leftoverCash(state) {
    const pay = Math.round(monthlyPayOf(state));
    const costs = Math.round(expenseTotal(state));
    const leftover = Math.max(0, pay - costs);
    return { pay, costs, leftover, half: Math.round(leftover / 2) };
  }

  function cashPlanPending(state) {
    const figures = leftoverCash(state);
    const follow = "If pay or costs change later, this monthly amount follows the leftover.";
    return {
      id: "cash-plan",
      title: "What to do with leftover cash",
      pay: figures.pay,
      costs: figures.costs,
      leftover: figures.leftover,
      description: "Monthly pay is " + money(figures.pay) + ". Monthly costs are " + money(figures.costs) + ". " + money(figures.leftover) + " is left. Choose whether that leftover stays in checking, about half moves to savings, or about half is invested. If pay or costs change later, the monthly amount follows the leftover. Investing can fall. None of these is always the better choice.",
      choices: [
        { id: "keep-checking", label: "Keep leftover cash in checking", monthly: 0, pay: figures.pay, costs: figures.costs, leftover: figures.leftover, note: "The leftover stays in checking. No monthly amount is moved." },
        { id: "save-leftover", label: "Save about half", monthly: figures.half, pay: figures.pay, costs: figures.costs, leftover: figures.leftover, note: "Each month, about half of the leftover moves from checking to ordinary savings when the cash is there. " + follow },
        { id: "invest-leftover", label: "Invest about half", monthly: figures.half, pay: figures.pay, costs: figures.costs, leftover: figures.leftover, note: "Each month, about half of the leftover goes into a broad fund when the cash is there. The fund can fall. " + follow },
      ],
    };
  }

  function cashPlanResult(state, choice) {
    const pending = cashPlanPending(state);
    const picked = pending.choices.find((item) => item.id === choice) || pending.choices[0];
    state.flags.cashPlan = picked.id;
    state.flags.laterSaveHalf = picked.id === "save-leftover";
    state.flags.laterInvestHalf = picked.id === "invest-leftover";
    state.flags.laterSave = 0;
    state.flags.laterInvest = 0;
    const because = [
      picked.id === "keep-checking" ? "Leftover cash stayed in checking." : picked.label + " moves " + money(picked.monthly) + " this month, about half of the " + money(picked.leftover) + " left after costs.",
      picked.id === "invest-leftover" ? "A fund can fall. Investing is not a guaranteed gain." : "Pay " + money(picked.pay) + ", costs " + money(picked.costs) + ", leftover " + money(picked.leftover) + ".",
      picked.id === "keep-checking" ? "The monthly amount is " + money(0) + "." : "If pay or costs change later, the monthly amount follows the leftover.",
    ];
    return {
      title: "What to do with leftover cash",
      kind: "cash",
      choice: picked.id,
      cashChange: 0,
      stressChange: 0,
      because,
      summary: "Leftover cash: " + picked.label + ". " + because.join(" "),
    };
  }

  function retirePlanPending(state) {
    return {
      id: "retire-plan",
      title: "Retirement planning",
      description: "Before the end, choose how to handle money each month. Keep the current savings, save more each month, or invest more. Investing can fall. None of these is always the better choice.",
      choices: [
        { id: "keep-savings", label: "Keep the current savings", monthly: 0, note: "No extra monthly amount is set aside." },
        { id: "save-more", label: "Save more each month", monthly: 150, note: "Each month, $150 moves from checking to ordinary savings when the cash is there. It does not go to retirement savings." },
        { id: "invest-more", label: "Invest more", monthly: 150, note: "Each month, $150 goes into a broad fund. The fund can fall." },
      ],
    };
  }

  function retirePlanResult(state, choice) {
    const pending = retirePlanPending(state);
    const picked = pending.choices.find((item) => item.id === choice) || pending.choices[0];
    state.flags.retirePlan = picked.id;
    state.flags.extraSave = picked.id === "save-more" ? 150 : 0;
    state.flags.extraInvest = picked.id === "invest-more" ? 150 : 0;
    const because = [
      picked.id === "keep-savings" ? "No extra monthly amount was set aside." : picked.id === "save-more" ? "Each month, $150 moves from checking to ordinary savings, not to retirement savings." : picked.label + " sets aside " + money(picked.monthly) + " each month.",
      picked.id === "invest-more" ? "A fund can fall. A higher amount invested is not a guaranteed gain." : "The monthly cost is " + money(picked.monthly) + ".",
    ];
    return {
      title: "Retirement planning",
      kind: "retirement",
      choice: picked.id,
      cashChange: 0,
      stressChange: 0,
      because,
      summary: "Retirement planning: " + picked.label + ". " + because.join(" "),
    };
  }

  function workAgainPending(state) {
    const listings = C.jobs.filter((job) => job.location === state.location && job.education === "none" && job.experience === 0).slice(0, 2);
    const choices = listings.map((listing) => {
      const pay = Math.round(((listing.salaryMin + listing.salaryMax) / 2) * ((state.economy && state.economy.priceLevel) || 1));
      return { id: listing.id, label: listing.title, pay, hours: listing.hours, employer: listing.employer, note: "Pay is not guaranteed to rise later." };
    });
    choices.push({ id: "keep-looking", label: "Keep looking", pay: 0, hours: 0, employer: "No job yet", note: "No wages start. The search can come back later." });
    return {
      id: "work-again",
      title: "Work after the job ended",
      description: "The job ended. Compare a new job with keeping the search open. A listed pay is not a promise of later raises.",
      choices,
    };
  }

  function workAgainResult(state, choice) {
    const pending = workAgainPending(state);
    const picked = pending.choices.find((item) => item.id === choice) || pending.choices[0];
    const because = [];
    if (picked.id === "keep-looking") {
      state.flags.jobSearchMonth = state.monthsLived;
      because.push("The search stayed open. No wages started.");
    } else {
      const listing = C.jobs.find((job) => job.id === picked.id);
      hire(state, listing, Math.round((listing.salaryMin + listing.salaryMax) / 2), false);
      state.flags.jobSearchMonth = null;
      because.push("Started as " + listing.title + " at " + money(state.job.salary) + " a month and " + listing.hours + " hours a week.");
    }
    return {
      title: "Work after the job ended",
      kind: "career",
      choice: picked.id,
      cashChange: 0,
      stressChange: 0,
      because,
      summary: "Work choice: " + picked.label + ". " + because.join(" "),
    };
  }

  function applyYearPlan(state) {
    const half = leftoverCash(state).half;
    const saveAmount = (state.flags.extraSave || 0) + (state.flags.laterSaveHalf ? half : (state.flags.laterSave || 0));
    if (saveAmount) {
      const move = Math.min(saveAmount, state.checking);
      if (move > 0) {
        state.checking = round(state.checking - move);
        state.savings = round(state.savings + move);
      }
    }
    const investAmount = (state.flags.extraInvest || 0) + (state.flags.laterInvestHalf ? half : (state.flags.laterInvest || 0));
    if (investAmount) {
      const amount = Math.min(investAmount, state.checking);
      if (amount > 0) invest(state, "index", amount);
    }
  }

  function homeEquity(state) {
    if (!state.ownedHome) return 0;
    const mortgage = state.debts.find((debt) => debt.kind === "mortgage");
    return round(Math.max(0, state.ownedHome.value - (mortgage ? mortgage.balance : 0)));
  }

  function earlierChoices(state) {
    const lines = [];
    if (state.flags.housingChoice) lines.push("Housing: " + state.flags.housingChoice + ".");
    if (state.flags.openingCar === "none") lines.push("Car: lived without a car.");
    else if (state.vehicles[0]) lines.push("Car: " + (state.vehicles[0].name || "a financed car") + ".");
    if (state.flags.careerChoice === "better-job") lines.push("Career: applied for a better job. The higher pay was not guaranteed.");
    else if (state.flags.careerChoice === "change-career") lines.push("Career: changed careers.");
    else if (state.flags.careerChoice === "keep-job") lines.push("Career: kept the current job.");
    if (state.flags.familyChoice === "partner") lines.push("Household: shared costs with a partner.");
    else if (state.flags.familyChoice === "child") lines.push("Household: took on a child.");
    else if (state.flags.familyChoice === "stay-household") lines.push("Household: stayed as it was.");
    if (state.flags.cashPlan === "save-leftover") lines.push("Leftover cash: saved about half each month in ordinary savings. The amount follows the leftover.");
    else if (state.flags.cashPlan === "invest-leftover") lines.push("Leftover cash: invested about half each month. The amount follows the leftover. The fund can fall.");
    else if (state.flags.cashPlan === "keep-checking") lines.push("Leftover cash: kept in checking.");
    if (state.flags.housingYears === "buy-home") lines.push("Later housing: bought a home. Buying was not treated as always better.");
    else if (state.flags.housingYears === "keep-rent") lines.push("Later housing: kept renting.");
    else if (state.flags.housingYears === "keep-home") lines.push("Later housing: kept the home.");
    else if (state.flags.housingYears === "sell-rent") lines.push("Later housing: sold and rented.");
    if (state.flags.retirePlan === "save-more") lines.push("Retirement planning: saved more each month in ordinary savings.");
    else if (state.flags.retirePlan === "invest-more") lines.push("Retirement planning: invested more each month.");
    else if (state.flags.retirePlan === "keep-savings") lines.push("Retirement planning: kept the current savings.");
    return lines.slice(0, 9);
  }

  function hasQualification(state) {
    return state.credentials.some((item) => item.kind === "degree" || item.kind === "graduate" || item.kind === "trade" || item.kind === "apprenticeship" || item.kind === "certificate");
  }

  function changedCareer(state) {
    const title = state.job && state.job.title;
    if (title === "Line cook") return { title: "Office assistant", employer: "Harbor Office", pay: Math.round(((state.job && state.job.salary) || 2800) * 1.04), hours: 32 };
    if (title === "Medical assistant") return { title: "Line cook", employer: "Cedar Kitchen", pay: Math.round(((state.job && state.job.salary) || 2800) * 0.92), hours: 36 };
    return { title: "Medical assistant", employer: "Northline Clinic", pay: Math.round(((state.job && state.job.salary) || 2800) * 1.08), hours: 34 };
  }

  function careerPending(state) {
    const job = state.job || { title: "Current job", salary: 0, hours: 0 };
    const betterPay = Math.round((job.salary || 0) * 1.18);
    const change = changedCareer(state);
    return {
      id: "career-choice",
      title: "What next for work?",
      description: "Keep the current job, apply for a better job that needs a qualification, or change careers. Compare pay, hours, and training cost. The higher pay on the better job is not guaranteed.",
      choices: [
        { id: "keep-job", label: "Keep the current job", pay: job.salary || 0, hours: job.hours || 0, training: 0, qualification: "None", note: "Pay and hours stay as they are." },
        { id: "better-job", label: "Apply for a better job", pay: betterPay, hours: (job.hours || 32) + 2, training: 1200, qualification: "Harbor certificate", note: "Needs a qualification. Higher pay is not guaranteed." },
        { id: "change-career", label: "Change careers", pay: change.pay, hours: change.hours, training: 800, qualification: "Career training", note: "A different role at " + change.employer + ". The listed pay is not a promise of later raises." },
      ],
    };
  }

  function careerResult(state, choice) {
    const pending = careerPending(state);
    const picked = pending.choices.find((item) => item.id === choice) || pending.choices[0];
    const before = { checking: state.checking, savings: state.savings, emergency: state.emergency, salary: state.job ? state.job.salary : 0 };
    let paid = { from: "" };
    if (picked.training) paid = payFromReserves(state, picked.training);
    state.flags.careerChoice = picked.id;
    const because = [];
    if (picked.id === "keep-job") {
      because.push("The current job stayed at " + money(before.salary) + " a month.");
    } else if (picked.id === "better-job") {
      because.push("Training cost " + money(picked.training) + (paid.from ? ", paid from " + paid.from : "") + ".");
      if (hasQualification(state) && state.job) {
        state.job.salary = picked.pay;
        state.job.hours = picked.hours;
        because.push("The qualification was already in place, and pay rose to " + money(state.job.salary) + " a month.");
      } else {
        state.credentials.push({ name: "Harbor certificate", kind: "certificate" });
        because.push("The Harbor certificate was recorded. The higher pay of " + money(picked.pay) + " was not guaranteed and did not start.");
      }
    } else {
      const next = changedCareer(state);
      if (state.job) {
        state.job.title = next.title;
        state.job.employer = next.employer;
        state.job.salary = next.pay;
        state.job.hours = next.hours;
      }
      because.push("Career training cost " + money(picked.training) + (paid.from ? ", paid from " + paid.from : "") + ".");
      because.push("The new role is " + next.title + " at " + money(next.pay) + " a month and " + next.hours + " hours a week. Later raises are not guaranteed.");
    }
    return {
      title: "What next for work?",
      kind: "opportunity",
      choice: picked.id,
      cashChange: round((state.checking + state.savings + state.emergency) - (before.checking + before.savings + before.emergency) - (paid.card || 0)),
      stressChange: 0,
      because,
      summary: "Career choice: " + picked.label + ". " + because.join(" "),
    };
  }

  function projectedMonthly(state, choice) {
    const saved = { shared: state.flags.sharedCosts, children: state.children, household: state.household };
    if (choice === "partner") state.flags.sharedCosts = true;
    if (choice === "child") {
      state.children = (state.children || 0) + 1;
      state.household = (state.household || 1) + 1;
    }
    const total = expenseTotal(state);
    state.flags.sharedCosts = saved.shared;
    state.children = saved.children;
    state.household = saved.household;
    return total;
  }

  function familyPending(state) {
    const now = expenseTotal(state);
    const partnerAfter = projectedMonthly(state, "partner");
    const childAfter = projectedMonthly(state, "child");
    return {
      id: "family-choice",
      title: "Household",
      description: "Family is optional. Stay as you are, share costs with a partner, or take on a child. None of these is chosen for you. Each card shows the monthly cost change.",
      choices: [
        { id: "stay-household", label: "Stay as you are", monthlyNow: now, monthlyAfter: now, change: 0, note: "The household stays as it is." },
        { id: "partner", label: "Share costs with a partner", monthlyNow: now, monthlyAfter: partnerAfter, change: round(partnerAfter - now), note: "Housing and food costs are shared. This does not add a second paycheck." },
        { id: "child", label: "Take on a child", monthlyNow: now, monthlyAfter: childAfter, change: round(childAfter - now), note: "Food and child costs rise each month." },
      ],
    };
  }

  function familyResult(state, choice) {
    const beforeCost = expenseTotal(state);
    state.flags.familyChoice = choice;
    if (choice === "partner") {
      state.flags.sharedCosts = true;
      state.relationships.partner = Math.max(state.relationships.partner, 70);
      state.relationships.married = true;
    } else if (choice === "child") {
      state.children = (state.children || 0) + 1;
      state.household = (state.household || 1) + 1;
    }
    const afterCost = expenseTotal(state);
    const because = [
      choice === "partner" ? "Shared costs changed monthly costs from " + money(beforeCost) + " to " + money(afterCost) + ". No second paycheck was added." : choice === "child" ? "A child changed monthly costs from " + money(beforeCost) + " to " + money(afterCost) + "." : "The household stayed as it was. Monthly costs stayed " + money(afterCost) + ".",
      "This choice was optional. Staying, sharing costs, and taking on a child are all allowed.",
    ];
    return {
      title: "Household",
      kind: "life",
      choice,
      cashChange: 0,
      stressChange: 0,
      because,
      summary: "Household choice: " + choice + ". " + because.join(" "),
    };
  }

  function billQuote(state, kind) {
    const bill = kind === "home" ? 920 : 680;
    const policy = policyOf(state, kind);
    const cost = policy ? Math.min(bill, policy.deductible) : bill;
    return { bill, cost, deductible: policy ? policy.deductible : null, covered: !!policy };
  }

  function billPending(state, kind) {
    const quote = billQuote(state, kind);
    const home = kind === "home";
    return {
      id: home ? "home-repair" : "health-bill",
      title: home ? "Home repair" : "Health bill",
      description: (home ? "A home repair bill arrived." : "A clinic bill arrived.") + (quote.covered ? " The " + kind + " policy deductible is " + money(quote.deductible) + ", so the cost now is " + money(quote.cost) + "." : " No " + kind + " policy was chosen, so the full bill of " + money(quote.bill) + " is due.") + " Car insurance does not pay this bill.",
      choices: [
        { id: "pay", label: home ? "Pay the home repair" : "Pay the health bill", bill: quote.bill, deductible: quote.deductible, cost: quote.cost, kind },
        { id: "delay", label: "Delay the payment", bill: quote.bill, cost: home ? 140 : 90, later: quote.cost, kind },
      ],
    };
  }

  function billResult(state, kind, choice) {
    const quote = billQuote(state, kind);
    const cost = choice === "delay" ? (kind === "home" ? 140 : 90) : quote.cost;
    const before = { checking: state.checking, savings: state.savings, emergency: state.emergency, stress: state.stress };
    const paid = payFromReserves(state, cost);
    if (choice === "delay") {
      state.flags.unpaidBills = state.flags.unpaidBills || [];
      state.flags.unpaidBills.push({ kind, amount: quote.cost, label: kind === "home" ? "The delayed home repair" : "The delayed health bill" });
    }
    state.stress = clamp(state.stress + (choice === "delay" ? 3 : 1), 0, 100);
    const policyName = kind === "home" ? "Home insurance" : "Health insurance";
    const because = [
      choice === "delay" ? "Delaying paid " + money(cost) + " now. The amount that was due, " + money(quote.cost) + ", comes due next month." : quote.covered ? policyName + " used its deductible. The bill was " + money(quote.bill) + ", and the amount paid was " + money(cost) + "." : "No " + kind + " policy was in place, so the full bill of " + money(quote.bill) + " was due.",
      paid.from ? "The bill was paid from " + paid.from + "." : "",
      kind === "health" ? "Car insurance and home insurance do not pay a health bill." : "Car insurance and health insurance do not pay a home repair.",
    ].filter(Boolean);
    return {
      title: kind === "home" ? "Home repair" : "Health bill",
      kind: "setback",
      choice,
      cost,
      cashChange: round((state.checking + state.savings + state.emergency) - (before.checking + before.savings + before.emergency) - (paid.card || 0)),
      stressChange: state.stress - before.stress,
      because,
      summary: (kind === "home" ? "Home repair" : "Health bill") + ": paid " + money(cost) + ". " + because.join(" "),
    };
  }

  function continueScenarioResult(state) {
    state.scenarioResult = null;
    return { ok: true, message: state.pendingScenario ? "The next decision is ready." : "The later choices are in place." };
  }

  function carListing(category) {
    return C.vehicles.find((car) => car.category === category && car.condition >= 62) || C.vehicles.find((car) => car.category === category);
  }

  function carOffer(state, listing) {
    const price = Math.round(listing.price * (state.economy.priceLevel || 1));
    const down = round(price * 0.1);
    const score = creditScore(state);
    const rate = score >= 720 ? 0.06 : score >= 640 ? 0.09 : 0.14;
    const payment = mortgagePayment(price - down, rate, 5);
    const fuel = Math.round((listing.powertrain === "electric" ? 45 : 120) * state.economy.fuel);
    return {
      price,
      down,
      payment,
      fuel,
      insurance: listing.insurance,
      reliability: listing.reliability,
      monthly: round(payment + listing.insurance + fuel + 25),
    };
  }

  function homeMonthly(home) {
    return round((home.rent || home.mortgage || 0) + (home.utilities || 0) + (home.insurance || 0) + (home.maintenance || 0) + (home.tax || 0));
  }

  function moveCost(state, home) {
    return round((home.rent || 0) + Math.round(400 * locOf(state).col));
  }

  function openingDecision(state) {
    if (!state || state.ended) return null;
    state.flags = state.flags || {};
    if (state.openingResult) return null;
    if (!state.flags.openingPath && !state.flags.openingCar && !state.flags.openingHome && !state.job && !(state.education && state.education.enrolled)) {
      const college = C.programs.find((program) => program.kind === "community" && !program.admitGpa) || C.programs[0];
      const university = C.programs.find((program) => program.kind === "public") || college;
      const tradeSchool = C.programs.find((program) => program.kind === "trade" && !program.admitGpa) || C.programs.find((program) => program.kind === "trade");
      const trade = C.programs.find((program) => program.kind === "apprenticeship") || tradeSchool;
      const startup = BUSINESS.consulting.startup;
      const cash = round(state.checking + state.savings);
      return {
        kind: "path",
        title: "How will you start?",
        teach: "University and community college use tuition, on different schedules. Trade school is shorter than a degree. An apprenticeship can pay a stipend while you train. A gap year has no tuition and no pay. Work can bring pay now. A small business needs startup cash, and revenue is not profit. None of these is always the better start.",
        options: [
          { id: "university", title: "University", subtitle: "Northline University", facts: [["Tuition", money(university.tuition) + " a month"], ["Time", university.months + " months"], ["Pay now", money(0)], ["Credential", "After the program"]] },
          { id: "college", title: "College", subtitle: "Harbor Community College", facts: [["Tuition", money(college.tuition) + " a month"], ["Time", college.months + " months"], ["Pay now", money(0)], ["Credential", "After the program"]] },
          { id: "trade-school", title: "Trade school", subtitle: "Milltown Trade School", facts: [["Tuition", money(tradeSchool.tuition) + " a month"], ["Time", tradeSchool.months + " months"], ["Pay now", money(0)], ["Credential", "After the program"]] },
          { id: "trade", title: "Apprenticeship", subtitle: "Cedar Trade Hall", facts: [["Tuition", money(trade.tuition) + " a month"], ["Time", trade.months + " months"], ["Pay now", money(trade.stipend || 0) + " a month"], ["Credential", "After training"]] },
          { id: "gap", title: "Gap year", subtitle: "A year before school or work", facts: [["Tuition", money(0)], ["Time", "12 months"], ["Pay now", money(0)], ["Credential", "None"]] },
          { id: "work", title: "Work", subtitle: "Start earning now", facts: [["Tuition", money(0)], ["Time", "Can start this month"], ["Pay now", "After a job is chosen"], ["Credential", "Not required"]] },
          { id: "business", title: "Small business", subtitle: "Consulting", available: cash >= startup, facts: [["Startup cost", money(startup)], ["Cash on hand", money(cash)], ["Pay now", "Not a salary"], ["Monthly cost", money(BUSINESS.consulting.insurance) + " insurance"], ["Can start now", cash >= startup ? "Yes" : "No, cash is short"]] },
        ],
      };
    }
    if (!state.flags.openingCar && !state.vehicles.length && !state.flags.openingCarPick) {
      const hatch = carListing("hatchback");
      const sedan = carListing("sedan");
      const transit = round(70 * locOf(state).col);
      const options = [{
        id: "no-car",
        title: "No car",
        art: "bus",
        subtitle: "Bus and walking",
        facts: [
          ["Price now", money(0)],
          ["Monthly cost", money(transit)],
          ["Payment", "None"],
          ["New or used", "No vehicle"],
          ["Reliability", "Depends on the route"],
        ],
      }];
      [["hatchback", hatch, "Hatchback"], ["sedan", sedan, "Sedan"]].forEach((row) => {
        const listing = row[1];
        if (!listing) return;
        const offer = carOffer(state, listing);
        options.push({
          id: listing.id,
          title: row[2],
          art: row[0] === "sedan" ? "sedan" : "hatch",
          subtitle: listing.year + " " + listing.make + " " + listing.model,
          facts: vehicleFacts(listing, offer),
        });
      });
      return {
        kind: "car",
        title: "Which car?",
        teach: "No car keeps cash free and uses the bus. A lower price is not always the lower cost to own. Fuel, insurance, maintenance, and reliability change the monthly cost. Neither choice is always the better one.",
        options: options.slice(0, 3),
      };
    }
    if (state.flags.openingCarPick && !state.flags.openingCar) {
      const listing = C.vehicles.find((car) => car.id === state.flags.openingCarPick);
      const offer = carOffer(state, listing);
      const lease = round(offer.price * 0.018);
      const principal = round(offer.price - offer.down);
      const score = creditScore(state);
      const rate = score >= 720 ? 0.06 : score >= 640 ? 0.09 : 0.14;
      const cash = round(state.checking + state.savings);
      const options = [
        { id: "pay-cash", title: "Buy outright", subtitle: listing.make + " " + listing.model, available: state.checking >= offer.price, facts: [["Due now", money(offer.price)], ["Payment", "None"], ["Ownership", "You own it"], ["Monthly cost", money(offer.monthly - offer.payment)], ["Checking", money(state.checking)], ["Can pay now", state.checking >= offer.price ? "Yes" : "No, checking is short"]] },
        { id: "pay-finance", title: "Finance", subtitle: listing.make + " " + listing.model, available: cash >= offer.down, facts: [["Down payment", money(offer.down)], ["Loan amount", money(principal)], ["Rate", Math.round(rate * 1000) / 10 + "%"], ["Term", "5 years"], ["Loan payment", money(offer.payment) + " a month"], ["Total interest", money(round(offer.payment * 60 - principal))], ["Ownership cost", money(round(offer.down + offer.payment * 60))], ["Monthly cost", money(offer.monthly)], ["Can pay now", cash >= offer.down ? "Yes" : "No, cash is short"]] },
        { id: "pay-lease", title: "Lease", subtitle: listing.make + " " + listing.model, available: state.checking >= lease, facts: [["Due now", money(lease)], ["Payment", money(lease) + " a month"], ["Term", "36 months"], ["Ownership", "You do not own it"], ["Monthly cost", money(lease + listing.insurance + offer.fuel + 25)], ["Can pay now", state.checking >= lease ? "Yes" : "No, checking is short"]] },
      ];
      return {
        kind: "car-pay",
        title: "How will you pay for the car?",
        teach: "Buying outright uses cash now and avoids a loan. Financing uses a down payment and a monthly payment, and the car loses value. A lease usually costs less each month, and you do not own the car. A lower payment is not always the lower total cost.",
        options,
      };
    }
    if (state.flags.openingBuyPick && !state.flags.openingHome) {
      return mortgageDecision(state);
    }
    if (!state.flags.openingHome) {
      const current = state.housing;
      const options = [{
        id: "stay",
        title: "Rent alone",
        art: "alone",
        subtitle: current.neighborhood,
        facts: [
          ["Rent", money(current.rent || 0)],
          ["Commute", (current.commute || 0) + " min"],
          ["Insurance", money(current.insurance || 0)],
          ["Monthly cost", money(homeMonthly(current))],
          ["Privacy", "You live alone"],
        ],
      }, {
        id: "roommates",
        title: "Roommates",
        art: "roommates",
        subtitle: "Share a larger apartment",
        facts: [
          ["Your rent", money(round((current.rent || 0) * 0.55))],
          ["Commute", (current.commute || 0) + " min"],
          ["Insurance", money(round((current.insurance || 0) * 0.5))],
          ["Monthly cost", money(round(homeMonthly(current) * 0.55))],
          ["Privacy", "Shared rooms"],
        ],
      }, {
        id: "family",
        title: "Family",
        art: "family",
        subtitle: "Live with family",
        facts: [
          ["Rent", money(200)],
          ["Commute", "34 min"],
          ["Insurance", money(0)],
          ["Monthly cost", money(240)],
          ["Privacy", "Shared home"],
        ],
      }];
      const rentals = C.housing.filter((home) => home.location === state.location && home.rent && home.id !== current.id)
        .sort((a, b) => homeMonthly(a) - homeMonthly(b));
      const affordable = rentals.filter((home) => state.checking + state.savings >= moveCost(state, home));
      const picks = [];
      if (affordable[0] || rentals[0]) picks.push(affordable[0] || rentals[0]);
      const costlier = rentals.slice().reverse().find((home) => !picks.some((pick) => pick.id === home.id) && home.neighborhood !== (picks[0] && picks[0].neighborhood));
      if (costlier) picks.push(costlier);
      const placeName = { Ballard: "Harbor Flats", "Capitol Hill": "Cedar Hill", "Beacon Hill": "Juniper Hill" };
      picks.forEach((home) => {
        options.push({
          id: home.id,
          title: placeName[home.neighborhood] || home.neighborhood,
          subtitle: "Rent " + (/^[aeiou]/i.test(home.kind) ? "an " : "a ") + home.kind,
          facts: [
            ["Rent", money(home.rent)],
            ["Commute", home.commute + " min"],
            ["Insurance", money(home.insurance)],
            ["Monthly cost", money(homeMonthly(home))],
            ["Move now", money(moveCost(state, home))],
          ],
        });
      });
      const sale = C.housing.filter((home) => home.location === state.location && home.price).sort((a, b) => a.price - b.price)[0];
      let buyNote = "";
      if (sale) {
        const price = Math.round(sale.price * state.economy.housing);
        const down = round(price * 0.1);
        const closing = round(price * 0.03);
        const payment = mortgagePayment(price - down, state.economy.rates + 0.01, 30);
        const monthly = round(payment + sale.utilities + sale.insurance + sale.maintenance + price * sale.taxRate / 12);
        buyNote = " Buying the lowest-priced nearby home would need " + money(down + closing) + " now and about " + money(monthly) + " a month. Renting the current place is " + money(homeMonthly(current)) + " a month.";
        if (state.checking + state.savings >= down + closing && creditScore(state) >= 620) {
          options.push({
            id: "buy-" + sale.id,
            title: "Buy a " + sale.kind,
            art: sale.kind === "condo" ? "condo" : sale.kind === "townhouse" ? "townhouse" : "house",
            subtitle: placeName[sale.neighborhood] || sale.neighborhood,
            facts: [
              ["Price", money(price)],
              ["Down payment", money(down)],
              ["Closing costs", money(closing)],
              ["Monthly cost", money(monthly)],
              ["Commute", sale.commute + " min"],
            ],
          });
        }
      }
      const buyOption = options.find((option) => option.id.indexOf("buy-") === 0);
      if (buyOption) {
        buyOption.subtitle = "Buying is not always better";
        buyOption.note = "Buying uses a down payment now. The monthly cost can be higher than rent, and buying is not always better.";
      }
      const shown = options.filter((option) => option.id === "stay" || option.id === "roommates" || option.id === "family" || (buyOption && option.id === buyOption.id));
      return {
        kind: "home",
        title: "Where will you live?",
        teach: "Renting alone keeps the space to yourself and costs more each month. Roommates split the rent and share the rooms. Living with family usually costs less and can mean a longer commute. Buying uses a deposit and adds a mortgage, taxes, insurance, and maintenance. A lower monthly rent is not the same as a lower long-term cost." + buyNote + (buyOption ? " The buy card is beside the rent cards. Buying is not always better." : " Buying is listed only when the deposit and closing costs can be paid now.") + " Neither choice is always the better one.",
        options: shown,
      };
    }
    if (!state.flags.openingInsurance) {
      const steps = [
        { key: "car", title: "Car insurance", cover: "Car", bill: "a car repair", basic: { premium: 28, deductible: 800 }, full: { premium: 110, deductible: 150 } },
        { key: "health", title: "Health insurance", cover: "Health", bill: "a health bill", basic: { premium: 32, deductible: 600 }, full: { premium: 78, deductible: 150 } },
        { key: "home", title: "Home insurance", cover: "Home", bill: "a home bill", basic: { premium: 14, deductible: 1000 }, full: { premium: 36, deductible: 250 } },
      ];
      const step = steps.find((item) => !state.flags["openingCover" + item.key]) || steps[0];
      return {
        kind: "insurance",
        cover: step.key,
        title: step.title,
        teach: "Car, health, and home are separate needs. For this need, compare a cheaper policy with a higher deductible and a fuller policy with a lower deductible, or decline coverage. Choosing one need does not remove the others. The premium is the monthly price. The deductible is what you pay when this policy covers " + step.bill + ". A later bill uses the matching policy. The cheaper policy is not always the lower cost.",
        options: [
          { id: step.key + "-basic", title: "Cheaper " + step.cover.toLowerCase() + " policy", subtitle: "Lower premium, higher deductible", facts: [["Policy", step.cover], ["Premium", money(step.basic.premium) + " a month"], ["Deductible", money(step.basic.deductible)], ["Monthly cost", money(step.basic.premium)]] },
          { id: step.key + "-full", title: "Fuller " + step.cover.toLowerCase() + " policy", subtitle: "Higher premium, lower deductible", facts: [["Policy", step.cover], ["Premium", money(step.full.premium) + " a month"], ["Deductible", money(step.full.deductible)], ["Monthly cost", money(step.full.premium)]] },
          { id: "decline-" + step.key, title: "No " + step.title.toLowerCase(), subtitle: "No coverage for this need", facts: [["Policy", step.cover], ["Premium", money(0) + " a month"], ["Deductible", "No coverage"], ["Monthly cost", money(0)]] },
        ],
      };
    }
    if (!state.flags.openingJob && !state.job) {
      const wanted = ["Office assistant", "Line cook", "Medical assistant"];
      const options = [];
      wanted.forEach((title) => {
        const listing = C.jobs.find((job) => job.title === title && job.location === state.location && ESafeQualified(state, job));
        if (!listing) return;
        const pay = Math.round((listing.salaryMin + listing.salaryMax) / 2);
        options.push({
          id: listing.id,
          title: listing.title,
          art: listing.title === "Line cook" ? "kitchen" : listing.title === "Medical assistant" ? "clinic" : "office",
          subtitle: ({ "Office assistant": "Harbor Office", "Line cook": "Cedar Kitchen", "Medical assistant": "Northline Clinic" }[listing.title] || listing.employer) + " · " + listing.industry,
          facts: [
            ["Pay", money(pay) + " a month"],
            ["Hours", listing.hours + " a week"],
            ["Stability", listing.stability === "steady" ? "Steady" : "Market"],
            ["Commute", ((state.housing && state.housing.commute) || 0) + " min"],
            ["Benefits", listing.title === "Medical assistant" || listing.benefits ? "Included" : "Not included"],
          ],
        });
      });
      if (state.flags.openingPath === "gap") {
        options.unshift({
          id: "keep-gap",
          title: "Keep the gap year",
          subtitle: "No school and no job yet",
          facts: [["Pay", money(0) + " a month"], ["Hours", "Open time"], ["Tuition", money(0)], ["Commute", "None"]],
        });
      }
      if (state.education && state.education.enrolled) {
        options.unshift({
          id: "school-only",
          title: "School only",
          subtitle: state.education.name,
          facts: [
            ["Pay", money(state.education.stipend || 0) + " a month"],
            ["Hours", "Study time"],
            ["Tuition", money(state.education.tuition) + " a month"],
            ["Commute", ((state.housing && state.housing.commute) || 0) + " min"],
          ],
        });
      }
      return {
        kind: "job",
        title: "Which work?",
        teach: "The cards differ in pay, hours, commute, and benefits. A steady listing is not a promise that the job lasts. Higher pay can come with a different schedule or no benefits. The commute is the one from the home already chosen. Neither job is always the better one.",
        options: options.slice(0, 4),
      };
    }
    if (!state.flags.openingBudget && !state.flags.openingClosed) {
      return {
        kind: "budget",
        title: "This month's budget",
        teach: "Take-home pay is what remains after tax. Money left is take-home minus housing, car, food, insurance, debt, and the other monthly costs. Saving moves cash out of checking. Spending less on food leaves more money left. Neither a higher saving amount nor a higher food budget is always better.",
        options: [],
      };
    }
    return null;
  }

  function vehicleFacts(listing, offer) {
    return [
      ["Price", money(offer.price)],
      ["Monthly cost", money(offer.monthly)],
      ["Payment", money(offer.payment) + " a month"],
      ["Down payment", money(offer.down)],
      ["New or used", listing.year >= 2024 ? "New" : "Used"],
      ["Reliability", String(listing.reliability)],
      ["Fuel", listing.mpg + (listing.powertrain === "electric" ? " mpge" : " mpg")],
      ["Insurance", money(listing.insurance) + " a month"],
      ["Maintenance", money(listing.maintenance || 40) + " estimate"],
      ["Registration", money(12) + " a month"],
      ["Depreciation", money(Math.round(offer.price * 0.12)) + " first year"],
      ["Seats", "5"],
      ["Cargo", listing.category === "sedan" ? "Medium" : "Small"],
    ];
  }

  function budgetSnapshot(state) {
    const costs = livingCosts(state);
    const housing = state.housing || {};
    const carInsurance = state.vehicles.reduce((sum, car) => sum + (car.insurance || 0), 0);
    const car = round(Math.max(0, costs.transport - carInsurance));
    const insurance = round((housing.insurance || 0) + carInsurance + costs.health);
    const housingOnly = round(Math.max(0, costs.housing - (housing.insurance || 0)));
    const gross = state.job ? state.job.salary : 0;
    const stipend = state.education && state.education.stipend ? state.education.stipend : 0;
    const income = takeHomePay(state, gross + stipend).net;
    const leasePay = state.flags.lease ? state.flags.lease.payment : 0;
    const carCost = round(car + leasePay);
    const expenses = round(expenseTotal(state) + leasePay);
    return {
      takeHome: income,
      housing: housingOnly,
      car: carCost,
      food: costs.food,
      insurance,
      debt: costs.debt,
      other: round(expenses - housingOnly - carCost - costs.food - insurance - costs.debt - costs.tuition - costs.family),
      tuition: costs.tuition,
      family: costs.family,
      moneyLeft: round(income - expenses),
      savings: state.savings,
      emergency: state.emergency,
    };
  }

  function takeHomePay(state, gross) {
    return takeHome(state, gross);
  }

  function adjustBudget(state, change) {
    state.budget = state.budget || { food: 1, spend: 1 };
    if (change === "food-down") state.budget.food = 0.8;
    else if (change === "food-up") state.budget.food = 1.2;
    else if (change === "save") {
      const moved = transfer(state, "checking", "savings", 50);
      if (!moved.ok) return moved;
    } else if (change === "unsave") {
      const moved = transfer(state, "savings", "checking", 50);
      if (!moved.ok) return moved;
    }
    else if (change === "done") {
      state.flags.openingBudget = true;
      state.flags.openingClosed = true;
      state.flags.startingMonthlyCosts = expenseTotal(state);
      return { ok: true, message: "The budget is set for now. It can still be changed later." };
    } else return { ok: false, message: "That budget change is not available." };
    return { ok: true, message: "The budget numbers changed.", budget: budgetSnapshot(state) };
  }

  function ESafeQualified(state, job) {
    return qualified(state, job).ok;
  }

  function chooseOpening(state, choiceId) {
    const decision = openingDecision(state);
    if (!decision) return { ok: false, message: "No opening decision is waiting." };
    const option = decision.options.find((item) => item.id === choiceId);
    if (!option) return { ok: false, message: "That option is not on this decision." };
    if (option.available === false) {
      state.flags.openingNotice = option.title + " cannot be paid with the cash on hand.";
      return { ok: false, message: state.flags.openingNotice };
    }
    state.flags.openingNotice = "";
    const before = {
      cash: round(state.checking + state.savings),
      costs: expenseTotal(state),
      debt: debtTotal(state),
    };
    let result;
    if (decision.kind === "path") {
      state.flags.openingPath = choiceId;
      if (choiceId === "work") {
        log(state, "Chose to start with work.");
        result = { ok: true, message: "No tuition started. A job can be chosen after the car and home." };
      } else if (choiceId === "gap") {
        state.flags.gapYear = 12;
        log(state, "Chose a gap year.");
        result = { ok: true, message: "No tuition and no pay started. Living costs still come due." };
      } else if (choiceId === "business") {
        result = startBusiness(state, "consulting");
        if (!result.ok) {
          state.flags.openingNotice = result.message;
          return result;
        }
        result = { ok: true, message: "The consulting business started. Startup cash left the personal accounts. Revenue is not profit." };
      } else {
        const program = choiceId === "university"
          ? (C.programs.find((item) => item.kind === "public") || C.programs[0])
          : choiceId === "trade-school"
            ? (C.programs.find((item) => item.kind === "trade" && !item.admitGpa) || C.programs.find((item) => item.kind === "trade"))
            : choiceId === "college"
              ? (C.programs.find((item) => item.kind === "community" && !item.admitGpa) || C.programs[0])
              : (C.programs.find((item) => item.kind === "apprenticeship") || C.programs.find((item) => item.kind === "trade"));
        const admit = program.admitGpa;
        program.admitGpa = 0;
        result = enroll(state, program.id, false);
        program.admitGpa = admit;
        if (!result.ok) return result;
        result = { ok: true, message: state.education.name + " started. Tuition is " + money(state.education.tuition) + " a month for " + state.education.left + " months." + (state.education.stipend ? " The stipend is " + money(state.education.stipend) + " a month." : "") };
      }
    } else if (decision.kind === "car") {
      if (choiceId === "no-car") {
        state.flags.openingCar = "none";
        log(state, "Chose to live without a car.");
        result = { ok: true, message: "No car payment started. Getting around still has a monthly cost." };
      } else {
        state.flags.openingCarPick = choiceId;
        result = { ok: true, message: "The next choice is how to pay for the car." };
      }
    } else if (decision.kind === "car-pay") {
      const how = choiceId === "pay-cash" ? "cash" : choiceId === "pay-lease" ? "lease" : "finance";
      result = buyVehicle(state, state.flags.openingCarPick, how);
      if (!result.ok) {
        state.flags.openingNotice = result.message;
        return result;
      }
      state.flags.openingCar = state.flags.openingCarPick;
    } else if (decision.kind === "home") {
      if (choiceId === "stay") {
        state.flags.openingHome = "stay";
        state.flags.housingChoice = state.housing.neighborhood + " stay";
        log(state, "Stayed in " + state.housing.neighborhood + ".");
        result = { ok: true, message: "You stayed. No deposit or moving cost was paid." };
      } else if (choiceId === "roommates") {
        const current = state.housing;
        state.housing = {
          id: "roommate",
          kind: "shared",
          rent: round((current.rent || 0) * 0.55),
          utilities: round((current.utilities || 0) * 0.55),
          insurance: round((current.insurance || 0) * 0.5),
          maintenance: 0,
          tax: 0,
          commute: current.commute || 28,
          neighborhood: "Shared apartment",
          location: state.location,
        };
        state.flags.openingHome = "roommates";
        state.flags.housingChoice = "roommates";
        log(state, "Moved in with roommates.");
        result = { ok: true, message: "Your share of the rent is " + money(state.housing.rent) + " a month." };
      } else if (choiceId === "family") {
        state.housing = { id: "family-home", kind: "family", rent: 200, utilities: 40, insurance: 0, maintenance: 0, tax: 0, commute: 34, neighborhood: "Family home", location: state.location };
        state.flags.openingHome = "family";
        state.flags.housingChoice = "family";
        log(state, "Moved in with family.");
        result = { ok: true, message: "Family housing costs " + money(200) + " rent and " + money(40) + " utilities. The commute is 34 minutes." };
      } else if (choiceId.indexOf("buy-") === 0) {
        state.flags.openingBuyPick = choiceId.slice(4);
        result = { ok: true, message: "The home is not bought yet. Compare two mortgage offers before you confirm." };
      } else {
        result = rentHome(state, choiceId, true);
        if (!result.ok) {
          state.flags.openingNotice = result.message;
          return result;
        }
        state.flags.openingHome = choiceId;
      }
    } else if (decision.kind === "mortgage") {
      result = buyHome(state, state.flags.openingBuyPick, choiceId);
      if (!result.ok) {
        state.flags.openingNotice = result.message;
        return result;
      }
      state.flags.openingHome = choiceId;
      state.flags.housingChoice = state.housing.neighborhood + " buy";
    } else if (decision.kind === "insurance") {
      const policies = {
        "car-basic": { name: "Cheaper car policy", kind: "car", premium: 28, deductible: 800 },
        "car-full": { name: "Fuller car policy", kind: "car", premium: 110, deductible: 150 },
        "health-basic": { name: "Cheaper health policy", kind: "health", premium: 32, deductible: 600 },
        "health-full": { name: "Fuller health policy", kind: "health", premium: 78, deductible: 150 },
        "home-basic": { name: "Cheaper home policy", kind: "home", premium: 14, deductible: 1000 },
        "home-full": { name: "Fuller home policy", kind: "home", premium: 36, deductible: 250 },
      };
      const kind = decision.cover;
      if (!kind || (choiceId !== kind + "-basic" && choiceId !== kind + "-full" && choiceId !== "decline-" + kind)) return { ok: false, message: "Choose a policy or decline this coverage." };
      state.policies = state.policies || { car: null, health: null, home: null };
      if (choiceId.indexOf("decline-") === 0) {
        state.policies[kind] = { name: kind + " insurance", kind, declined: true, premium: 0, deductible: null };
        result = { ok: true, message: kind.charAt(0).toUpperCase() + kind.slice(1) + " insurance was declined. The other policies are decided separately." };
      } else {
        state.policies[kind] = policies[choiceId];
        result = { ok: true, message: policies[choiceId].name + " costs " + money(policies[choiceId].premium) + " a month. The deductible is " + money(policies[choiceId].deductible) + ". The other policies are decided separately." };
      }
      state.policy = policyOf(state, "car");
      state.flags["openingCover" + kind] = choiceId;
      if (state.flags.openingCovercar && state.flags.openingCoverhealth && state.flags.openingCoverhome) state.flags.openingInsurance = true;
      log(state, result.message);
    } else if (choiceId === "keep-gap") {
      state.flags.openingJob = "gap";
      log(state, "Kept the gap year without a job.");
      result = { ok: true, message: "The gap year continues. No job pay started." };
    } else if (choiceId === "school-only") {
      state.flags.openingJob = "school-only";
      log(state, "Kept the school schedule without a job.");
      result = { ok: true, message: "School continues. No job pay started." };
    } else {
      const listing = C.jobs.find((job) => job.id === choiceId);
      if (!listing) return { ok: false, message: "That job is not listed." };
      const pay = Math.round((listing.salaryMin + listing.salaryMax) / 2);
      hire(state, listing, pay, false);
      if (listing.title === "Medical assistant") state.job.benefits = true;
      state.flags.openingJob = choiceId;
      result = { ok: true, message: "Started as " + listing.title + " at " + money(pay) + " a month." };
    }
    const after = {
      cash: round(state.checking + state.savings),
      costs: expenseTotal(state),
      debt: debtTotal(state),
    };
    const lines = [
      option.title + " was chosen.",
      "Cash on hand changed from " + money(before.cash) + " to " + money(after.cash) + ".",
      "Monthly costs changed from " + money(before.costs) + " to " + money(after.costs) + ".",
      "Debt changed from " + money(before.debt) + " to " + money(after.debt) + ".",
      result.message,
    ];
    if (decision.kind === "home" && state.housing) lines.push("The commute is now " + (state.housing.commute || 0) + " minutes.");
    if (decision.kind === "job" && state.job) lines.push(state.job.title + " is listed as " + (state.job.stability === "steady" ? "steady" : "market") + ".");
    state.openingResult = { title: "What that choice changed", lines };
    return { ok: true, message: result.message, changed: state.openingResult };
  }

  function continueOpening(state) {
    state.openingResult = null;
    if (!openingDecision(state)) state.flags.openingClosed = true;
    return { ok: true, message: openingDecision(state) ? "The next decision is ready." : "The first choices are in place." };
  }

  function nextStep(state) {
    if (state.ended) return { short: "Read the report", title: "This life has ended", detail: "Open the lifetime report. It uses only what this life recorded.", view: "Overview", action: "report" };
    if (state.openingResult) return { short: "See what changed", title: "What that choice changed", detail: state.openingResult.lines.join(" "), view: "Decision", action: "opening" };
    if (state.scenarioResult) return { short: "See what changed", title: state.scenarioResult.title, detail: state.scenarioResult.summary, view: "Decision", action: "opening" };
    if (openingDecision(state)) return { short: "Make the choice", title: openingDecision(state).title, detail: openingDecision(state).teach, view: "Decision", action: "opening" };
    if (state.pendingScenario) return { short: "Make the choice", title: state.pendingScenario.title, detail: state.pendingScenario.description, view: "Decision", action: "scenario" };
    if (state.pending) return { short: "Decide the event", title: "A decision is waiting", detail: state.pending.title + ". The calendar stays paused until you choose. Each option changes money, time, or a relationship.", view: "Events", action: "event" };
    if (state.interview) return { short: "Finish the interview", title: "The interview is open", detail: "Answer the current question. The employer scores the answers together with the labor market. One answer is not always the best one.", view: "Career", action: "interview" };
    if (state.offer) return { short: "Decide the offer", title: "A job offer is open", detail: "You can negotiate, accept, or decline. Accepting changes this month's pay and hours. Declining keeps the search open.", view: "Career" };
    if (state.card && state.card.balance > state.card.limit * 0.6) return { short: "Review the card", title: "The card balance is high", detail: "A card covers a shortfall now and charges interest later. Paying it down lowers the cost. Leaving it grows the balance.", view: "Finances" };
    if (state.scenario === "founder" && !state.business && !state.job) {
      return { short: "Open the business or find work", title: "The business idea is waiting", detail: "Business shows startup costs and categories. A job can pay the bills while you save. Opening now uses cash that also covers rent. Neither path is always better.", view: "Business" };
    }
    if (!state.job && !(state.education && state.education.enrolled)) {
      return { short: "Choose work or school", title: "Choose a first path", detail: "You have no job and no program. A job pays sooner. School or a trade takes time and can open later jobs. Neither choice is always better.", view: "Career" };
    }
    if (state.education && state.education.enrolled && state.education.performance < 55) {
      return { short: "Protect the program", title: "The program needs attention", detail: "Performance is low. More study can help. A job can pay costs and leave less study time. Withdrawing stops tuition and ends the credential path.", view: "Education" };
    }
    if (!state.job) return { short: "Find work or advance", title: "Income is not in place", detail: "Advance a month to continue school or training, or open Career and interview. Waiting is allowed. Costs still come due.", view: "Career" };
    if (state.checking + state.savings < expenseTotal(state)) return { short: "Cover this month", title: "Cash is thin", detail: "Monthly costs are higher than cash on hand. Savings, fewer costs, or more income can cover the gap. A card is available and it is expensive.", view: "Finances" };
    if (state.savings < 1000) return { short: "Set cash aside", title: "Savings are still small", detail: "Moving some checking into savings keeps cash for a repair or a missed paycheck. Saving less leaves more to spend now.", view: "Finances" };
    if (state.age >= 65 && !state.flags.retired) return { short: "Review retirement", title: "Retirement is available", detail: "You can keep working or retire. Retirement stops wages. Withdrawals then have to last. The game does not force a retirement age.", view: "Investments" };
    return { short: "Advance one month", title: "Live the next month", detail: "Income, costs, and time move together. Pause happens if a decision appears. Use the other screens when you want to change a job, home, loan, or savings plan.", view: "Overview", action: "advance" };
  }

  function lesson(kind, state) {
    const lessons = {
      job: {
        title: "Taking a job",
        before: "A job changes pay, hours, and the city of the work this month. Take-home pay is lower than the posted salary because tax comes out first.",
        later: "Later the job can add experience, a raise, or a promotion. A higher salary can still be the weaker choice if the hours, commute, or fit are worse. You can decline and keep looking.",
        confirm: "Start the interview",
        after: "The interview answers and the labor market decide whether an offer appears. An offer can still be negotiated, accepted, or declined.",
      },
      accept: {
        title: "Accepting an offer",
        before: "Accepting starts the salary and the schedule. If the job is in another city, you still live where you are until you move.",
        later: "Staying builds experience. Quitting stops the income. Another offer can still appear later.",
        confirm: "Accept the offer",
        after: "The job now sets monthly pay and hours. Experience grows while you stay. Quitting stops that income.",
      },
      school: {
        title: "Choosing school",
        before: "A degree program uses months and tuition. A grant lowers tuition and is not repaid. A student loan pays tuition now and becomes a monthly debt later.",
        later: "Finishing can open jobs that ask for a degree. It does not guarantee an offer. Working while enrolled pays bills and can lower course performance.",
        confirm: "Enroll",
        after: "Tuition is now a monthly cost. The credential comes only if the program is finished with steady performance.",
      },
      trade: {
        title: "Choosing a trade or apprenticeship",
        before: "A trade program is usually shorter than a degree. An apprenticeship can pay a stipend while you train, on a different path from a four-year school.",
        later: "Trade training can qualify you for skilled work sooner. Some later roles still ask for a degree or more experience. Leaving early stops the credential.",
        confirm: "Start this path",
        after: "Training time has started. A stipend or later trade work can follow. Leaving early stops the credential.",
      },
      rent: {
        title: "Renting a home",
        before: "Renting needs a deposit and moving costs now. After that, rent and utilities come due every month. The deposit is cash set aside, not a purchase.",
        later: "Rent can rise at renewal. Moving again costs money. Renting keeps savings free for other uses and does not build ownership.",
        confirm: "Apply to rent",
        after: "The deposit and moving costs left cash now. Rent and utilities will come due every month. You do not own the home.",
      },
      buy: {
        title: "Buying a home",
        before: "Buying needs a down payment and closing costs now. The mortgage payment, taxes, insurance, and maintenance continue after the purchase.",
        later: "A larger down payment lowers the loan and the interest. Buying is not always better than renting if the payment leaves too little cash. You can sell later, and selling has costs.",
        confirm: "Buy this home",
        after: "Cash went to the down payment and closing costs. The mortgage, taxes, insurance, and maintenance continue.",
      },
      finance: {
        title: "Financing a car",
        before: "Financing uses a down payment now and a monthly loan payment after that. The lender looks at credit. A lower score usually means a higher rate.",
        later: "A longer or costlier loan raises the total interest. The car also loses value. Paying cash avoids the loan and uses savings that could cover a surprise.",
        confirm: "Finance this car",
        after: "A down payment left cash now. The loan payment and interest continue, and the car will lose value.",
      },
      lease: {
        title: "Leasing a car",
        before: "A lease usually costs less each month than buying. The first payment is due now. You do not own the car.",
        later: "When the lease ends, or if you return it early, the payments stop and you have no vehicle to sell. Returning early can cost a fee.",
        confirm: "Lease this car",
        after: "The lease payment started. You can use the car. You cannot sell it, and returning it early can cost a fee.",
      },
      credit: {
        title: "Using credit",
        before: "A card or loan covers a cost when cash is short. Interest is added to the unpaid balance.",
        later: "Paying on time helps credit. Carrying a high balance raises the cost and can make the next loan harder. Cash or savings avoids that interest.",
        confirm: "Use credit",
        after: "The balance changed. Unpaid credit keeps charging interest. Paying it down lowers that later cost.",
      },
      save: {
        title: "Saving",
        before: "Moving cash into savings or an emergency fund does not earn a wage. It keeps money available for a later bill.",
        later: "Savings can cover a repair without a new high-interest balance. Cash left in checking is easier to spend this month.",
        confirm: "Move the money",
        after: "Checking fell and the saved account rose. That cash is still yours, and it is less ready to spend this month.",
      },
      invest: {
        title: "Investing",
        before: "Investing moves cash into a simulated price. The value can rise or fall. These prices are Simulated. They are not Live or Delayed quotes.",
        later: "Money left invested has more time to change. Selling returns cash and ends that holding. No return is guaranteed. Keeping the cash avoids the price swings.",
        confirm: "Invest",
        after: "Cash became a simulated holding. The value can rise or fall. No return is guaranteed.",
      },
      business: {
        title: "Starting a business",
        before: "Opening a business uses startup cash for registration, equipment, and a small opening balance. The business then has its own cash, costs, and demand.",
        later: "A profit can be drawn into personal cash. A slow stretch can drain the business. Closing returns what cash is left and ends the income. A job is steadier and usually pays less of the upside.",
        confirm: "Open the business",
        after: "Startup cash left your accounts. The business now has its own cash, costs, and demand. It can profit or fail.",
      },
      refinance: {
        title: "Refinancing",
        before: "Refinancing replaces the current mortgage rate and payment. Closing costs are due now.",
        later: "A lower rate can reduce interest over the remaining years. Closing costs can erase that saving if the new rate is not much lower. Keeping the current loan avoids the fee.",
        confirm: "Refinance",
        after: "Closing costs were paid. The mortgage rate and monthly payment are now the new ones.",
      },
    };
    return lessons[kind] || null;
  }

  function withdrawProgram(state) {
    if (!state.education || !state.education.enrolled) return { ok: false, message: "You are not enrolled." };
    log(state, "Withdrew from " + state.education.name + ".");
    state.education = null;
    return { ok: true, message: "You left the program. Tuition stops. No credential was awarded." };
  }

  function changeMajor(state, programId) {
    if (!state.education || !state.education.enrolled) return { ok: false, message: "You are not enrolled." };
    const program = C.programs.find((p) => p.id === programId);
    if (!program) return { ok: false, message: "That program is not listed." };
    if (program.id === state.education.programId) return { ok: false, message: "That is already the current program." };
    const kept = Math.max(1, Math.round(state.education.left * 0.7));
    state.education.programId = program.id;
    state.education.name = program.name;
    state.education.field = program.field;
    state.education.kind = program.kind;
    state.education.tuition = program.tuition;
    state.education.stipend = program.stipend || 0;
    state.education.left = Math.max(kept, Math.round(program.months * 0.5));
    state.education.performance = clamp(state.education.performance - 4, 0, 100);
    state.flags.changedMajor = true;
    log(state, "Changed program to " + program.name + ".");
    return { ok: true, message: "Program changed. Some earlier progress carried over, and the remaining time was reset." };
  }

  function applyScholarship(state) {
    if (!state.education || !state.education.enrolled) return { ok: false, message: "You are not enrolled." };
    if (state.education.scholarship) return { ok: false, message: "A scholarship is already applied." };
    if (state.education.performance < 70) return { ok: false, message: "The scholarship asks for stronger current performance." };
    state.education.tuition = round(state.education.tuition * 0.75);
    state.education.scholarship = true;
    explain(state, "grant");
    log(state, "A scholarship reduced tuition.");
    return { ok: true, message: "Scholarship applied. Tuition is now " + money(state.education.tuition) + " a month. It is not a loan." };
  }

  function refinanceMortgage(state) {
    const mortgage = state.debts.find((d) => d.kind === "mortgage");
    if (!mortgage || !state.ownedHome) return { ok: false, message: "There is no mortgage to refinance." };
    const score = creditScore(state);
    if (score < 640) return { ok: false, message: "The lender declined the refinance because of credit." };
    const closing = round(Math.max(1500, mortgage.balance * 0.02));
    if (state.checking + state.savings < closing) return { ok: false, message: "Refinance needs " + money(closing) + " for closing costs." };
    const newRate = roundRate(state.economy.rates + (score >= 740 ? 0 : 0.008));
    if (newRate > mortgage.rate - 0.002) return { ok: false, message: "The new rate is not low enough to cover the closing costs." };
    let need = closing;
    const fromCheck = Math.min(state.checking, need);
    state.checking = round(state.checking - fromCheck);
    need -= fromCheck;
    state.savings = round(state.savings - need);
    const years = mortgage.years || 30;
    mortgage.rate = newRate;
    mortgage.payment = mortgagePayment(mortgage.balance, newRate, years);
    if (state.housing) state.housing.mortgage = mortgage.payment;
    state.credit.inquiries += 1;
    explain(state, "refi");
    log(state, "Refinanced the mortgage at " + Math.round(newRate * 1000) / 10 + "%.");
    return { ok: true, message: "Mortgage refinanced. New payment " + money(mortgage.payment) + ". Closing costs " + money(closing) + "." };
  }

  function roundRate(n) { return Math.round(n * 10000) / 10000; }

  function returnLease(state) {
    const lease = state.flags.lease;
    if (!lease) return { ok: false, message: "There is no lease to return." };
    const fee = lease.left > 0 ? round(lease.payment * Math.min(3, lease.left)) : 0;
    if (fee && state.checking + state.savings < fee) return { ok: false, message: "Returning the lease early costs " + money(fee) + "." };
    if (fee) {
      const fromCheck = Math.min(state.checking, fee);
      state.checking = round(state.checking - fromCheck);
      state.savings = round(state.savings - (fee - fromCheck));
    }
    state.vehicles = state.vehicles.filter((v) => !v.leased);
    state.flags.lease = null;
    log(state, "Returned the leased " + lease.name + (fee ? " and paid " + money(fee) : "") + ".");
    return { ok: true, message: fee ? "Lease returned. Early fee " + money(fee) + "." : "Lease returned." };
  }

  function retire(state) {
    if (state.flags.retired) return { ok: false, message: "You are already retired." };
    if (state.job) {
      log(state, "Retired from " + state.job.title + ".");
      state.job = null;
    }
    state.flags.retired = true;
    state.flags.retireAge = state.age;
    explain(state, "retire");
    return { ok: true, message: "You retired. Wages stop. A monthly withdrawal can come from retirement savings." };
  }

  function withdrawRetirement(state, amount) {
    amount = round(amount);
    if (state.retirement < amount || amount <= 0) return { ok: false, message: "Not enough retirement savings." };
    const penalty = state.age < 59 ? round(amount * 0.1) : 0;
    state.retirement = round(state.retirement - amount);
    state.checking = round(state.checking + amount - penalty);
    return { ok: true, message: "Withdrew " + money(amount - penalty) + (penalty ? " after an early penalty of " + money(penalty) : "") + "." };
  }

    root.LifeEngine = {
    finishLife, nextStep, lesson, openingDecision, chooseOpening, continueOpening, continueScenarioResult, budgetSnapshot, adjustBudget, withdrawProgram, changeMajor, applyScholarship,
    refinanceMortgage, returnLease, retire, withdrawRetirement, payCard, resolveScenario, repairQuote,
    MONTHS, money, moneyExact, round, createLife, advance, advanceMonth, resolveEvent,
    applyProgram, startInterview, answerInterview, negotiate, acceptOffer, quitJob,
    buyVehicle, sellVehicle, rentHome, buyHome, sellHome, extraMortgage, transfer,
    invest, sellInvest, contributeRetirement, startBusiness, businessAction, relationshipAction,
    qualified, creditScore, debtTotal, netWorth, livingCosts, expenseTotal, takeHome, homeEquity,
    mortgagePayment, happiness, season, stage, locOf, federalTax,
  };
})(typeof window !== "undefined" ? window : globalThis);
