(function (root) {
  const Data = root.MapleData;

  function money(n) {
    const sign = n < 0 ? "-" : "";
    return sign + "$" + Math.abs(Math.round(n)).toLocaleString("en-US");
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

  function courseList(state) {
    return Object.values(modeOf(state).courses);
  }

  function hasSkill(state, skill) {
    return !skill || state.skills.includes(skill);
  }

  function maxShifts(state) {
    return state.hours === "full" ? 5 : 3;
  }

  function debtOf(state) {
    return state.creditBalance + state.carLoan + state.unpaidBills + state.unpaidRent;
  }

  function netWorth(state) {
    return state.cash + state.savings - debtOf(state);
  }

  function log(state, text) {
    state.ledger.unshift({
      week: state.week,
      month: state.month,
      day: state.day,
      text,
      cash: state.cash,
      savings: state.savings,
      debt: debtOf(state),
    });
    state.ledger = state.ledger.slice(0, 40);
  }

  function monthlyCosts(state) {
    const mode = modeOf(state);
    const home = housingOf(state);
    const lines = [];
    if (home && home.monthly) lines.push({ id: "rent", label: home.id === "family" ? "Household share" : "Rent", amount: home.monthly });
    if (home && home.weekly) lines.push({ id: "hostel", label: "Hostel, about 4 weeks", amount: home.weekly * 4 });
    if (mode.utilities) lines.push({ id: "utilities", label: "Utilities", amount: mode.utilities });
    lines.push({ id: "phone", label: "Phone", amount: mode.phone });
    lines.push({ id: "food", label: "Food, about 4 weeks", amount: mode.foodWeek * 4 });
    if (state.transit === "bus") lines.push({ id: "bus", label: "Bus pass", amount: mode.busPass });
    if (state.transit === "car") {
      if (state.carPaymentLeft > 0) lines.push({ id: "car", label: "Car payment", amount: mode.carPayment });
      lines.push({ id: "gas", label: "Gas", amount: mode.gas });
      if (state.carInsured) lines.push({ id: "carIns", label: "Car insurance", amount: mode.carInsurance });
    }
    if (state.healthInsured) lines.push({ id: "health", label: "Health insurance", amount: mode.healthInsurance });
    if (state.hasChild) lines.push({ id: "child", label: "Child care", amount: mode.childCost });
    if (state.creditOpen && state.creditBalance > 0) {
      lines.push({ id: "cardMin", label: "Card minimum (estimate)", amount: minimumPayment(state) });
    }
    const total = lines.reduce((sum, line) => sum + line.amount, 0);
    return { lines, total };
  }

  function minimumPayment(state) {
    if (!state.creditOpen || state.creditBalance <= 0) return 0;
    return Math.min(state.creditBalance, Math.max(state.mode === "easy" ? 10 : 25, Math.ceil(state.creditBalance * 0.1)));
  }

  function createGame(modeId) {
    const mode = Data.MODES[modeId] || Data.MODES.easy;
    const state = {
      mode: mode.id,
      month: 1,
      week: 1,
      day: 0,
      cash: mode.startCash,
      savings: mode.startSavings,
      creditOpen: false,
      creditLimit: mode.creditLimit,
      creditBalance: 0,
      creditPaidThisMonth: 0,
      apr: mode.apr,
      housingId: mode.id === "easy" ? "family" : "hostel",
      jobId: null,
      hours: "part",
      shiftsThisWeek: 0,
      workedToday: false,
      studiedToday: false,
      transit: "walk",
      ownsBike: false,
      carLoan: 0,
      carPaymentLeft: 0,
      missedCarPays: 0,
      carInsured: false,
      healthInsured: false,
      foodWeeks: 1,
      hungry: false,
      skills: [],
      courseId: null,
      courseSessions: 0,
      hasChild: false,
      unpaidBills: 0,
      unpaidRent: 0,
      billsPaidMonth: 0,
      bailoutUsed: false,
      monthsFinished: 0,
      checkInDone: false,
      keepPlaying: false,
      notices: [],
      ledger: [],
      lastPay: null,
      gameOverNotice: false,
    };
    log(state, "A new life starts on Maple Street.");
    return state;
  }

  function fail(message) {
    return { ok: false, message };
  }

  function ok(state, message) {
    return { ok: true, message, state };
  }

  function spendCash(state, amount, reason) {
    if (amount < 0) return fail("That amount is not valid.");
    if (state.cash < amount) return fail("Not enough cash. You have " + money(state.cash) + ".");
    state.cash -= amount;
    log(state, reason + " Cash is now " + money(state.cash) + ".");
    return null;
  }

  function chargeCard(state, amount, reason) {
    if (!state.creditOpen) return fail("Open a credit card at the bank first.");
    if (state.creditBalance + amount > state.creditLimit) {
      return fail("That charge would pass the card limit of " + money(state.creditLimit) + ".");
    }
    state.creditBalance += amount;
    log(state, reason + " Card balance is now " + money(state.creditBalance) + ".");
    return null;
  }

  function pay(state, amount, method, reason) {
    if (method === "card") return chargeCard(state, amount, reason + " Charged to the card.");
    return spendCash(state, amount, reason);
  }

  function setHours(state, hours) {
    if (hours !== "part" && hours !== "full") return fail("Pick part-time or full-time.");
    if (state.mode === "easy" && hours === "full") {
      state.hours = "full";
      return ok(state, "Full-time means up to 5 shifts a week. You will have less free time.");
    }
    state.hours = hours;
    return ok(state, hours === "full" ? "You chose full-time: up to 5 shifts a week." : "You chose part-time: up to 3 shifts a week.");
  }

  function takeJob(state, jobId) {
    const job = Data.JOBS[state.mode].find((j) => j.id === jobId);
    if (!job) return fail("That job is not open.");
    if (!hasSkill(state, job.need)) return fail("You need more training before this job will hire you.");
    state.jobId = job.id;
    state.shiftsThisWeek = 0;
    log(state, "Hired as " + job.name + " at " + money(job.wage) + " an hour.");
    return ok(state, "You got the " + job.name + " job. A shift pays after tax, right when you finish.");
  }

  function workShift(state) {
    const job = jobOf(state);
    if (!job) return fail("You need a job before you can work a shift.");
    if (state.hungry) return fail("You are too hungry to work. Buy food at the market.");
    if (state.workedToday) return fail("You already worked today. Sleep at home to start a new day.");
    if (state.day === 6) return fail("Shops and routes rest on Sunday. Sleep and come back Monday.");
    if (state.shiftsThisWeek >= maxShifts(state)) {
      return fail("You already worked all the shifts for this " + state.hours + "-time week.");
    }
    const gross = job.wage * job.shiftHours;
    const tax = Math.round(gross * modeOf(state).taxRate);
    const net = gross - tax;
    state.cash += net;
    state.shiftsThisWeek += 1;
    state.workedToday = true;
    state.lastPay = { job: job.name, hours: job.shiftHours, wage: job.wage, gross, tax, net };
    log(state, "Paycheck: " + job.shiftHours + " hours at " + money(job.wage) + ". Gross " + money(gross) + ", tax " + money(tax) + ", take-home " + money(net) + ".");
    return ok(state, "Paycheck deposited: " + money(net) + " take-home.");
  }

  function buyFood(state, method) {
    const cost = modeOf(state).foodWeek;
    const err = pay(state, cost, method, "Bought a week of groceries for " + money(cost) + ".");
    if (err) return err;
    state.foodWeeks += 1;
    state.hungry = false;
    return ok(state, "Groceries are in. That covers another week of food.");
  }

  function buySnack(state, method) {
    const cost = modeOf(state).snack;
    const err = pay(state, cost, method, "Bought a snack for " + money(cost) + ".");
    if (err) return err;
    return ok(state, "Snack bought. Fun now, less cash for bills later.");
  }

  function openCredit(state) {
    if (state.creditOpen) return fail("Your card is already open.");
    state.creditOpen = true;
    log(state, "Opened a credit card with a " + money(state.creditLimit) + " limit.");
    return ok(state, "Card opened. Limit " + money(state.creditLimit) + ". Unpaid balances grow by interest.");
  }

  function payCard(state, amount) {
    amount = Math.round(Number(amount));
    if (!state.creditOpen) return fail("You do not have a card yet.");
    if (state.creditBalance <= 0) return fail("The card balance is already zero.");
    if (!amount || amount < 1) return fail("Enter a payment of at least $1.");
    if (amount > state.creditBalance) amount = state.creditBalance;
    const err = spendCash(state, amount, "Paid " + money(amount) + " toward the credit card.");
    if (err) return err;
    state.creditBalance -= amount;
    state.creditPaidThisMonth += amount;
    return ok(state, "Card payment done. You still owe " + money(state.creditBalance) + ".");
  }

  function moveSavings(state, amount, direction) {
    amount = Math.round(Number(amount));
    if (!amount || amount < 1) return fail("Enter an amount of at least $1.");
    if (direction === "in") {
      const err = spendCash(state, amount, "Moved " + money(amount) + " into savings.");
      if (err) return err;
      state.savings += amount;
    } else {
      if (state.savings < amount) return fail("Savings only holds " + money(state.savings) + ".");
      state.savings -= amount;
      state.cash += amount;
      log(state, "Moved " + money(amount) + " from savings to cash.");
    }
    return ok(state, direction === "in" ? "Saved " + money(amount) + "." : "Moved " + money(amount) + " back to cash.");
  }

  function chooseHousing(state, housingId) {
    const home = Data.HOUSING[state.mode].find((h) => h.id === housingId);
    if (!home) return fail("That home is not available.");
    if (state.housingId === home.id) return fail("You already live there.");
    if (home.moveIn) {
      const err = spendCash(state, home.moveIn, "Paid " + money(home.moveIn) + " to move into " + home.name + ".");
      if (err) return err;
    }
    state.housingId = home.id;
    state.unpaidRent = 0;
    log(state, "Moved to " + home.name + ".");
    return ok(state, "You now live at " + home.name + ". Look for the home flag in town.");
  }

  function setTransit(state, transit) {
    const mode = modeOf(state);
    if (transit === "walk") {
      state.transit = "walk";
      return ok(state, "You will walk. It is free, and the town is small.");
    }
    if (transit === "bike") {
      if (state.mode !== "easy") return fail("Bikes are the Easy Street starter ride.");
      if (!state.ownsBike) {
        const err = spendCash(state, mode.bikePrice, "Bought a used bike for " + money(mode.bikePrice) + ".");
        if (err) return err;
        state.ownsBike = true;
      }
      state.transit = "bike";
      return ok(state, "You ride a bike now. No monthly fare.");
    }
    if (transit === "bus") {
      state.transit = "bus";
      log(state, "Chose the bus. The pass is part of monthly costs.");
      return ok(state, "Bus pass chosen. It shows up in monthly costs.");
    }
    if (transit === "car") {
      if (!state.notices.includes("owns-car")) return fail("Buy the car first, with cash or a loan.");
      state.transit = "car";
      return ok(state, "You will drive. The car stays parked by your home.");
    }
    return fail("Pick walk, bike, bus, or car.");
  }

  function buyCar(state, how) {
    const mode = modeOf(state);
    if (state.notices.includes("owns-car")) return fail("You already own a car.");
    if (how === "cash") {
      const err = spendCash(state, mode.carPrice, "Bought a used car for " + money(mode.carPrice) + " cash.");
      if (err) return err;
      state.carLoan = 0;
      state.carPaymentLeft = 0;
    } else if (how === "loan") {
      const err = spendCash(state, mode.carDown, "Paid " + money(mode.carDown) + " down on a car loan.");
      if (err) return err;
      state.carLoan = mode.carPrice - mode.carDown;
      state.carPaymentLeft = mode.carMonths;
      log(state, "Car loan started. You owe " + money(state.carLoan) + ".");
    } else {
      return fail("Pay cash or use the loan.");
    }
    state.notices.push("owns-car");
    state.transit = "car";
    return ok(state, "The car is yours. Gas, and insurance if you buy it, now join the monthly costs.");
  }

  function setInsurance(state, kind, on) {
    if (kind === "health") {
      state.healthInsured = !!on;
      log(state, on ? "Started health insurance." : "Dropped health insurance.");
      return ok(state, on ? "Health insurance is on. A monthly cost, and it protects you from a big bill." : "Health insurance is off. A surprise bill can hit harder.");
    }
    if (kind === "car") {
      if (!state.notices.includes("owns-car")) return fail("You need a car before car insurance matters.");
      state.carInsured = !!on;
      log(state, on ? "Started car insurance." : "Dropped car insurance.");
      return ok(state, on ? "Car insurance is on." : "Car insurance is off. A crash would be expensive.");
    }
    return fail("Unknown insurance.");
  }

  function startCourse(state, courseId) {
    const course = modeOf(state).courses[courseId];
    if (!course) return fail("That course is not offered.");
    if (state.skills.includes(course.unlocks)) return fail("You already finished that training.");
    if (state.courseId) return fail("Finish the course you already started.");
    const err = spendCash(state, course.cost, "Paid " + money(course.cost) + " for " + course.name + ".");
    if (err) return err;
    state.courseId = course.id;
    state.courseSessions = 0;
    return ok(state, "Enrolled in " + course.name + ". Come back and study " + course.sessions + " times.");
  }

  function study(state) {
    if (!state.courseId) return fail("Enroll in a course first.");
    if (state.studiedToday) return fail("You already studied today.");
    if (state.hungry) return fail("Eat first. Study can wait until you have food.");
    const course = modeOf(state).courses[state.courseId];
    state.courseSessions += 1;
    state.studiedToday = true;
    if (state.courseSessions >= course.sessions) {
      state.skills.push(course.unlocks);
      state.courseId = null;
      state.courseSessions = 0;
      log(state, "Finished " + course.name + ". New jobs can hire you.");
      return ok(state, "Course finished. Better jobs are open.");
    }
    log(state, "Studied " + course.name + " (" + state.courseSessions + "/" + course.sessions + ").");
    return ok(state, "Study session done. " + (course.sessions - state.courseSessions) + " left.");
  }

  function welcomeChild(state) {
    if (state.hasChild) return fail("A child is already part of this household.");
    if (state.month < 3) return fail("This choice opens in month 3, after you have a little footing.");
    state.hasChild = true;
    log(state, "A child joined the household. Monthly costs went up.");
    return ok(state, "Your household grew. Child care is now a monthly cost, and the stroller shows up at home.");
  }

  function billTotalDue(state) {
    if (state.billsPaidMonth === state.month) return 0;
    const mode = modeOf(state);
    const home = housingOf(state);
    let total = state.unpaidBills + state.unpaidRent;
    if (home && home.monthly) total += home.monthly;
    total += mode.phone + mode.utilities;
    if (state.transit === "bus") total += mode.busPass;
    if (state.transit === "car") {
      total += mode.gas;
      if (state.carPaymentLeft > 0) total += mode.carPayment;
      if (state.carInsured) total += mode.carInsurance;
    }
    if (state.healthInsured) total += mode.healthInsurance;
    if (state.hasChild) total += mode.childCost;
    return total;
  }

  function payBills(state) {
    if (state.billsPaidMonth === state.month && state.unpaidBills === 0 && state.unpaidRent === 0) {
      return fail("This month's bills are already paid.");
    }
    const due = billTotalDue(state);
    if (due <= 0) return fail("Nothing is due right now.");
    if (state.cash < due) {
      return fail("Bills due are " + money(due) + ". You have " + money(state.cash) + ". Earn more, use savings, or the month will close short.");
    }
    const home = housingOf(state);
    state.cash -= due;
    if (state.transit === "car" && state.carPaymentLeft > 0) {
      const pays = 1 + (state.missedCarPays || 0);
      for (let i = 0; i < pays && state.carPaymentLeft > 0; i++) {
        const payAmt = Math.min(modeOf(state).carPayment, state.carLoan);
        state.carLoan = Math.max(0, state.carLoan - payAmt);
        state.carPaymentLeft -= 1;
      }
      state.missedCarPays = 0;
      if (state.carPaymentLeft === 0) state.carLoan = 0;
    }
    state.unpaidBills = 0;
    state.unpaidRent = 0;
    state.billsPaidMonth = state.month;
    log(state, "Paid " + money(due) + " in bills" + (home ? " for " + home.name : "") + ".");
    return ok(state, "Bills paid: " + money(due) + ". Cash left: " + money(state.cash) + ".");
  }

  function applyInterest(state) {
    if (!state.creditOpen || state.creditBalance <= 0) return 0;
    const interest = Math.max(1, Math.round(state.creditBalance * (state.apr / 12)));
    state.creditBalance += interest;
    log(state, "Card interest added " + money(interest) + ". Balance " + money(state.creditBalance) + ".");
    return interest;
  }

  function closeMonth(state) {
    const notes = [];
    if (state.billsPaidMonth !== state.month) {
      const due = billTotalDue(state);
      const home = housingOf(state);
      const currentRent = home && home.monthly ? home.monthly : 0;
      const rentPortion = state.unpaidRent + currentRent;
      state.unpaidRent = rentPortion;
      state.unpaidBills = Math.max(0, due - rentPortion) + modeOf(state).lateFee;
      notes.push("Bills were not paid. Late fee " + money(modeOf(state).lateFee) + ". Unpaid rent and bills are now debt.");
      log(state, notes[notes.length - 1]);
      if (state.transit === "car" && state.carPaymentLeft > 0) state.missedCarPays = (state.missedCarPays || 0) + 1;
      if (modeOf(state).familyBailout && !state.bailoutUsed && state.unpaidRent > 0) {
        state.bailoutUsed = true;
        state.unpaidRent = 0;
        notes.push("Family covered the missed household share once. That help will not repeat.");
        log(state, notes[notes.length - 1]);
      }
    }

    const min = minimumPayment(state);
    if (state.creditOpen && state.creditBalance > 0 && state.creditPaidThisMonth < min) {
      const fee = modeOf(state).lateFee;
      state.creditBalance += fee;
      notes.push("Card minimum was missed. Late fee " + money(fee) + " added to the balance.");
      log(state, notes[notes.length - 1]);
    }

    const interest = applyInterest(state);
    if (interest) notes.push("Interest added " + money(interest) + " to the card.");

    if (state.savings > 0) {
      const gain = Math.max(0, Math.round(state.savings * 0.005));
      if (gain) {
        state.savings += gain;
        notes.push("Savings earned " + money(gain) + ".");
        log(state, "Savings interest " + money(gain) + ".");
      }
    }

    // Hard-mode surprise: uninsured car or health can create a bill.
    if (state.mode === "hard" && state.month % 3 === 0) {
      if (state.transit === "car" && !state.carInsured) {
        state.unpaidBills += 180;
        notes.push("An uninsured car repair added $180 to what you owe.");
        log(state, notes[notes.length - 1]);
      } else if (!state.healthInsured) {
        state.unpaidBills += 120;
        notes.push("A clinic visit without insurance added $120 to what you owe.");
        log(state, notes[notes.length - 1]);
      }
    } else if (state.mode === "easy" && !state.healthInsured && state.month % 3 === 0) {
      state.unpaidBills += 25;
      notes.push("A small clinic bill of $25 arrived because health insurance was off.");
      log(state, notes[notes.length - 1]);
    }

    state.creditPaidThisMonth = 0;
    state.monthsFinished = state.month;
    state.month += 1;
    state.billsPaidMonth = 0;
    return notes;
  }

  function sleep(state) {
    const notes = [];
    state.workedToday = false;
    state.studiedToday = false;
    state.day += 1;

    if (state.day > 6) {
      state.day = 0;
      state.week += 1;
      state.shiftsThisWeek = 0;
      const home = housingOf(state);

      if (state.foodWeeks > 0) {
        state.foodWeeks -= 1;
        state.hungry = state.foodWeeks <= 0;
        if (state.hungry) notes.push("The food ran out. Buy groceries before the next work shift.");
      } else {
        state.hungry = true;
        notes.push("Still no food at home.");
      }

      if (home && home.weekly) {
        if (state.cash >= home.weekly) {
          state.cash -= home.weekly;
          log(state, "Paid hostel " + money(home.weekly) + " for the week.");
          notes.push("Hostel week paid: " + money(home.weekly) + ".");
        } else {
          state.unpaidBills += home.weekly + modeOf(state).lateFee;
          notes.push("Could not pay the hostel. The unpaid week became debt.");
          log(state, notes[notes.length - 1]);
        }
      }

      if ((state.week - 1) % 4 === 0 && state.week > 1) {
        const monthNotes = closeMonth(state);
        notes.push.apply(notes, monthNotes);
        notes.push("A new month started. Pay this month's bills at home or the bank.");
      }
    }

    if (!notes.length) notes.push("You slept. It is " + Data.DAYS[state.day] + ".");
    return ok(state, notes.join(" "));
  }

  function checkInReady(state) {
    return state.monthsFinished >= modeOf(state).monthsToCheckIn;
  }

  function checkInReport(state) {
    const mode = modeOf(state);
    const home = housingOf(state);
    const job = jobOf(state);
    const goals = [
      { label: "A place to live", pass: !!home && home.id !== "hostel" },
      { label: "A job or finished training", pass: !!job || state.skills.length > 0 },
      { label: "Rent and bills not left unpaid", pass: state.unpaidRent === 0 && state.unpaidBills === 0 },
      { label: "Card within its limit", pass: !state.creditOpen || state.creditBalance <= state.creditLimit },
      { label: "Savings of at least " + money(mode.savingsGoal), pass: state.savings >= mode.savingsGoal },
      { label: "Food at home", pass: !state.hungry },
    ];
    const passed = goals.filter((g) => g.pass).length;
    let title = "Getting by";
    if (passed >= 6) title = "Steady life";
    else if (passed <= 3) title = "Rough stretch";
    return {
      title,
      passed,
      goals,
      cash: state.cash,
      savings: state.savings,
      debt: debtOf(state),
      netWorth: netWorth(state),
      housing: home ? home.name : "None",
      job: job ? job.name : "No job",
      monthCosts: monthlyCosts(state).total,
    };
  }

  function snapshot(state) {
    return {
      cash: state.cash,
      savings: state.savings,
      creditBalance: state.creditBalance,
      debt: debtOf(state),
      monthlyCosts: monthlyCosts(state).total,
      netWorth: netWorth(state),
    };
  }

  root.MapleSim = {
    money,
    createGame,
    modeOf,
    housingOf,
    jobOf,
    courseList,
    maxShifts,
    debtOf,
    netWorth,
    monthlyCosts,
    minimumPayment,
    billTotalDue,
    takeJob,
    setHours,
    workShift,
    buyFood,
    buySnack,
    openCredit,
    payCard,
    moveSavings,
    chooseHousing,
    setTransit,
    buyCar,
    setInsurance,
    startCourse,
    study,
    welcomeChild,
    payBills,
    sleep,
    checkInReady,
    checkInReport,
    snapshot,
  };
})(typeof window !== "undefined" ? window : globalThis);
