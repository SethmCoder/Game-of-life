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

  function pathOf(state) {
    if (!state.pathId) return null;
    return Data.PATHS[state.mode].find((path) => path.id === state.pathId) || null;
  }

  function kidItemOf(state, itemId) {
    return Data.KID_ITEMS[state.mode].find((item) => item.id === itemId) || null;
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
    const path = pathOf(state);
    if (path && path.tuition) lines.push({ label: path.short + " tuition", amount: path.tuition });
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
      investingIntroduced: false,
      hasComputer: false,
      pathId: null,
      kidPurchase: null,
      talkStep: "parents",
      lessons: { food: false, purchase: false, school: false, chores: false, saving: false },
      choices: { food: null, school: null, car: null, housing: null, path: null },
      notices: [],
      ledger: [],
      lastPay: null,
      monthsFinished: 0,
    };
    log(state, "You are 10 and live on Capitol Hill in Seattle.");
    return state;
  }

  function kidLessonsReady(state) {
    const lessons = state.lessons || {};
    return !!(lessons.food && lessons.purchase && lessons.school && lessons.chores && lessons.saving && state.kidPurchase);
  }

  function buyKidItem(state, itemId) {
    if (state.stage !== "child") return fail("Kid-scale shop buys are for childhood.");
    const item = kidItemOf(state, itemId);
    if (!item) return fail("That item is not sold here.");
    const spent = spendCash(state, item.price, "Bought a " + item.name.toLowerCase() + ".");
    if (spent) return spent;
    state.kidPurchase = item.id;
    state.lessons.purchase = true;
    if (state.talkStep === "purchase" || state.talkStep === "purchase-go") state.talkStep = "school";
    return ok(state, "You bought a " + item.name.toLowerCase() + " for " + money(item.price) + ".");
  }

  function attendSchool(state) {
    if (state.stage === "adult") return fail("College age uses a path, not daily elementary school.");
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
    state.lessons.chores = true;
    if (state.talkStep === "chores") state.talkStep = "saving";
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
    if (state.stage === "child") state.lessons.saving = true;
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

  function giveComputer(state) {
    if (state.age < 18) return fail("A computer for trading waits until college age.");
    if (state.hasComputer) return fail("You already have a computer.");
    state.hasComputer = true;
    log(state, "Your parents gave you a computer.");
    return ok(state, "You have a computer. Stock trading opens on it. Prices stay Live or Delayed.");
  }

  function tradeStock(state, symbol, dollars, side, quote) {
    if (!state.hasComputer) return fail("Stock trading waits until you have a computer.");
    if (!state.investingIntroduced) return fail("Investing waits until your instructor brings it up.");
    if (state.age < 18) return fail("Buying stocks waits until college age.");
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
    if (state.age < 18) return fail("A car waits until college age.");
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
    state.choices.car = car.id;
    if (state.talkStep === "car-which" || state.talkStep === "car-buy") state.talkStep = "home";
    return ok(state, "You now have the " + car.name + ". Press F to drive. The city is large enough that a car matters.");
  }

  function chooseHousing(state, housingId) {
    if (state.stage !== "adult") return fail("Living more on your own waits until college age.");
    const home = Data.HOUSING[state.mode].find((h) => h.id === housingId);
    if (!home) return fail("That home is not listed.");
    if (housingId === "family") {
      state.housingId = "family";
      state.choices.housing = "family";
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
    state.choices.housing = home.id;
    return ok(state, "You now live at " + home.name + ". Monthly cost changed.");
  }

  function choosePath(state, pathId) {
    if (state.age < 18) return fail("College and work paths wait until college age.");
    const path = Data.PATHS[state.mode].find((item) => item.id === pathId);
    if (!path) return fail("That path is not listed.");
    state.pathId = path.id;
    state.choices.path = path.id;
    log(state, "Chose " + path.name + ".");
    if (state.talkStep === "path") state.talkStep = "car-whether";
    return ok(state, "You chose " + path.name + ". " + path.blurb);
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
    log(state, "You chose to have a child. Monthly care cost starts.");
    return ok(state, "You have a child. Monthly costs went up.");
  }

  function declineChild(state) {
    if (state.stage !== "adult") return fail("This choice waits until you are an adult.");
    state.hasChild = false;
    return ok(state, "You chose not to have a child for now. You can still change this later.");
  }

  function growUp(state) {
    if (state.stage === "child") {
      if (!kidLessonsReady(state)) {
        return fail("Talk with your instructor about food, a kid purchase, school, chores, and saving before growing up.");
      }
      state.age = 16;
      state.stage = "teen";
      state.talkStep = "teen-intro";
      log(state, "You are 16. High school and a first job can start. A car still waits.");
      return ok(state, "You are 16. Walk, take a bus, or talk with your instructor about high school.");
    }
    if (state.stage === "teen") {
      state.age = 18;
      state.stage = "adult";
      state.talkStep = "college-intro";
      const help = modeOf(state).familyHelp;
      state.cash = roundCash(state.cash + help);
      log(state, "You are 18. Family help: " + money(help) + ".");
      return ok(state, "You are 18. Talk with your instructor about college, a car, and living more on your own. Family help: " + money(help) + ".");
    }
    return fail("You are already at college age.");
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
    return state.age >= 18 && !!state.carId;
  }

  function calendarLabel(state) {
    return Data.DAYS[state.day] + " · Week " + state.week + " · Month " + state.month;
  }

  function lifeSummary(state) {
    const food = Data.FOODS[state.mode].find((f) => f.id === state.choices.food);
    const school = Data.SCHOOLS.find((s) => s.id === state.choices.school);
    const path = pathOf(state);
    const car = carOf(state) || Data.CARS[state.mode].find((c) => c.id === state.choices.car);
    const home = Data.HOUSING[state.mode].find((h) => h.id === (state.choices.housing || state.housingId));
    if (state.stage === "child") {
      return "Kid choices: " + (food ? food.name : "food not chosen") + " · " + (state.kidPurchase ? "bought something" : "no kid purchase yet");
    }
    if (state.stage === "teen") {
      return "Teen: Garfield High" + (school ? " · " + school.name : "");
    }
    return "College age: " + (path ? path.short : "path not chosen") + " · " + (car ? car.name : "no car yet") + " · " + (home ? home.name : "home not chosen");
  }

  function talkNode(speaker, text, choices) {
    return { speaker, text, choices };
  }

  function currentTalk(state) {
    const mode = modeOf(state);
    const step = state.talkStep || "welcome";
    const notebook = kidItemOf(state, "notebook");
    const comic = kidItemOf(state, "comic");
    const snack = kidItemOf(state, "snack");
    const uw = Data.PATHS[state.mode].find((p) => p.id === "uw");
    const cc = Data.PATHS[state.mode].find((p) => p.id === "seattlecentral");
    const work = Data.PATHS[state.mode].find((p) => p.id === "work");

    if (step === "parents") {
      return talkNode("Parents", "You are 10 and you live with us on Capitol Hill. We will help with home and food. Your instructor will talk you through choices. Start with small kid choices. A computer for stocks comes later.", [
        { id: "parents-ok", label: "Okay. I will talk with the instructor" },
      ]);
    }
    if (step === "welcome") {
      return talkNode("Instructor", "Hi. I will walk you through life choices while you grow up in Seattle. You are 10. We will start with kid-scale choices: food, what to buy, school, chores, and saving. Cars, college, and living on your own wait until you are older.", [
        { id: "start", label: "Okay, let's start" },
      ]);
    }
    if (step === "food") {
      return talkNode("Instructor", "You have " + money(state.cash) + " cash and " + money(state.savings) + " in savings. Food is the first real choice. A snack is a treat. Groceries cover meals. Home-cooked food is usually the cheaper full week. What do you want to eat?", [
        { id: "food-home", label: "Home-cooked groceries" },
        { id: "food-fresh", label: "Pike Place fruit and groceries" },
        { id: "food-takeout", label: "Takeout meals" },
        { id: "food-snack", label: "Just a snack" },
      ]);
    }
    if (step === "food-after") {
      const food = foodOf(state, state.choices.food);
      const price = food ? food.price.child : 0;
      return talkNode("Instructor", (food ? food.name + " costs " + money(price) + " for a kid. " + food.effect + " " : "") + "You can buy it at Pike Place, or keep talking. Next we will try a small purchase of your own.", [
        { id: "buy-food-now", label: "Buy that food now" },
        { id: "food-later", label: "I will buy food later" },
      ]);
    }
    if (step === "purchase") {
      return talkNode("Instructor", "A kid purchase is small on purpose. Broadway Corner on Capitol Hill sells a notebook, a comic, and a snack. Compare the prices before you spend. A notebook is " + money(notebook.price) + ", a comic is " + money(comic.price) + ", and a snack is " + money(snack.price) + ".", [
        { id: "buy-notebook", label: "Buy the notebook" },
        { id: "buy-comic", label: "Buy the comic" },
        { id: "buy-snack", label: "Buy the snack" },
        { id: "go-shop", label: "I will walk to the shop" },
      ]);
    }
    if (step === "purchase-go") {
      return talkNode("Instructor", "Walk to Broadway Corner, just east of your house, and buy one kid item. Then come back and we will talk about school.", [
        { id: "bought-check", label: "I bought something" },
        { id: "buy-notebook", label: "Buy the notebook now" },
      ]);
    }
    if (step === "school") {
      return talkNode("Instructor", "School still matters at 10. Capitol Hill Elementary is nearby. Public school has no extra tuition. Clubs add a little later cost and more practice with time. Which fits you?", [
        { id: "school-public", label: "Stay in public school" },
        { id: "school-clubs", label: "Public school plus clubs" },
      ]);
    }
    if (step === "chores") {
      return talkNode("Instructor", "Chores are how a kid earns an allowance. In this life, chores pay " + money(mode.allowance) + ". Paid jobs wait until you are a teen. Do you want to do chores now?", [
        { id: "do-chores", label: "Do chores for allowance" },
        { id: "chores-later", label: "I will do chores at home" },
      ]);
    }
    if (step === "saving") {
      return talkNode("Instructor", "Saving means moving some cash into savings so it is still yours later. You do not have to save everything. A small amount is enough to practice. You have " + money(state.cash) + " cash.", [
        { id: "save-5", label: "Save $5" },
        { id: "save-none", label: "Keep the cash for now" },
      ]);
    }
    if (step === "grow-teen") {
      return talkNode("Instructor", "You have practiced kid choices. Cars, college, and living on your own still wait. If you are ready, you can grow to 16 and start high school.", [
        { id: "grow-16", label: "Grow up to 16" },
        { id: "stay-10", label: "Stay 10 a little longer" },
      ]);
    }
    if (step === "teen-intro") {
      return talkNode("Instructor", "You are 16. Garfield High is on Capitol Hill. You can take a teen job at Pike Place. A car still waits until college age, because driving and paying for one is a bigger choice.", [
        { id: "teen-next", label: "What about money now?" },
      ]);
    }
    if (step === "teen-money") {
      return talkNode("Instructor", "Keep watching cash, savings, debt, and monthly costs. Food still matters. When you are ready, we can talk about college age.", [
        { id: "grow-18", label: "Grow up to college age" },
        { id: "stay-16", label: "Stay 16 for now" },
      ]);
    }
    if (step === "college-intro") {
      return talkNode("Instructor", "You are 18, college age. Now the bigger Seattle choices open up: which path to take, whether to get a car, and how to live more on your own. First, the path.", [
        { id: "to-path", label: "Talk about my path" },
      ]);
    }
    if (step === "path") {
      return talkNode("Instructor", "Three paths people here would recognize: University of Washington, with tuition about " + money(uw.tuition) + " a month in this life; Seattle Central College, a community college at about " + money(cc.tuition) + " a month; or going to work now with no tuition. UW is the larger campus. Community college costs less and can lead to a transfer. Work pays sooner.", [
        { id: "path-uw", label: "University of Washington" },
        { id: "path-seattlecentral", label: "Seattle Central College" },
        { id: "path-work", label: "Go to work" },
      ]);
    }
    if (step === "car-whether") {
      const path = pathOf(state);
      return talkNode("Instructor", (path ? "You chose " + path.name + ". " : "") + "This city is large enough that a car matters, but it also adds a payment, gas, and insurance. You can wait and keep walking or taking the bus. Do you want a car?", [
        { id: "car-yes", label: "Yes, look at cars" },
        { id: "car-no", label: "No car for now" },
      ]);
    }
    if (step === "car-which") {
      const hatch = Data.CARS[state.mode].find((c) => c.id === "hatch");
      const sedan = Data.CARS[state.mode].find((c) => c.id === "sedan");
      const wagon = Data.CARS[state.mode].find((c) => c.id === "wagon");
      return talkNode("Instructor", "Stewart Street Motors is on the south auto row. The used hatchback is " + money(hatch.price) + " cash or " + money(hatch.down) + " down. The family sedan costs more. The newer wagon costs the most. Which car do you want?", [
        { id: "car-hatch", label: "Used hatchback" },
        { id: "car-sedan", label: "Family sedan" },
        { id: "car-wagon", label: "Newer wagon" },
        { id: "car-no", label: "Changed my mind, no car" },
      ]);
    }
    if (step === "car-buy") {
      const car = Data.CARS[state.mode].find((c) => c.id === state.choices.car);
      return talkNode("Instructor", car
        ? "You picked the " + car.name + ". You can finance it with a down payment, pay cash, or walk to the dealer. Financing creates debt and a monthly payment."
        : "Choose a car first.", [
        { id: "finance-car", label: "Finance this car" },
        { id: "cash-car", label: "Pay cash" },
        { id: "dealer-later", label: "I will go to the dealer" },
      ]);
    }
    if (step === "home") {
      return talkNode("Instructor", "Living more on your own is the next choice. You can stay in the family house and chip in, rent a Capitol Hill studio, or buy a farther place if you have the cash. Rent is due every month.", [
        { id: "home-family", label: "Stay with family" },
        { id: "home-studio", label: "Rent a Capitol Hill studio" },
        { id: "home-later", label: "Decide housing later" },
      ]);
    }
    if (step === "computer") {
      return talkNode("Parents", "You are older now, so we got you a computer. You can use it at home to look at stocks. Trading was not open when you were a kid.", [
        { id: "get-computer", label: "Take the computer" },
      ]);
    }
    if (step === "invest") {
      return talkNode("Instructor", "Now that you have a computer, we can talk about investing. A stock is a small piece of a company. Seattle names include Starbucks, Amazon, Microsoft, and Costco. Prices come from real quotes and are labeled Live or Delayed. If a quote is missing, no price is invented.", [
        { id: "invest-open", label: "I understand. Open investing" },
      ]);
    }
    if (step === "done") {
      const path = pathOf(state);
      const car = carOf(state);
      return talkNode("Instructor", "You can keep walking the Seattle area. Cash, savings, debt, and monthly costs stay on the screen. " + (path ? "Your path is " + path.name + ". " : "") + (car ? "You have the " + car.name + ". " : "You do not have a car. ") + (state.hasComputer ? "Use the computer at home to trade stocks." : ""), [
        { id: "talk-again", label: "Talk again" },
      ]);
    }
    return talkNode("Instructor", "Come talk when you are ready for the next choice.", [
      { id: "talk-again", label: "Continue" },
    ]);
  }

  function answerTalk(state, choiceId) {
    const step = state.talkStep || "parents";
    if (choiceId === "parents-ok" && step === "parents") {
      state.talkStep = "welcome";
      return ok(state, "Your parents send you to the instructor.");
    }
    if (choiceId === "start" && step === "welcome") {
      state.talkStep = "food";
      return ok(state, "The instructor starts with food and money.");
    }
    if (step === "food" && choiceId.indexOf("food-") === 0) {
      const foodId = choiceId.slice(5);
      if (!foodOf(state, foodId)) return fail("That food choice is not listed.");
      state.choices.food = foodId;
      state.lessons.food = true;
      state.talkStep = "food-after";
      return ok(state, "You chose " + foodOf(state, foodId).name + ".");
    }
    if (step === "food-after" && choiceId === "buy-food-now") {
      const bought = buyMeal(state, state.choices.food);
      if (!bought.ok) return bought;
      state.talkStep = "purchase";
      return bought;
    }
    if (step === "food-after" && choiceId === "food-later") {
      state.talkStep = "purchase";
      return ok(state, "Buy food before school. Next is a kid purchase.");
    }
    if ((step === "purchase" || step === "purchase-go") && choiceId.indexOf("buy-") === 0) {
      const itemId = choiceId === "buy-snack" ? "snack" : choiceId.slice(4);
      const bought = buyKidItem(state, itemId);
      return bought;
    }
    if (step === "purchase" && choiceId === "go-shop") {
      state.talkStep = "purchase-go";
      return ok(state, "Broadway Corner is just east of the family house.");
    }
    if (step === "purchase-go" && choiceId === "bought-check") {
      if (!state.kidPurchase) return fail("Buy a kid item at Broadway Corner first.");
      state.talkStep = "school";
      return ok(state, "Good. Next is school.");
    }
    if (step === "school" && (choiceId === "school-public" || choiceId === "school-clubs")) {
      state.choices.school = choiceId === "school-clubs" ? "clubs" : "public";
      state.lessons.school = true;
      state.talkStep = "chores";
      return ok(state, "School choice saved. Next are chores and allowance.");
    }
    if (step === "chores" && choiceId === "do-chores") {
      const result = doChores(state);
      return result;
    }
    if (step === "chores" && choiceId === "chores-later") {
      if (state.choreDays < 1) return fail("Do chores once so you can see how allowance works.");
      state.lessons.chores = true;
      state.talkStep = "saving";
      return ok(state, "Next is saving.");
    }
    if (step === "saving" && choiceId === "save-5") {
      const saved = deposit(state, 5);
      if (!saved.ok) return saved;
      state.lessons.saving = true;
      state.talkStep = "grow-teen";
      return saved;
    }
    if (step === "saving" && choiceId === "save-none") {
      state.lessons.saving = true;
      state.talkStep = "grow-teen";
      return ok(state, "You kept the cash. Saving can wait, but you saw the choice.");
    }
    if (step === "grow-teen" && choiceId === "grow-16") return growUp(state);
    if (step === "grow-teen" && choiceId === "stay-10") return ok(state, "Stay 10 and keep practicing kid choices.");
    if (step === "teen-intro" && choiceId === "teen-next") {
      state.talkStep = "teen-money";
      return ok(state, "Money still matters in high school.");
    }
    if (step === "teen-money" && choiceId === "grow-18") return growUp(state);
    if (step === "teen-money" && choiceId === "stay-16") return ok(state, "Stay 16. Talk again when you want college age.");
    if (step === "college-intro" && choiceId === "to-path") {
      state.talkStep = "path";
      return ok(state, "Choose a college or work path.");
    }
    if (step === "path" && choiceId.indexOf("path-") === 0) {
      return choosePath(state, choiceId.slice(5));
    }
    if ((step === "car-whether" || step === "car-which") && choiceId === "car-no") {
      state.choices.car = "none";
      state.talkStep = "home";
      return ok(state, "No car for now. Next is how you will live.");
    }
    if (step === "car-whether" && choiceId === "car-yes") {
      state.talkStep = "car-which";
      return ok(state, "Pick which car fits.");
    }
    if (step === "car-which" && choiceId.indexOf("car-") === 0) {
      const carId = choiceId.slice(4);
      if (!Data.CARS[state.mode].some((c) => c.id === carId)) return fail("That car is not on the lot.");
      state.choices.car = carId;
      state.talkStep = "car-buy";
      return ok(state, "You chose the " + Data.CARS[state.mode].find((c) => c.id === carId).name + ".");
    }
    if (step === "car-buy" && (choiceId === "finance-car" || choiceId === "cash-car")) {
      return buyCar(state, state.choices.car, choiceId === "cash-car" ? "cash" : "finance");
    }
    if (step === "car-buy" && choiceId === "dealer-later") {
      state.talkStep = "home";
      return ok(state, "Stewart Street Motors is south of downtown. Next is housing.");
    }
    if (step === "home" && choiceId === "home-family") {
      const housed = chooseHousing(state, "family");
      if (!housed.ok) return housed;
      state.talkStep = "computer";
      return housed;
    }
    if (step === "home" && choiceId === "home-studio") {
      const housed = chooseHousing(state, "studio");
      if (!housed.ok) return housed;
      state.talkStep = "computer";
      return housed;
    }
    if (step === "home" && choiceId === "home-later") {
      state.talkStep = "computer";
      return ok(state, "Housing can wait. Your parents have something for you.");
    }
    if (step === "computer" && choiceId === "get-computer") {
      const given = giveComputer(state);
      if (!given.ok) return given;
      state.talkStep = "invest";
      return given;
    }
    if (step === "invest" && choiceId === "invest-open") {
      if (!state.hasComputer) return fail("Get the computer from your parents first.");
      state.investingIntroduced = true;
      state.talkStep = "done";
      log(state, "The instructor introduced investing.");
      return ok(state, "Investing is open on your computer. Quotes stay Live or Delayed, and missing prices are never invented.");
    }
    if (choiceId === "talk-again") {
      if (state.stage === "child" && !kidLessonsReady(state)) state.talkStep = state.lessons.food ? state.talkStep : "food";
      return ok(state, "The instructor is ready when you are.");
    }
    return fail("That reply does not fit this part of the talk.");
  }

  function ensureTalk(state) {
    if (!state.talkStep) state.talkStep = "parents";
    if (!state.lessons) state.lessons = { food: false, purchase: false, school: false, chores: false, saving: false };
    if (!state.choices) state.choices = { food: null, school: null, car: null, housing: null, path: null };
    if (state.investingIntroduced == null) state.investingIntroduced = false;
    if (state.hasComputer == null) state.hasComputer = false;
  }

  root.SeattleSim = {
    money, roundCash, debtOf, portfolioValue, netWorth, monthlyCosts, minimumPayment,
    createGame, buyKidItem, kidLessonsReady, attendSchool, doChores, buyMeal,
    deposit, withdraw, openCredit, payCredit, takeJob, workShift, lookAtInvesting,
    giveComputer, tradeStock, buyCar, chooseHousing, choosePath, setInsurance, welcomeChild, declineChild,
    growUp, sleep, canDrive, calendarLabel, lifeSummary, currentTalk, answerTalk, ensureTalk,
    housingOf, jobOf, carOf, pathOf,
  };
})(typeof window !== "undefined" ? window : globalThis);
