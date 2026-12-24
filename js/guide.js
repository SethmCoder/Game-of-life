(function (root) {
  const Sim = root.MapleSim;
  const Data = root.MapleData;

  function marksOf(state) {
    if (!state.guideMarks) {
      state.guideMarks = { saved: false, housing: false, travel: false, kids: false, invest: false, vacation: false };
    }
    return state.guideMarks;
  }

  function snapshot(state) {
    return {
      cash: state.cash,
      savings: state.savings,
      debt: Sim.debtOf(state),
      day: state.day,
      week: state.week,
      month: state.month,
      energy: state.energy == null ? 100 : state.energy,
      foodDays: state.foodDays,
      stage: state.stage,
      age: state.age,
      jobId: state.jobId,
      housingId: state.housingId,
      carId: state.carId,
      hasChild: state.hasChild,
      schoolDays: state.schoolDays,
      transit: state.transit,
      calendar: Data.DAYS[state.day] + ", week " + state.week + ", month " + state.month,
    };
  }

  function foodChoices(state) {
    return Data.FOODS[state.mode].filter((food) => food.id !== "fresh").map((food) => {
      const price = food.price[state.stage];
      const tradeoff = food.days
        ? Sim.money(price) + " now. Food lasts " + food.days + " days, so school and work stay open."
        : Sim.money(price) + " now. A snack does not count as a meal, so hunger can still stop school or work.";
      return {
        id: "food-" + food.id,
        label: food.name,
        detail: tradeoff,
        kind: "meal",
        payload: { foodId: food.id, method: "cash" },
      };
    });
  }

  function jobChoices(state) {
    return Data.JOBS[state.mode]
      .filter((job) => (state.stage === "teen" ? job.stage === "teen" : true) && (!job.need || state.skills.includes(job.need)))
      .slice(0, 3)
      .map((job) => ({
        id: "job-" + job.id,
        label: job.name,
        detail: Sim.money(job.wage) + " an hour, " + job.shiftHours + "-hour shifts. " + job.training,
        kind: "job",
        payload: job.id,
      }));
  }

  function nextDecision(state, quotes) {
    const marks = marksOf(state);
    const weekend = state.day === 5 || state.day === 6;
    const costs = Sim.monthlyCosts(state);

    if (state.hungry) {
      return {
        id: "food",
        stage: state.stage,
        title: "What will you eat?",
        place: "Corner Market",
        placeId: "market",
        why: "There is no food at home. School and work wait until you buy a real meal.",
        later: "A meal opens school and work. A snack does not.",
        choices: foodChoices(state),
      };
    }

    if (state.stage !== "adult" && !weekend && !state.attendedToday) {
      const school = state.stage === "child" ? "Maple Elementary" : "Maple High School";
      return {
        id: "school",
        stage: state.stage,
        title: "Go to school today?",
        place: school,
        placeId: state.stage === "child" ? "elementary" : "highschool",
        why: "School days are how you grow up. Walking there takes time and energy. A bike, bus, or later a car makes the trip easier.",
        later: "Each school day counts toward turning 14, then 18.",
        choices: [
          { id: "attend-school", label: "Attend school today", detail: "Uses this weekday. Cash stays the same. School days become " + (state.schoolDays + 1) + ".", kind: "school" },
          { id: "sleep-instead", label: "Sleep and decide tomorrow", detail: "The calendar moves one day. Food days go down. Energy comes back.", kind: "sleep" },
        ],
      };
    }

    if (state.stage === "child" && !state.choresToday && !state.choresSkippedToday) {
      return {
        id: "chores",
        stage: "child",
        title: "Do today's chores?",
        place: Sim.housingOf(state).name,
        placeId: Sim.housingOf(state).building,
        why: "Childhood money comes from allowance. Two chore days are needed before you can turn 14.",
        later: "Allowance raises cash. You can save some of it at the bank.",
        choices: [
          { id: "do-chores", label: "Do chores", detail: "Earn " + Sim.money(Sim.modeOf(state).allowance) + " allowance right now.", kind: "chores" },
          { id: "skip-chores", label: "Skip chores today", detail: "Cash stays the same. You will still need 2 chore days to grow up.", kind: "skipChores" },
        ],
      };
    }

    if (state.stage === "child" && !marks.saved && state.cash >= 5) {
      return {
        id: "save",
        stage: "child",
        title: "Save some cash?",
        place: "Maple Bank",
        placeId: "bank",
        why: "Savings is money set aside. Cash in hand can still be spent on food.",
        later: "A savings goal of " + Sim.money(Sim.modeOf(state).savingsGoal) + " is one of the Town Hall goals.",
        choices: [
          { id: "save-five", label: "Save $5", detail: "Cash goes down by $5. Savings goes up by $5.", kind: "save", payload: 5, mark: "saved" },
          { id: "keep-cash", label: "Keep the cash for now", detail: "Money stays in cash. You can save later at the bank.", kind: "mark", mark: "saved" },
        ],
      };
    }

    if (state.stage === "child" && state.schoolDays >= 5 && state.choreDays >= 2) {
      return {
        id: "grow-teen",
        stage: "child",
        title: "Ready to turn 14?",
        place: Sim.housingOf(state).name,
        placeId: Sim.housingOf(state).building,
        why: "You have the school days and chore days childhood asked for.",
        later: "Teen years open high school, a first job, a bus pass, and investing.",
        choices: [
          { id: "grow-up", label: "Grow up", detail: "You become 14. New places and choices open.", kind: "grow" },
        ],
      };
    }

    if (state.stage === "teen" && !state.jobId) {
      return {
        id: "job",
        stage: "teen",
        title: "Which first job?",
        place: "Job Board",
        placeId: "jobs",
        why: "A job pays for food, saving, and later a home or a ride. Training can raise pay later.",
        later: "After you are hired, you still have to go to the workplace and work a shift.",
        choices: jobChoices(state),
      };
    }

    if (state.stage !== "child" && state.jobId && !state.workedToday && !state.workSkippedToday && state.day !== 6 && state.shiftsThisWeek < Sim.maxShifts(state)) {
      const job = Sim.jobOf(state);
      return {
        id: "work",
        stage: state.stage,
        title: "Work a shift today?",
        place: Data.PLACES[job.place] ? Data.PLACES[job.place].name : "Work",
        placeId: job.place,
        why: "Pay lands right away. The trip to work costs time and energy unless you ride.",
        later: "Shifts this week: " + state.shiftsThisWeek + " of " + Sim.maxShifts(state) + ".",
        choices: [
          { id: "work-shift", label: "Work a shift", detail: job.name + " pays " + Sim.money(job.wage) + " an hour for " + job.shiftHours + " hours.", kind: "work" },
          { id: "skip-work", label: "Skip work today", detail: "No paycheck today. You can work on another day this week.", kind: "skipWork" },
        ],
      };
    }

    if (state.stage !== "child" && !marks.invest && !state.lookedAtInvesting) {
      const quote = quotes && quotes.AAPL;
      const priceText = quote && quote.ok ? "Apple is " + Sim.money(quote.price) + " a share, " + quote.timing + "." : "A real quote is needed before any buy. The game will not invent a price.";
      const choices = [
        { id: "look-invest", label: "Look at real quotes", detail: priceText, kind: "lookInvest", mark: "invest" },
      ];
      if (quote && quote.ok && state.cash >= 5) {
        choices.push({ id: "buy-aapl", label: "Buy $5 of Apple", detail: "Uses the quoted price. Cash goes down by $5. Shares follow that real price.", kind: "buyStock", payload: { symbol: "AAPL", amount: 5 }, mark: "invest" });
      }
      choices.push({ id: "skip-invest", label: "Not today", detail: "Cash and investments stay the same. You can open the brokerage later.", kind: "mark", mark: "invest" });
      return {
        id: "invest",
        stage: state.stage,
        title: "Look at investing?",
        place: "Maple Brokerage",
        placeId: "broker",
        why: "Investing uses cash now for a share of a real company. Prices come from a public quote feed.",
        later: "Town Hall counts this after you look. A failed quote does not create a fake price.",
        choices,
      };
    }

    if (state.stage === "teen" && state.schoolDays >= 8 && (state.jobId || state.teenActions >= 3)) {
      return {
        id: "grow-adult",
        stage: "teen",
        title: "Ready to turn 18?",
        place: Sim.housingOf(state).name,
        placeId: Sim.housingOf(state).building,
        why: "Teen school and work are far enough along.",
        later: "Adult years open housing, cars, bills, credit, and the choice to have a child.",
        choices: [
          { id: "grow-up", label: "Grow up", detail: "You become 18. Bigger money choices open.", kind: "grow" },
        ],
      };
    }

    if (state.stage === "adult" && Sim.billTotalDue(state) > 0 && state.billsPaidMonth !== state.month && marks.billsWait !== state.month) {
      const due = Sim.billTotalDue(state);
      return {
        id: "bills",
        stage: "adult",
        title: "Pay this month's bills?",
        place: Sim.housingOf(state).name,
        placeId: Sim.housingOf(state).building,
        why: "Adult bills are " + Sim.money(due) + ". Unpaid bills become debt and a late fee.",
        later: "Month costs on the HUD are about " + Sim.money(costs.total) + ".",
        choices: [
          { id: "pay-bills", label: "Pay bills now", detail: "Cash goes down by " + Sim.money(due) + " if you have it.", kind: "payBills" },
          { id: "later-bills", label: "Wait", detail: "Cash stays for now. The bills are still due this month.", kind: "waitBills" },
        ],
      };
    }

    if (state.stage === "adult" && !marks.housing) {
      const cottage = Data.HOUSING[state.mode].find((home) => home.id === "cottage");
      const oak = Data.HOUSING[state.mode].find((home) => home.id === "oak");
      return {
        id: "housing",
        stage: "adult",
        title: "Where will you live?",
        place: "Housing Office",
        placeId: "housing",
        why: "Staying at the family house is cheapest. Renting or buying changes monthly costs.",
        later: "Your home also changes how far you travel to work and the store.",
        choices: [
          { id: "stay-family", label: "Stay at the family house", detail: "No move-in cost. As an adult you chip in " + Sim.money(Sim.modeOf(state).familyShare) + " a month.", kind: "mark", mark: "housing" },
          { id: "house-cottage", label: "Rent the garden cottage", detail: "First month " + Sim.money(cottage.monthly) + " now, then rent each month.", kind: "house", payload: "cottage", mark: "housing" },
          { id: "house-oak", label: "Buy the oak house", detail: "Price " + Sim.money(oak.price) + " cash. After that you pay upkeep, not rent.", kind: "house", payload: "oak", mark: "housing" },
        ],
      };
    }

    if (state.stage === "adult" && !marks.travel) {
      const hatch = Data.CARS[state.mode].find((car) => car.id === "hatch");
      return {
        id: "car",
        stage: "adult",
        title: "How will you get around?",
        place: "Transit Stop",
        placeId: "transit",
        why: "The town is large. Walking is free but slow and tiring. A bus or car costs money and saves time and energy.",
        later: "Far places, work, and some vacations are easier with a ride.",
        choices: [
          { id: "transit-walk", label: "Keep walking", detail: "No new cost. Long trips use a lot of time and energy.", kind: "transit", payload: "walk", mark: "travel" },
          { id: "transit-bus", label: "Get a bus pass", detail: Sim.money(Sim.modeOf(state).busPass) + " a month. Faster than walking.", kind: "transit", payload: "bus", mark: "travel" },
          { id: "car-loan-hatch", label: "Finance the used hatchback", detail: Sim.money(hatch.down) + " down, then " + Sim.money(hatch.payment) + " a month. Gas " + Sim.money(hatch.gas) + ".", kind: "car", payload: { id: "hatch", how: "loan" }, mark: "travel" },
        ],
      };
    }

    if (state.stage === "adult" && !marks.kids && !state.hasChild) {
      return {
        id: "kids",
        stage: "adult",
        title: "Have a child?",
        place: Sim.housingOf(state).name,
        placeId: Sim.housingOf(state).building,
        why: "This choice is optional. A child adds monthly care cost and uses one work shift each week.",
        later: "You can keep playing without a child. The money rules stay the same either way.",
        choices: [
          { id: "welcome-child", label: "Have a child", detail: "Adds " + Sim.money(Sim.modeOf(state).childCost) + " a month and one fewer shift each week.", kind: "child", mark: "kids" },
          { id: "no-child", label: "Not now", detail: "No new monthly cost. You can choose this later at home.", kind: "mark", mark: "kids" },
        ],
      };
    }

    if (!marks.vacation && (state.stage !== "child" || (state.attendedToday && (state.choresToday || state.choresSkippedToday)))) {
      const day = (Data.VACATIONS[state.mode] || []).find((trip) => trip.id === "day");
      const walkPrice = day && day.options.walk ? day.options.walk.price : 0;
      const busPrice = day && day.options.bus ? day.options.bus.price : 0;
      return {
        id: "vacation",
        stage: state.stage,
        title: "Take a vacation?",
        place: "Travel Desk",
        placeId: "travel",
        why: "A trip spends cash and moves the calendar. Bills and savings stay on the money screen.",
        later: "Nearby and farther trips cost more and need a bike, bus, or car. You can skip.",
        choices: [
          { id: "vacation-day-walk", label: "Day trip by walking", detail: Sim.money(walkPrice) + ". One day passes. Walking uses more energy.", kind: "vacation", payload: { id: "day", travel: "walk" }, mark: "vacation" },
          { id: "vacation-day-bus", label: "Day trip by bus", detail: Sim.money(busPrice) + ". One day passes. The fare is in the price.", kind: "vacation", payload: { id: "day", travel: "bus" }, mark: "vacation" },
          { id: "skip-vacation", label: "Skip vacation", detail: "Cash and the calendar stay the same.", kind: "skipVacation", mark: "vacation" },
        ],
      };
    }

    return {
      id: "sleep",
      stage: state.stage,
      title: "What next today?",
      place: Sim.housingOf(state).name,
      placeId: Sim.housingOf(state).building,
      why: "The main decision for this moment is done. You can walk the town, check money, or sleep.",
      later: "Sleeping moves the calendar, uses a food day, and refills energy.",
      choices: [
        { id: "sleep", label: "Sleep until morning", detail: "Advance one day. Food and energy change overnight.", kind: "sleep" },
        { id: "open-money", label: "Check money", detail: "Cash " + Sim.money(state.cash) + ", savings " + Sim.money(state.savings) + ", debt " + Sim.money(Sim.debtOf(state)) + ".", kind: "money" },
      ],
    };
  }

  function changeReport(before, after, decision, choice, result) {
    const moneyLine = "Cash " + Sim.money(before.cash) + " → " + Sim.money(after.cash) +
      ". Savings " + Sim.money(before.savings) + " → " + Sim.money(after.savings) +
      ". Debt " + Sim.money(before.debt) + " → " + Sim.money(after.debt) + ".";
    const timeLine = before.calendar === after.calendar
      ? "Time: still " + after.calendar + ". Energy " + Math.round(before.energy) + " → " + Math.round(after.energy) + "."
      : "Time: " + before.calendar + " → " + after.calendar + ". Energy " + Math.round(before.energy) + " → " + Math.round(after.energy) + ".";
    let later = decision.later || "";
    if (after.stage !== before.stage) later = "You are now " + after.age + ". New decisions open for this stage.";
    else if (after.jobId && after.jobId !== before.jobId) later = "You have a job now. The next step is working a shift.";
    else if (after.foodDays > before.foodDays) later = "Food at home is covered for " + after.foodDays + " days. School and work can happen.";
    else if (after.carId && after.carId !== before.carId) later = "You have a car. Driving saves time and energy on long trips.";
    else if (after.hasChild && !before.hasChild) later = "Child care is now a monthly cost, and one weekly shift is set aside.";
    return {
      ok: !result || result.ok !== false,
      title: choice.label,
      message: result && result.message ? result.message : choice.detail,
      money: moneyLine,
      time: timeLine,
      later: later,
    };
  }

  root.MapleGuide = { marksOf, snapshot, nextDecision, changeReport };
})(typeof window !== "undefined" ? window : globalThis);
