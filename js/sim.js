(function (root) {
  const Data = root.MapleData;

  function money(n) {
    const v = Math.round((Number(n) || 0) * 100) / 100;
    const sign = v < 0 ? "-" : "";
    const abs = Math.abs(v);
    const digits = Math.abs(abs - Math.round(abs)) < 0.001 ? 0 : 2;
    return sign + "$" + abs.toLocaleString("en-US", { minimumFractionDigits: digits, maximumFractionDigits: 2 });
  }

  function roundCash(n) {
    return Math.round(n * 100) / 100;
  }

  function modeOf(state) {
    return Data.MODES[state.mode];
  }

  function housingOf(state) {
    return Data.HOUSING[state.mode].find((h) => h.id === state.housingId) || null;
  }

  function jobOf(state) {
    if (!state.jobId) return null;
    return Data.JOBS[state.mode].find((j) => j.id === state.jobId) || null;
  }

  function stageRank(stage) {
    return stage === "adult" ? 2 : stage === "teen" ? 1 : 0;
  }

  function maxShifts(state) {
    if (state.stage === "child") return 0;
    let shifts = state.stage === "teen" ? (state.hours === "full" ? 4 : 3) : (state.hours === "full" ? 5 : 3);
    if (state.hasChild) shifts = Math.max(1, shifts - 1);
    return shifts;
  }

  function carOf(state) {
    if (!state.carId) return null;
    return Data.CARS[state.mode].find((car) => car.id === state.carId) || null;
  }

  function foodOf(state, foodId) {
    return Data.FOODS[state.mode].find((food) => food.id === foodId) || null;
  }

  function travelOf(mode) {
    return Data.TRAVEL[mode] || Data.TRAVEL.walk;
  }

  function vacationOf(state, vacationId) {
    return (Data.VACATIONS[state.mode] || []).find((trip) => trip.id === vacationId) || null;
  }

  function travelEstimate(pixels, mode) {
    const ride = travelOf(mode);
    const tiles = Math.max(0, Number(pixels) || 0) / 32;
    return {
      mode: ride.id,
      tiles: roundCash(tiles),
      minutes: Math.max(0, Math.round(tiles * ride.minutesPerTile)),
      energy: Math.max(0, roundCash(tiles * ride.energyPerTile)),
    };
  }

  function applyTravel(state, pixels, mode) {
    const ride = travelOf(mode || state.transit || "walk");
    const dist = Math.max(0, Number(pixels) || 0);
    const tiles = dist / 32;
    const minutes = tiles * ride.minutesPerTile;
    const energy = tiles * ride.energyPerTile;
    const maxEnergy = state.maxEnergy || 100;
    if (state.energy == null) state.energy = maxEnergy;
    state.energy = Math.max(0, roundCash(state.energy - energy));
    state.tripPixels = (state.tripPixels || 0) + dist;
    state.tripMinutes = (state.tripMinutes || 0) + minutes;
    state.tripEnergy = (state.tripEnergy || 0) + energy;
    return { mode: ride.id, tiles: roundCash(tiles), minutes: Math.round(minutes), energy: roundCash(energy) };
  }

  function tripSummary(state) {
    const mode = state.transit || "walk";
    const ride = travelOf(mode);
    return {
      mode,
      name: ride.name,
      minutes: Math.round(state.tripMinutes || 0),
      energy: Math.round(state.tripEnergy || 0),
      tiles: roundCash((state.tripPixels || 0) / 32),
    };
  }

  function resetTrip(state) {
    state.tripPixels = 0;
    state.tripMinutes = 0;
    state.tripEnergy = 0;
  }

  function debtOf(state) {
    return roundCash(state.creditBalance + state.carLoan + state.unpaidBills + state.unpaidRent);
  }

  function portfolioValue(state, quotes) {
    let total = 0;
    let missing = false;
    Object.keys(state.holdings).forEach((symbol) => {
      const shares = state.holdings[symbol];
      if (!shares) return;
      const quote = quotes && quotes[symbol];
      if (!quote || !quote.ok) {
        missing = true;
        return;
      }
      total += shares * quote.price;
    });
    return { value: roundCash(total), missing };
  }

  function netWorth(state, quotes) {
    const port = portfolioValue(state, quotes);
    return roundCash(state.cash + state.savings + (port.missing ? 0 : port.value) - debtOf(state));
  }

  function log(state, text) {
    state.ledger.unshift({ text, cash: state.cash, savings: state.savings, debt: debtOf(state) });
    state.ledger = state.ledger.slice(0, 40);
  }

  function fail(message) {
    return { ok: false, message };
  }

  function ok(state, message) {
    return { ok: true, message, state };
  }

  function spendCash(state, amount, reason) {
    amount = roundCash(amount);
    if (amount < 0) return fail("That amount is not valid.");
    if (state.cash + 0.001 < amount) return fail("Not enough cash. You have " + money(state.cash) + ".");
    state.cash = roundCash(state.cash - amount);
    log(state, reason + " Cash is now " + money(state.cash) + ".");
    return null;
  }

  function monthlyCosts(state) {
    const mode = modeOf(state);
    const home = housingOf(state);
    const lines = [];
    if (state.stage === "adult" && home) {
      if (home.kind === "family") lines.push({ label: "Household share", amount: mode.familyShare });
      else if (home.kind === "rent") lines.push({ label: "Rent", amount: home.monthly });
      else lines.push({ label: "Home upkeep", amount: home.monthly });
    }
    if (state.stage === "adult" && mode.utilities) lines.push({ label: "Utilities", amount: mode.utilities });
    const phone = mode.phone[state.stage] || 0;
    if (phone) lines.push({ label: "Phone", amount: phone });
    lines.push({ label: "Food you buy, about 4 weeks", amount: mode.foodWeek[state.stage] * 4 });
    if (state.transit === "bus") lines.push({ label: "Bus pass", amount: mode.busPass });
    const car = carOf(state);
    if (state.transit === "car" && car) {
      if (state.carPaymentLeft > 0) lines.push({ label: car.name + " payment", amount: car.payment });
      lines.push({ label: "Gas", amount: car.gas });
      if (state.carInsured) lines.push({ label: "Car insurance", amount: car.insurance });
    }
    if (state.hasChild) lines.push({ label: "Child care", amount: mode.childCost });
    if (state.healthInsured) lines.push({ label: "Health insurance", amount: mode.healthInsurance });
    if (state.creditOpen && state.creditBalance > 0) lines.push({ label: "Card minimum (estimate)", amount: minimumPayment(state) });
    return { lines, total: lines.reduce((sum, line) => sum + line.amount, 0) };
  }

  function minimumPayment(state) {
    if (!state.creditOpen || state.creditBalance <= 0) return 0;
    const floor = state.mode === "easy" ? 10 : 25;
    return Math.min(state.creditBalance, Math.max(floor, Math.ceil(state.creditBalance * 0.1)));
  }

  function createGame(modeId) {
    const mode = Data.MODES[modeId] || Data.MODES.easy;
    const state = {
      mode: mode.id,
      stage: "child",
      age: 10,
      month: 1,
      week: 1,
      day: 0,
      cash: mode.id === "easy" ? 18 : 10,
      savings: mode.id === "easy" ? 6 : 2,
      creditOpen: false,
      creditLimit: mode.creditLimit,
      creditBalance: 0,
      creditPaidThisMonth: 0,
      apr: mode.apr,
      housingId: "family",
      jobId: null,
      hours: "part",
      shiftsThisWeek: 0,
      workedToday: false,
      studiedToday: false,
      attendedToday: false,
      choresToday: false,
      schoolDays: 0,
      choreDays: 0,
      teenActions: 0,
      transit: "walk",
      ownsBike: false,
      energy: 100,
      maxEnergy: 100,
      tripPixels: 0,
      tripMinutes: 0,
      tripEnergy: 0,
      vacationsTaken: 0,
      guideMarks: { saved: false, housing: false, travel: false, kids: false, invest: false, vacation: false, billsWait: 0 },
      choresSkippedToday: false,
      workSkippedToday: false,
      carId: null,
      carLoan: 0,
      carPaymentLeft: 0,
      missedCarPays: 0,
      carInsured: false,
      healthInsured: false,
      hasChild: false,
      foodDays: 0,
      hungry: true,
      skills: [],
      courseId: null,
      courseSessions: 0,
      unpaidBills: 0,
      unpaidRent: 0,
      billsPaidMonth: 0,
      holdings: {},
      invested: 0,
      lookedAtInvesting: false,
      notices: [],
      ledger: [],
      lastPay: null,
      monthsFinished: 0,
      checkInDone: false,
      keepPlaying: false,
    };
    log(state, "You are 10 and live at the Family House.");
    return state;
  }

  function attendSchool(state) {
    if (state.stage === "adult") return fail("Adult classes are the courses at Maple High, not daily attendance.");
    if (state.day === 5 || state.day === 6) return fail("School is closed on the weekend.");
    if (state.attendedToday) return fail("You already went to school today.");
    if (state.hungry) return fail("Eat before school. Buy food at the market.");
    state.attendedToday = true;
    state.schoolDays += 1;
    if (state.stage === "teen") state.teenActions += 1;
    log(state, "Attended school. School days: " + state.schoolDays + ".");
    return ok(state, state.stage === "child" ? "School day done. Childhood school days: " + state.schoolDays + "." : "High school day done.");
  }

  function doChores(state) {
    if (state.stage !== "child") return fail("Chores and allowance are for childhood.");
    if (state.choresToday) return fail("You already did today's chores.");
    state.choresToday = true;
    state.choreDays += 1;
    const pay = modeOf(state).allowance;
    state.cash = roundCash(state.cash + pay);
    log(state, "Did chores and got " + money(pay) + " allowance.");
    return ok(state, "Allowance: " + money(pay) + ". Chore days: " + state.choreDays + ".");
  }

  function growUp(state) {
    if (state.stage === "child") {
      if (state.schoolDays < 5) return fail("Go to Maple Elementary on 5 school days before you grow up. You have " + state.schoolDays + ".");
      if (state.choreDays < 2) return fail("Do chores on 2 days so childhood choices count. You have " + state.choreDays + ".");
      state.stage = "teen";
      state.age = 14;
      state.jobId = null;
      if (state.guideMarks) state.guideMarks.vacation = false;
      log(state, "Turned 14. Teen years: high school, a first job, and investing.");
      return ok(state, "You are 14. High school, the job board, and the brokerage are open.");
    }
    if (state.stage === "teen") {
      if (state.schoolDays < 8) return fail("Keep going to school. Teen years need 8 school days total. You have " + state.schoolDays + ".");
      if (!state.jobId && state.teenActions < 3) return fail("As a teen, take a job or keep showing up. Then you can turn 18.");
      state.stage = "adult";
      state.age = 18;
      if (state.guideMarks) state.guideMarks.vacation = false;
      log(state, "Turned 18. Adult choices: jobs, housing, building, credit, and investing.");
      return ok(state, "You are 18. Housing, cars, food choices, a child, jobs, and a credit card are open.");
    }
    return fail("You are already grown.");
  }

  function setHours(state, hours) {
    if (state.stage === "child") return fail("Children do not set job hours yet.");
    if (hours !== "part" && hours !== "full") return fail("Pick part-time or full-time.");
    state.hours = hours;
    return ok(state, hours === "full" ? "Full-time: more shifts each week." : "Part-time: fewer shifts, more free days.");
  }

  function takeJob(state, jobId) {
    const job = Data.JOBS[state.mode].find((j) => j.id === jobId);
    if (!job) return fail("That job is not listed.");
    if (state.stage === "child") return fail("Jobs open when you become a teen.");
    if (stageRank(state.stage) < stageRank(job.stage)) return fail("That job is for an older stage.");
    if (job.need && !state.skills.includes(job.need)) return fail("You need more training for this job.");
    state.jobId = job.id;
    if (state.stage === "teen") state.teenActions += 1;
    log(state, "Hired as " + job.name + " at " + money(job.wage) + " an hour.");
    return ok(state, "You got the " + job.name + " job.");
  }

  function workShift(state) {
    const job = jobOf(state);
    if (!job) return fail("Get a job at the Job Board first.");
    if (state.stage === "child") return fail("Children earn allowance from chores, not job shifts.");
    if (state.hungry) return fail("You are too hungry to work. Buy food first.");
    if (state.workedToday) return fail("You already worked today.");
    if (state.day === 6) return fail("Workplaces rest on Sunday.");
    if (state.shiftsThisWeek >= maxShifts(state)) return fail("You already worked this week's shifts.");
    const gross = job.wage * job.shiftHours;
    const tax = state.stage === "adult" ? Math.round(gross * modeOf(state).taxRate) : 0;
    const net = roundCash(gross - tax);
    state.cash = roundCash(state.cash + net);
    state.shiftsThisWeek += 1;
    state.workedToday = true;
    if (state.stage === "teen") state.teenActions += 1;
    state.lastPay = { job: job.name, hours: job.shiftHours, wage: job.wage, gross, tax, net };
    log(state, "Paycheck: " + job.shiftHours + " hours at " + money(job.wage) + ", tax " + money(tax) + ", take-home " + money(net) + ".");
    return ok(state, "Paycheck deposited: " + money(net) + ".");
  }

  function buyMeal(state, foodId, method) {
    const food = foodOf(state, foodId);
    if (!food) return fail("That food is not on the menu.");
    const cost = food.price[state.stage];
    const err = pay(state, cost, method, "Bought " + food.name + " for " + money(cost) + ".");
    if (err) return err;
    if (food.days > 0) {
      state.foodDays += food.days;
      state.hungry = false;
      return ok(state, food.name + " covers " + food.days + " days. Food left: " + state.foodDays + " days.");
    }
    return ok(state, "Snack bought. It does not replace meals.");
  }

  function welcomeChild(state) {
    if (state.stage !== "adult") return fail("Having a child is an adult choice.");
    if (state.hasChild) return fail("A child is already part of this household.");
    state.hasChild = true;
    log(state, "A child joined the household. Care costs " + money(modeOf(state).childCost) + " a month, and one work shift a week is set aside.");
    return ok(state, "Your household grew. Child care is now a monthly cost, and you can work one fewer shift each week.");
  }

  function pay(state, amount, method, reason) {
    if (method === "card") return chargeCard(state, amount, reason + " Charged to the card.");
    return spendCash(state, amount, reason);
  }

  function chargeCard(state, amount, reason) {
    if (state.stage !== "adult") return fail("A credit card opens when you are an adult.");
    if (!state.creditOpen) return fail("Open a credit card at the bank first.");
    if (state.creditBalance + amount > state.creditLimit) return fail("That charge would pass the card limit of " + money(state.creditLimit) + ".");
    state.creditBalance = roundCash(state.creditBalance + amount);
    log(state, reason + " Card balance is now " + money(state.creditBalance) + ".");
    return null;
  }

  function openCredit(state) {
    if (state.stage !== "adult") return fail("Credit cards are an adult choice.");
    if (state.creditOpen) return fail("Your card is already open.");
    state.creditOpen = true;
    log(state, "Opened a credit card with a " + money(state.creditLimit) + " limit.");
    return ok(state, "Card opened. Limit " + money(state.creditLimit) + ".");
  }

  function payCard(state, amount) {
    amount = roundCash(Number(amount));
    if (!state.creditOpen) return fail("You do not have a card yet.");
    if (state.creditBalance <= 0) return fail("The card balance is already zero.");
    if (!amount || amount < 0.01) return fail("Enter a payment.");
    if (amount > state.creditBalance) amount = state.creditBalance;
    const err = spendCash(state, amount, "Paid " + money(amount) + " toward the credit card.");
    if (err) return err;
    state.creditBalance = roundCash(state.creditBalance - amount);
    state.creditPaidThisMonth = roundCash(state.creditPaidThisMonth + amount);
    return ok(state, "Card payment done. You still owe " + money(state.creditBalance) + ".");
  }

  function moveSavings(state, amount, direction) {
    amount = roundCash(Number(amount));
    if (!amount || amount < 0.01) return fail("Enter an amount.");
    if (direction === "in") {
      const err = spendCash(state, amount, "Moved " + money(amount) + " into savings.");
      if (err) return err;
      state.savings = roundCash(state.savings + amount);
    } else {
      if (state.savings < amount) return fail("Savings only holds " + money(state.savings) + ".");
      state.savings = roundCash(state.savings - amount);
      state.cash = roundCash(state.cash + amount);
      log(state, "Moved " + money(amount) + " from savings to cash.");
    }
    return ok(state, direction === "in" ? "Saved " + money(amount) + "." : "Moved " + money(amount) + " back to cash.");
  }

  function chooseHousing(state, housingId) {
    if (state.stage !== "adult") return fail("Moving, buying, and building open when you are 18.");
    const home = Data.HOUSING[state.mode].find((h) => h.id === housingId);
    if (!home) return fail("That home is not available.");
    if (home.kind === "built") return fail("Build that house at the Builder Yard.");
    if (state.housingId === home.id) return fail("You already live there.");
    const cost = home.kind === "buy" ? home.price : home.kind === "rent" ? home.monthly : 0;
    if (cost) {
      const err = spendCash(state, cost, (home.kind === "buy" ? "Bought " : "Moved into ") + home.name + " for " + money(cost) + ".");
      if (err) return err;
    }
    state.housingId = home.id;
    state.unpaidRent = 0;
    log(state, "Now living at " + home.name + ".");
    return ok(state, "You now live at " + home.name + ".");
  }

  function buildHouse(state) {
    if (state.stage !== "adult") return fail("Building a house is an adult choice.");
    const home = Data.HOUSING[state.mode].find((h) => h.id === "built");
    if (state.notices.includes("built-house")) return fail("You already built your house.");
    const err = spendCash(state, home.price, "Paid " + money(home.price) + " to build a house.");
    if (err) return err;
    state.notices.push("built-house");
    state.housingId = "built";
    log(state, "Built a house on the empty lot.");
    return ok(state, "Your house is built. The lot in town now shows it.");
  }

  function setTransit(state, transit) {
    const mode = modeOf(state);
    if (transit === "walk") {
      state.transit = "walk";
      return ok(state, "You will walk. The town is large, so walking takes more time and energy.");
    }
    if (transit === "bike") {
      if (state.mode !== "easy") return fail("The used bike is the Easy Street ride.");
      if (!state.ownsBike) {
        const err = spendCash(state, mode.bikePrice, "Bought a used bike for " + money(mode.bikePrice) + ".");
        if (err) return err;
        state.ownsBike = true;
      }
      state.transit = "bike";
      return ok(state, "You ride a bike. Faster than walking, with less energy and no monthly fare.");
    }
    if (transit === "bus") {
      if (state.stage === "child") return fail("A bus pass is a teen and adult cost.");
      state.transit = "bus";
      return ok(state, "Bus pass chosen. Riding is faster than walking and uses little energy. The pass shows up in monthly costs.");
    }
    if (transit === "car") {
      if (!state.notices.includes("owns-car")) return fail("Buy the car first.");
      state.transit = "car";
      return ok(state, "You will drive. The car is the fastest way across town and uses almost no energy.");
    }
    return fail("Pick a way to get around.");
  }

  function buyCar(state, carId, how) {
    if (state.stage !== "adult") return fail("A car is an adult purchase.");
    const car = Data.CARS[state.mode].find((item) => item.id === carId);
    if (!car) return fail("That car is not on the lot.");
    if (state.notices.includes("owns-car")) return fail("You already own a car.");
    if (how === "cash") {
      const err = spendCash(state, car.price, "Bought a " + car.name + " for " + money(car.price) + ".");
      if (err) return err;
    } else if (how === "loan") {
      const err = spendCash(state, car.down, "Paid " + money(car.down) + " down on a " + car.name + ".");
      if (err) return err;
      state.carLoan = car.price - car.down;
      state.carPaymentLeft = car.months;
    } else return fail("Pay cash or use the loan.");
    state.carId = car.id;
    state.notices.push("owns-car");
    state.transit = "car";
    return ok(state, car.name + " is yours. Gas is " + money(car.gas) + " a month, and insurance is " + money(car.insurance) + " if you buy it.");
  }

  function setInsurance(state, kind, on) {
    if (state.stage === "child") return fail("Insurance choices open later.");
    if (kind === "health") {
      state.healthInsured = !!on;
      return ok(state, on ? "Health insurance is on." : "Health insurance is off.");
    }
    if (kind === "car") {
      if (!state.notices.includes("owns-car")) return fail("You need a car first.");
      state.carInsured = !!on;
      return ok(state, on ? "Car insurance is on." : "Car insurance is off.");
    }
    return fail("Unknown insurance.");
  }

  function startCourse(state, courseId) {
    const course = modeOf(state).courses[courseId];
    if (!course) return fail("That course is not offered.");
    if (stageRank(state.stage) < stageRank(course.stage)) return fail("That course opens at a later age.");
    if (state.skills.includes(course.unlocks)) return fail("You already finished that training.");
    if (state.courseId) return fail("Finish the course you already started.");
    const err = spendCash(state, course.cost, "Paid " + money(course.cost) + " for " + course.name + ".");
    if (err) return err;
    state.courseId = course.id;
    state.courseSessions = 0;
    return ok(state, "Enrolled in " + course.name + ".");
  }

  function study(state) {
    if (!state.courseId) return fail("Enroll in a course first.");
    if (state.studiedToday) return fail("You already studied today.");
    const course = modeOf(state).courses[state.courseId];
    state.courseSessions += 1;
    state.studiedToday = true;
    if (state.courseSessions >= course.sessions) {
      state.skills.push(course.unlocks);
      state.courseId = null;
      state.courseSessions = 0;
      log(state, "Finished " + course.name + ".");
      return ok(state, "Course finished. A better job can hire you.");
    }
    return ok(state, "Study session done.");
  }

  function tradeStock(state, symbol, dollars, side, quote) {
    if (state.stage === "child") return fail("Investing opens when you are a teen.");
    if (!quote || !quote.ok || !(quote.price > 0)) return fail("No real quote is available for " + symbol + ". The trade was not made.");
    dollars = roundCash(Number(dollars));
    if (!dollars || dollars < 1) return fail("Enter at least $1.");
    if (side === "buy") {
      const err = spendCash(state, dollars, "Bought " + money(dollars) + " of " + symbol + " at " + money(quote.price) + " a share.");
      if (err) return err;
      const shares = dollars / quote.price;
      state.holdings[symbol] = (state.holdings[symbol] || 0) + shares;
      state.invested = roundCash(state.invested + dollars);
      return ok(state, "Bought " + shares.toFixed(4) + " shares of " + symbol + " at the quoted price " + money(quote.price) + ".");
    }
    if (side === "sell") {
      const shares = state.holdings[symbol] || 0;
      if (shares <= 0) return fail("You do not own " + symbol + ".");
      const value = roundCash(shares * quote.price);
      const sellValue = Math.min(dollars, value);
      const sellShares = sellValue / quote.price;
      state.holdings[symbol] = Math.max(0, shares - sellShares);
      if (state.holdings[symbol] < 0.0000001) delete state.holdings[symbol];
      state.cash = roundCash(state.cash + sellValue);
      log(state, "Sold " + money(sellValue) + " of " + symbol + " at " + money(quote.price) + " a share.");
      return ok(state, "Sold " + money(sellValue) + " of " + symbol + " at the quoted price.");
    }
    return fail("Choose buy or sell.");
  }

  function billTotalDue(state) {
    if (state.stage !== "adult") return state.unpaidBills + state.unpaidRent;
    if (state.billsPaidMonth === state.month) return state.unpaidBills + state.unpaidRent;
    const mode = modeOf(state);
    const home = housingOf(state);
    let total = state.unpaidBills + state.unpaidRent;
    if (home) {
      if (home.kind === "family") total += mode.familyShare;
      else total += home.monthly;
    }
    total += mode.utilities + (mode.phone.adult || 0);
    if (state.transit === "bus") total += mode.busPass;
    const car = carOf(state);
    if (state.transit === "car" && car) {
      total += car.gas;
      if (state.carPaymentLeft > 0) total += car.payment;
      if (state.carInsured) total += car.insurance;
    }
    if (state.hasChild) total += mode.childCost;
    if (state.healthInsured) total += mode.healthInsurance;
    return roundCash(total);
  }

  function payBills(state) {
    const due = billTotalDue(state);
    if (due <= 0) return fail("Nothing is due right now.");
    if (state.cash < due) return fail("Bills due are " + money(due) + ". You have " + money(state.cash) + ".");
    state.cash = roundCash(state.cash - due);
    if (state.transit === "car" && state.carPaymentLeft > 0) {
      const pays = 1 + (state.missedCarPays || 0);
      for (let i = 0; i < pays && state.carPaymentLeft > 0; i++) {
        const car = carOf(state);
        const payAmt = Math.min(car ? car.payment : 0, state.carLoan);
        state.carLoan = Math.max(0, state.carLoan - payAmt);
        state.carPaymentLeft -= 1;
      }
      state.missedCarPays = 0;
    }
    state.unpaidBills = 0;
    state.unpaidRent = 0;
    state.billsPaidMonth = state.month;
    log(state, "Paid " + money(due) + " in bills.");
    return ok(state, "Bills paid: " + money(due) + ".");
  }

  function closeMonth(state) {
    const notes = [];
    if (state.stage === "adult" && state.billsPaidMonth !== state.month) {
      const due = billTotalDue(state);
      state.unpaidRent = due;
      state.unpaidBills = modeOf(state).lateFee;
      notes.push("Adult bills were unpaid. They are now debt, plus a late fee.");
      log(state, notes[notes.length - 1]);
    }
    if (state.stage !== "adult") {
      const phone = modeOf(state).phone[state.stage] || 0;
      if (phone && state.billsPaidMonth !== state.month) {
        if (state.cash >= phone) {
          state.cash = roundCash(state.cash - phone);
          notes.push("Phone bill paid: " + money(phone) + ".");
        } else {
          state.unpaidBills += phone;
          notes.push("Phone bill went unpaid and became debt.");
        }
      }
    }
    const min = minimumPayment(state);
    if (state.creditOpen && state.creditBalance > 0 && state.creditPaidThisMonth < min) {
      state.creditBalance = roundCash(state.creditBalance + modeOf(state).lateFee);
      notes.push("Card minimum missed. Late fee added.");
    }
    if (state.creditOpen && state.creditBalance > 0) {
      const interest = Math.max(0.01, roundCash(state.creditBalance * (state.apr / 12)));
      state.creditBalance = roundCash(state.creditBalance + interest);
      notes.push("Card interest added " + money(interest) + ".");
    }
    if (state.savings > 0) {
      const gain = roundCash(state.savings * 0.005);
      if (gain >= 0.01) {
        state.savings = roundCash(state.savings + gain);
        notes.push("Savings earned " + money(gain) + ".");
      }
    }
    state.creditPaidThisMonth = 0;
    state.monthsFinished = state.month;
    state.month += 1;
    state.billsPaidMonth = 0;
    return notes;
  }

  function passCalendarDay(state) {
    const notes = [];
    state.workedToday = false;
    state.studiedToday = false;
    state.attendedToday = false;
    state.choresToday = false;
    state.choresSkippedToday = false;
    state.workSkippedToday = false;
    state.day += 1;
    if (state.day > 6) {
      state.day = 0;
      state.week += 1;
      state.shiftsThisWeek = 0;
      if ((state.week - 1) % 4 === 0 && state.week > 1) {
        notes.push.apply(notes, closeMonth(state));
        notes.push("A new month started.");
      }
    }
    if (state.foodDays > 0) {
      state.foodDays -= 1;
      state.hungry = state.foodDays <= 0;
      if (state.hungry) notes.push("Food ran out. Buy a meal before school or work.");
    } else {
      state.hungry = true;
      notes.push("Still no food at home.");
    }
    return notes;
  }

  function sleep(state) {
    const notes = passCalendarDay(state);
    state.energy = state.maxEnergy || 100;
    resetTrip(state);
    if (!notes.length) notes.push("You slept. It is " + Data.DAYS[state.day] + ".");
    else notes.unshift("You slept. Energy is full again.");
    return ok(state, notes.join(" "));
  }

  function rest(state) {
    const maxEnergy = state.maxEnergy || 100;
    if ((state.energy || 0) >= maxEnergy) return fail("You are already rested.");
    state.energy = Math.min(maxEnergy, roundCash((state.energy || 0) + 40));
    log(state, "Rested at home. Energy is now " + Math.round(state.energy) + ".");
    return ok(state, "You rested. Energy is now " + Math.round(state.energy) + ".");
  }

  function takeVacation(state, vacationId, travel) {
    const trip = vacationOf(state, vacationId);
    if (!trip) return fail("That vacation is not offered.");
    const option = trip.options[travel];
    if (!option) return fail("That vacation does not use " + travel + ".");
    if (travel === "car" && !state.notices.includes("owns-car")) return fail("That trip needs a car.");
    if (travel === "bike" && !state.ownsBike) return fail("That trip needs a bike.");
    if (travel === "walk" && trip.id !== "day") return fail("Walking is only for the day trip.");
    const cashBefore = state.cash;
    const err = spendCash(state, option.price, "Paid " + money(option.price) + " for " + trip.name + " by " + travel + ".");
    if (err) return err;
    const notes = [];
    for (let i = 0; i < trip.days; i++) notes.push.apply(notes, passCalendarDay(state));
    const maxEnergy = state.maxEnergy || 100;
    state.energy = Math.max(18, roundCash(maxEnergy - option.energy));
    state.vacationsTaken = (state.vacationsTaken || 0) + 1;
    resetTrip(state);
    log(state, trip.name + " by " + travel + " took " + trip.days + " day" + (trip.days === 1 ? "" : "s") + ". Cash went from " + money(cashBefore) + " to " + money(state.cash) + ".");
    const when = Data.DAYS[state.day] + ", week " + state.week + ", month " + state.month;
    const extra = notes.length ? " " + notes[notes.length - 1] : "";
    return ok(state, trip.name + " by " + travel + " cost " + money(option.price) + " and took " + trip.days + " day" + (trip.days === 1 ? "" : "s") + ". It is now " + when + ". Cash is " + money(state.cash) + "." + extra);
  }

  function skipVacation(state) {
    log(state, "Skipped a vacation. Cash and the calendar stayed the same.");
    return ok(state, "You stayed home. Cash is still " + money(state.cash) + ", and it is still " + Data.DAYS[state.day] + ".");
  }

  function checkInReport(state, quotes) {
    const mode = modeOf(state);
    const home = housingOf(state);
    const port = portfolioValue(state, quotes);
    const goals = [
      { label: "Grew up from childhood", pass: state.stage !== "child" },
      { label: "Went to school", pass: state.schoolDays >= 5 },
      { label: "Has a teen or adult job, or finished training", pass: !!state.jobId || state.skills.length > 0 },
      { label: "Savings of at least " + money(mode.savingsGoal), pass: state.savings >= mode.savingsGoal },
      { label: "Looked at investing", pass: !!state.lookedAtInvesting || state.invested > 0 || Object.keys(state.holdings).length > 0 },
      { label: "Food at home", pass: state.foodDays > 0 && !state.hungry },
    ];
    const passed = goals.filter((g) => g.pass).length;
    return {
      title: passed >= 5 ? "Steady life" : passed <= 3 ? "Rough stretch" : "Getting by",
      passed,
      goals,
      cash: state.cash,
      savings: state.savings,
      debt: debtOf(state),
      portfolio: port,
      housing: home ? home.name : "None",
      job: jobOf(state) ? jobOf(state).name : "No job",
      age: state.age,
      stage: state.stage,
    };
  }

  root.MapleSim = {
    money,
    createGame,
    modeOf,
    housingOf,
    jobOf,
    carOf,
    foodOf,
    travelOf,
    vacationOf,
    travelEstimate,
    applyTravel,
    tripSummary,
    resetTrip,
    maxShifts,
    debtOf,
    portfolioValue,
    netWorth,
    monthlyCosts,
    minimumPayment,
    billTotalDue,
    attendSchool,
    doChores,
    growUp,
    takeJob,
    setHours,
    workShift,
    buyMeal,
    welcomeChild,
    openCredit,
    payCard,
    moveSavings,
    chooseHousing,
    buildHouse,
    setTransit,
    buyCar,
    setInsurance,
    startCourse,
    study,
    tradeStock,
    payBills,
    sleep,
    rest,
    takeVacation,
    skipVacation,
    checkInReport,
  };
})(typeof window !== "undefined" ? window : globalThis);
