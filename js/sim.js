(function (root) {
  const Data = root.SeattleData;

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

  function carOf(state) {
    if (!state.carId) return null;
    return Data.CARS[state.mode].find((car) => car.id === state.carId) || null;
  }

  function foodOf(state, foodId) {
    return Data.FOODS[state.mode].find((food) => food.id === foodId) || null;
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
    if (car) {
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
      cash: mode.id === "easy" ? 22 : 12,
      savings: mode.id === "easy" ? 8 : 3,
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
      attendedToday: false,
      choresToday: false,
      schoolDays: 0,
      choreDays: 0,
      transit: "walk",
      carId: null,
      carLoan: 0,
      carPaymentLeft: 0,
      carInsured: false,
      healthInsured: false,
      hasChild: false,
      foodDays: 0,
      hungry: true,
      unpaidBills: 0,
      unpaidRent: 0,
      holdings: {},
      invested: 0,
      lookedAtInvesting: false,
      plans: {
        stock: null,
        stockAmount: 10,
        car: null,
        housing: null,
        job: null,
        food: null,
        school: null,
        kids: null,
      },
      plannedBuys: { stock: false, car: false, housing: false },
      notices: [],
      ledger: [],
      lastPay: null,
      monthsFinished: 0,
    };
    log(state, "You are 10 and live on Capitol Hill in Seattle.");
    return state;
  }

  function requiredPlansReady(state) {
    return !!(state.plans.stock && state.plans.car && state.plans.housing);
  }

  function setPlan(state, key, value) {
    if (Data.PLAN_KEYS.indexOf(key) < 0) return fail("That is not a plan you can make.");
    if (key === "stockAmount") {
      const amount = roundCash(Number(value));
      if (!(amount >= 5)) return fail("Plan at least $5 for a first stock buy.");
      state.plans.stockAmount = amount;
      log(state, "Planned a first stock buy of " + money(amount) + ".");
      return ok(state, "You planned to spend " + money(amount) + " on a first stock.");
    }
    if (key === "stock") {
      if (!Data.STOCKS.some((s) => s.symbol === value)) return fail("That company is not on the list.");
      state.plans.stock = value;
      log(state, "Planned to buy " + value + " later.");
      return ok(state, "You planned to buy " + value + " when you are older. You can still change this.");
    }
    if (key === "car") {
      if (!Data.CARS[state.mode].some((c) => c.id === value)) return fail("That car is not on the lot.");
      state.plans.car = value;
      const car = Data.CARS[state.mode].find((c) => c.id === value);
      log(state, "Planned the " + car.name + ".");
      return ok(state, "You planned the " + car.name + ". You can still change this.");
    }
    if (key === "housing") {
      if (value === "family") return fail("Staying with family is the starting home, not a later housing plan.");
      if (!Data.HOUSING[state.mode].some((h) => h.id === value)) return fail("That home is not listed.");
      state.plans.housing = value;
      const home = Data.HOUSING[state.mode].find((h) => h.id === value);
      log(state, "Planned " + home.name + ".");
      return ok(state, "You planned " + home.name + ". You can still change this.");
    }
    if (key === "job") {
      if (!Data.JOBS[state.mode].some((j) => j.id === value)) return fail("That job is not listed.");
      state.plans.job = value;
      return ok(state, "You planned a later job. You can still change this.");
    }
    if (key === "food") {
      if (!Data.FOODS[state.mode].some((f) => f.id === value)) return fail("That food choice is not listed.");
      state.plans.food = value;
      return ok(state, "You planned how you want to eat later. You can still change this.");
    }
    if (key === "school") {
      if (!Data.SCHOOLS.some((s) => s.id === value)) return fail("That school plan is not listed.");
      state.plans.school = value;
      return ok(state, "You planned a school path. You can still change this.");
    }
    if (key === "kids") {
      if (!Data.KIDS_PLANS.some((s) => s.id === value)) return fail("That family plan is not listed.");
      state.plans.kids = value;
      return ok(state, "You recorded a family plan. You can still change this.");
    }
    return fail("That plan could not be saved.");
  }

  function attendSchool(state) {
    if (state.stage === "adult") return fail("Adults use work and classes, not daily school attendance.");
    if (state.day === 5 || state.day === 6) return fail("School is closed on the weekend.");
    if (state.attendedToday) return fail("You already went to school today.");
    if (state.hungry) return fail("Eat before school. Buy food at Pike Place Market.");
    state.attendedToday = true;
    state.schoolDays += 1;
    log(state, "Attended school. School days: " + state.schoolDays + ".");
    return ok(state, state.stage === "child" ? "School day done." : "High school day done.");
  }

  function doChores(state) {
    if (state.stage !== "child") return fail("Chores and allowance are for childhood.");
    if (state.choresToday) return fail("You already did chores today.");
    const pay = modeOf(state).allowance;
    state.choresToday = true;
    state.choreDays += 1;
    state.cash = roundCash(state.cash + pay);
    log(state, "Did chores. Allowance " + money(pay) + ".");
    return ok(state, "Chores done. You earned " + money(pay) + ".");
  }

  function buyMeal(state, foodId) {
    const food = foodOf(state, foodId);
    if (!food) return fail("That food is not sold here.");
    const price = food.price[state.stage];
    const spent = spendCash(state, price, "Bought " + food.name + ".");
    if (spent) return spent;
    if (food.days > 0) {
      state.foodDays += food.days;
      state.hungry = false;
    }
    return ok(state, food.days > 0
      ? food.name + " covers " + food.days + " days. Food days now: " + state.foodDays + "."
      : "Snack bought. It does not replace a meal.");
  }

  function deposit(state, amount) {
    amount = roundCash(Number(amount));
    if (!(amount > 0)) return fail("Enter an amount to save.");
    const spent = spendCash(state, amount, "Moved cash to savings.");
    if (spent) return spent;
    state.savings = roundCash(state.savings + amount);
    return ok(state, "Saved " + money(amount) + ". Savings: " + money(state.savings) + ".");
  }

  function withdraw(state, amount) {
    amount = roundCash(Number(amount));
    if (!(amount > 0)) return fail("Enter an amount to withdraw.");
    if (state.savings + 0.001 < amount) return fail("Not enough savings.");
    state.savings = roundCash(state.savings - amount);
    state.cash = roundCash(state.cash + amount);
    log(state, "Withdrew " + money(amount) + " from savings.");
    return ok(state, "Withdrew " + money(amount) + ".");
  }

  function openCredit(state) {
    if (state.age < 18) return fail("A credit card waits until you are 18.");
    if (state.creditOpen) return fail("You already have a card.");
    state.creditOpen = true;
    log(state, "Opened a credit card with limit " + money(state.creditLimit) + ".");
    return ok(state, "Card opened. Limit " + money(state.creditLimit) + ". Interest is " + Math.round(state.apr * 100) + "% a year.");
  }

  function payCredit(state, amount) {
    if (!state.creditOpen) return fail("You do not have a card yet.");
    amount = roundCash(Number(amount));
    if (!(amount > 0)) return fail("Enter a payment.");
    if (amount > state.creditBalance) amount = state.creditBalance;
    const spent = spendCash(state, amount, "Paid the credit card.");
    if (spent) return spent;
    state.creditBalance = roundCash(state.creditBalance - amount);
    state.creditPaidThisMonth = roundCash(state.creditPaidThisMonth + amount);
    return ok(state, "Paid " + money(amount) + ". Card balance " + money(state.creditBalance) + ".");
  }

  function takeJob(state, jobId) {
    const job = Data.JOBS[state.mode].find((j) => j.id === jobId);
    if (!job) return fail("That job is not listed.");
    if (state.stage === "child") return fail("Paid jobs start when you are a teen.");
    if (job.stage === "adult" && state.stage !== "adult") return fail("That job is for adults.");
    state.jobId = job.id;
    log(state, "Took the job: " + job.name + ".");
    return ok(state, "You now work as a " + job.name + ".");
  }

  function workShift(state) {
    const job = jobOf(state);
    if (!job) return fail("Get a job first.");
    if (state.workedToday) return fail("You already worked today.");
    if (state.hungry) return fail("Eat before work.");
    if (state.shiftsThisWeek >= (state.stage === "teen" ? 4 : 5)) return fail("You already worked this week's shifts.");
    let pay = job.wage * job.shiftHours;
    if (modeOf(state).taxRate) pay = roundCash(pay * (1 - modeOf(state).taxRate));
    state.workedToday = true;
    state.shiftsThisWeek += 1;
    state.cash = roundCash(state.cash + pay);
    state.lastPay = pay;
    log(state, "Worked a shift. Pay " + money(pay) + ".");
    return ok(state, "Shift done. You earned " + money(pay) + ".");
  }

  function lookAtInvesting(state) {
    state.lookedAtInvesting = true;
    return ok(state, "You looked at real quotes. Prices are never invented.");
  }

  function tradeStock(state, symbol, dollars, side, quote) {
    if (state.age < 18) return fail("Buying stocks waits until you are 18. As a kid you can plan which stock to buy.");
    if (!quote || !quote.ok || !(quote.price > 0)) {
      return fail("No real quote is available for " + symbol + ". Trading is paused and no price is invented.");
    }
    dollars = roundCash(Number(dollars));
    if (!(dollars > 0)) return fail("Enter a dollar amount.");
    if (side === "buy") {
      const spent = spendCash(state, dollars, "Bought " + symbol + ".");
      if (spent) return spent;
      const shares = dollars / quote.price;
      state.holdings[symbol] = (state.holdings[symbol] || 0) + shares;
      state.invested = roundCash(state.invested + dollars);
      if (state.plans.stock === symbol) state.plannedBuys.stock = true;
      return ok(state, "Bought " + shares.toFixed(4) + " shares of " + symbol + " at " + money(quote.price) + " (" + quote.timing + ").");
    }
    if (side === "sell") {
      const shares = state.holdings[symbol] || 0;
      const value = shares * quote.price;
      if (value + 0.001 < dollars) return fail("You do not own that much " + symbol + ".");
      const sellShares = dollars / quote.price;
      state.holdings[symbol] = shares - sellShares;
      if (state.holdings[symbol] < 1e-8) delete state.holdings[symbol];
      state.cash = roundCash(state.cash + dollars);
      log(state, "Sold " + symbol + " for " + money(dollars) + ".");
      return ok(state, "Sold " + money(dollars) + " of " + symbol + " at " + money(quote.price) + " (" + quote.timing + ").");
    }
    return fail("Choose buy or sell.");
  }

  function buyCar(state, carId, payHow) {
    if (state.age < 16) return fail("You can buy a car when you are old enough to drive.");
    if (state.carId) return fail("You already have a car.");
    const car = Data.CARS[state.mode].find((c) => c.id === carId);
    if (!car) return fail("That car is not on the lot.");
    if (payHow === "cash") {
      const spent = spendCash(state, car.price, "Bought the " + car.name + ".");
      if (spent) return spent;
    } else {
      const spent = spendCash(state, car.down, "Down payment on the " + car.name + ".");
      if (spent) return spent;
      state.carLoan = roundCash(car.price - car.down);
      state.carPaymentLeft = car.months;
    }
    state.carId = car.id;
    state.transit = "car";
    if (state.plans.car === car.id) state.plannedBuys.car = true;
    return ok(state, "You now have the " + car.name + ". Press F to drive. The city is large enough that a car matters.");
  }

  function chooseHousing(state, housingId) {
    if (state.stage !== "adult") return fail("Renting or buying waits until you are 18.");
    const home = Data.HOUSING[state.mode].find((h) => h.id === housingId);
    if (!home) return fail("That home is not listed.");
    if (housingId === "family") {
      state.housingId = "family";
      log(state, "Staying in the family house.");
      return ok(state, "You stayed in the family house.");
    }
    if (home.kind === "rent") {
      const spent = spendCash(state, home.monthly, "Paid first month of " + home.name + ".");
      if (spent) return spent;
    } else {
      const spent = spendCash(state, home.price, "Bought " + home.name + ".");
      if (spent) return spent;
    }
    state.housingId = home.id;
    if (state.plans.housing === home.id) state.plannedBuys.housing = true;
    return ok(state, "You now live at " + home.name + ". Monthly cost changed.");
  }

  function setInsurance(state, kind, on) {
    if (kind === "car") {
      if (!state.carId) return fail("Buy a car before insuring one.");
      state.carInsured = !!on;
      return ok(state, on ? "Car insurance is on." : "Car insurance is off.");
    }
    if (kind === "health") {
      if (state.stage !== "adult") return fail("Health insurance is an adult choice.");
      state.healthInsured = !!on;
      return ok(state, on ? "Health insurance is on." : "Health insurance is off.");
    }
    return fail("Unknown insurance.");
  }

  function welcomeChild(state) {
    if (state.stage !== "adult") return fail("This choice waits until you are an adult.");
    if (state.hasChild) return fail("You already have a child in this life.");
    state.hasChild = true;
    state.plans.kids = "yes";
    log(state, "You chose to have a child. Monthly care cost starts.");
    return ok(state, "You have a child. Monthly costs went up.");
  }

  function declineChild(state) {
    if (state.stage !== "adult") return fail("This choice waits until you are an adult.");
    state.hasChild = false;
    state.plans.kids = "no";
    return ok(state, "You chose not to have a child for now. You can still change this later.");
  }

  function growUp(state) {
    if (state.stage === "child") {
      if (!requiredPlansReady(state)) {
        return fail("Before growing up, plan a stock, a car, and a home. You can change those plans later.");
      }
      state.age = 16;
      state.stage = "teen";
      log(state, "You are 16. You can work, and you can buy a car when you have the money.");
      return ok(state, "You are 16. Walk or take a bus for now. A car will matter on these long Seattle streets.");
    }
    if (state.stage === "teen") {
      state.age = 18;
      state.stage = "adult";
      const help = modeOf(state).familyHelp;
      state.cash = roundCash(state.cash + help);
      log(state, "You are 18. Family help: " + money(help) + ".");
      return ok(state, "You are 18. Carry out your planned stock, car, and housing choices, or change them. Family help: " + money(help) + ".");
    }
    return fail("You are already grown.");
  }

  function payMonthly(state) {
    const costs = monthlyCosts(state);
    let due = 0;
    costs.lines.forEach((line) => {
      if (line.label.indexOf("Food") === 0) return;
      if (line.label.indexOf("Card minimum") === 0) return;
      due += line.amount;
    });
    due = roundCash(due);
    if (due <= 0) return;
    if (state.cash + 0.001 >= due) {
      state.cash = roundCash(state.cash - due);
      log(state, "Paid monthly costs of " + money(due) + ".");
    } else {
      const paid = state.cash;
      state.cash = 0;
      state.unpaidBills = roundCash(state.unpaidBills + (due - paid));
      log(state, "Could not cover monthly costs. Unpaid bills: " + money(state.unpaidBills) + ".");
    }
    const car = carOf(state);
    if (car && state.carPaymentLeft > 0) {
      state.carLoan = roundCash(Math.max(0, state.carLoan - car.payment));
      state.carPaymentLeft -= 1;
    }
    if (state.creditOpen && state.creditBalance > 0) {
      const interest = roundCash(state.creditBalance * (state.apr / 12));
      state.creditBalance = roundCash(state.creditBalance + interest);
    }
    state.monthsFinished += 1;
    state.creditPaidThisMonth = 0;
  }

  function sleep(state) {
    state.day = (state.day + 1) % 7;
    if (state.day === 0) {
      state.week += 1;
      state.shiftsThisWeek = 0;
      if (state.week > 4) {
        state.week = 1;
        state.month += 1;
        payMonthly(state);
      }
    }
    state.workedToday = false;
    state.attendedToday = false;
    state.choresToday = false;
    if (state.foodDays > 0) {
      state.foodDays -= 1;
      state.hungry = state.foodDays <= 0;
    } else {
      state.hungry = true;
    }
    log(state, "Slept. It is now " + Data.DAYS[state.day] + ".");
    return ok(state, "A new day. " + Data.DAYS[state.day] + ".");
  }

  function canDrive(state) {
    return state.age >= 16 && !!state.carId;
  }

  function calendarLabel(state) {
    return Data.DAYS[state.day] + " · Week " + state.week + " · Month " + state.month;
  }

  function planSummary(state) {
    const car = Data.CARS[state.mode].find((c) => c.id === state.plans.car);
    const home = Data.HOUSING[state.mode].find((h) => h.id === state.plans.housing);
    const job = Data.JOBS[state.mode].find((j) => j.id === state.plans.job);
    const food = Data.FOODS[state.mode].find((f) => f.id === state.plans.food);
    const school = Data.SCHOOLS.find((s) => s.id === state.plans.school);
    const kids = Data.KIDS_PLANS.find((s) => s.id === state.plans.kids);
    return {
      stock: state.plans.stock || "Not planned yet",
      stockAmount: state.plans.stockAmount,
      car: car ? car.name : "Not planned yet",
      housing: home ? home.name : "Not planned yet",
      job: job ? job.name : "Not planned yet",
      food: food ? food.name : "Not planned yet",
      school: school ? school.name : "Not planned yet",
      kids: kids ? kids.name : "Not planned yet",
    };
  }

  root.SeattleSim = {
    money, roundCash, debtOf, portfolioValue, netWorth, monthlyCosts, minimumPayment,
    createGame, setPlan, requiredPlansReady, attendSchool, doChores, buyMeal,
    deposit, withdraw, openCredit, payCredit, takeJob, workShift, lookAtInvesting,
    tradeStock, buyCar, chooseHousing, setInsurance, welcomeChild, declineChild,
    growUp, sleep, canDrive, calendarLabel, planSummary, housingOf, jobOf, carOf,
  };
})(typeof window !== "undefined" ? window : globalThis);
