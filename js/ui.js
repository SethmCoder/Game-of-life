(function (root) {
  const Sim = root.MapleSim;
  const Data = root.MapleData;

  function el(html) {
    const wrap = document.createElement("div");
    wrap.innerHTML = html.trim();
    return wrap.firstElementChild;
  }

  function button(label, detail, onClick, testid) {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "choice";
    if (testid) btn.dataset.testid = testid;
    btn.innerHTML = "<strong></strong>" + (detail ? "<small></small>" : "");
    btn.querySelector("strong").textContent = label;
    if (detail) btn.querySelector("small").textContent = detail;
    btn.addEventListener("click", onClick);
    return btn;
  }

  function payButtons(state, onPay) {
    const row = document.createElement("div");
    row.className = "row-actions";
    const cash = document.createElement("button");
    cash.type = "button";
    cash.textContent = "Pay with cash";
    cash.dataset.testid = "pay-cash";
    cash.addEventListener("click", () => onPay("cash"));
    row.appendChild(cash);
    if (state.creditOpen) {
      const card = document.createElement("button");
      card.type = "button";
      card.className = "danger";
      card.textContent = "Pay with card";
      card.dataset.testid = "pay-card";
      card.addEventListener("click", () => onPay("card"));
      row.appendChild(card);
    }
    return row;
  }

  function renderMoney(state) {
    const costs = Sim.monthlyCosts(state);
    const min = Sim.minimumPayment(state);
    const due = Sim.billTotalDue(state);
    const box = document.createElement("div");
    box.className = "stack";
    box.innerHTML =
      '<div class="money-grid">' +
      "<div>Cash<br><b data-testid='money-cash'>" + Sim.money(state.cash) + "</b></div>" +
      "<div>Savings<br><b data-testid='money-savings'>" + Sim.money(state.savings) + "</b></div>" +
      "<div>Card owed<br><b data-testid='money-card'>" + Sim.money(state.creditBalance) + "</b></div>" +
      "<div>All debt<br><b data-testid='money-debt'>" + Sim.money(Sim.debtOf(state)) + "</b></div>" +
      "<div>Net worth<br><b>" + Sim.money(Sim.netWorth(state)) + "</b></div>" +
      "<div>Month costs<br><b data-testid='money-costs'>" + Sim.money(costs.total) + "</b></div>" +
      "</div>";
    const dueNote = document.createElement("p");
    dueNote.className = due ? "warn" : "note";
    dueNote.dataset.testid = "bills-due";
    dueNote.textContent = due
      ? "Bills still due this month: " + Sim.money(due) + ". Pay them at home or the bank."
      : "This month's bills are paid.";
    box.appendChild(dueNote);
    if (state.creditOpen) {
      const card = document.createElement("p");
      card.textContent = "Card limit " + Sim.money(state.creditLimit) + ". APR " + Math.round(state.apr * 100) + "%. Minimum payment now " + Sim.money(min) + ".";
      box.appendChild(card);
    }
    costs.lines.forEach((line) => {
      const row = document.createElement("div");
      row.className = "bill-row";
      row.innerHTML = "<span></span><b></b>";
      row.querySelector("span").textContent = line.label;
      row.querySelector("b").textContent = Sim.money(line.amount);
      box.appendChild(row);
    });
    if (state.lastPay) {
      const stub = document.createElement("p");
      stub.className = "note";
      stub.dataset.testid = "pay-stub";
      stub.textContent = "Last paycheck: " + state.lastPay.hours + " hours at " + Sim.money(state.lastPay.wage) + ", tax " + Sim.money(state.lastPay.tax) + ", take-home " + Sim.money(state.lastPay.net) + ".";
      box.appendChild(stub);
    }
    const list = document.createElement("ol");
    list.className = "ledger";
    state.ledger.slice(0, 8).forEach((item) => {
      const li = document.createElement("li");
      li.textContent = item.text;
      list.appendChild(li);
    });
    box.appendChild(list);
    return box;
  }

  function homePanel(state, act) {
    const home = Sim.housingOf(state);
    const wrap = document.createElement("div");
    wrap.className = "stack";
    wrap.appendChild(el("<p>You live at <b>" + home.name + "</b>. Sleep here to move the day forward. Weeks end on Sunday night, and every 4 weeks a new month begins.</p>"));
    if (state.hungry) wrap.appendChild(el('<p class="warn">The cupboard is empty. Buy food at the Corner Market before you work.</p>'));
    else wrap.appendChild(el('<p class="note">Food on hand: about ' + state.foodWeeks + " week" + (state.foodWeeks === 1 ? "" : "s") + ".</p>"));
    wrap.appendChild(button("Sleep until morning", "Advance one day. Sunday night closes the week.", () => act("sleep"), "sleep"));
    wrap.appendChild(button("Pay this month's bills", Sim.money(Sim.billTotalDue(state)) + " due if unpaid.", () => act("payBills"), "pay-bills"));
    wrap.appendChild(button("Open money details", "Cash, savings, debt, and monthly costs.", () => act("money"), "home-money"));
    if (state.month >= 3 && !state.hasChild) {
      wrap.appendChild(button(
        "Welcome a child",
        "Adds " + Sim.money(Sim.modeOf(state).childCost) + " a month for care. This is a real household cost.",
        () => act("child"),
        "welcome-child"
      ));
    }
    Data.HOUSING[state.mode].forEach((option) => {
      if (option.id === state.housingId) return;
      wrap.appendChild(button(
        "Move to " + option.name,
        option.blurb + (option.moveIn ? " Move-in costs " + Sim.money(option.moveIn) + "." : ""),
        () => act("house", option.id),
        "move-" + option.id
      ));
    });
    return wrap;
  }

  function jobPanel(state, placeId, act) {
    const wrap = document.createElement("div");
    wrap.className = "stack";
    const jobs = Data.JOBS[state.mode].filter((j) => j.place === placeId || (placeId === "hall" && j.id === "paper"));
    const current = Sim.jobOf(state);
    if (current) wrap.appendChild(el("<p>Current job: <b>" + current.name + "</b>, " + state.hours + "-time, " + state.shiftsThisWeek + "/" + Sim.maxShifts(state) + " shifts this week.</p>"));
    else wrap.appendChild(el("<p>You do not have a job yet. Pick one you can do today, or train at school for better pay.</p>"));
    wrap.appendChild(button("Work part-time", "Up to 3 shifts each week.", () => act("hours", "part"), "hours-part"));
    wrap.appendChild(button("Work full-time", "Up to 5 shifts each week. More pay, fewer free days.", () => act("hours", "full"), "hours-full"));
    jobs.forEach((job) => {
      const locked = job.need && !state.skills.includes(job.need);
      wrap.appendChild(button(
        (state.jobId === job.id ? "Keep " : "Take ") + job.name,
        locked ? "Locked until training is done. " + job.blurb : job.blurb + " Pays " + Sim.money(job.wage) + "/hour, " + job.shiftHours + " hours a shift.",
        () => act("job", job.id),
        "job-" + job.id
      ));
    });
    if (current && (current.place === placeId || (placeId === "hall" && current.id === "paper"))) {
      const gross = current.wage * current.shiftHours;
      const tax = Math.round(gross * Sim.modeOf(state).taxRate);
      wrap.appendChild(button(
        "Work a shift",
        "Take-home about " + Sim.money(gross - tax) + " after tax. One shift a day.",
        () => act("work"),
        "work-shift"
      ));
    }
    return wrap;
  }

  function schoolPanel(state, act) {
    const wrap = document.createElement("div");
    wrap.className = "stack";
    wrap.appendChild(el("<p>Maple School sells short courses. Training costs money now and can raise pay later.</p>"));
    if (state.courseId) {
      const course = Sim.modeOf(state).courses[state.courseId];
      wrap.appendChild(el('<p class="note">Studying ' + course.name + ": " + state.courseSessions + "/" + course.sessions + " sessions.</p>"));
      wrap.appendChild(button("Study today", "One session a day.", () => act("study"), "study"));
    }
    Sim.courseList(state).forEach((course) => {
      const done = state.skills.includes(course.unlocks);
      wrap.appendChild(button(
        done ? course.name + " finished" : "Enroll: " + course.name,
        done ? "This training is done." : Sim.money(course.cost) + " and " + course.sessions + " study visits.",
        () => act("course", course.id),
        "course-" + course.id
      ));
    });
    return wrap;
  }

  function bankPanel(state, act) {
    const wrap = document.createElement("div");
    wrap.className = "stack";
    wrap.appendChild(renderMoney(state));
    wrap.appendChild(button("Pay this month's bills", Sim.money(Sim.billTotalDue(state)) + " due.", () => act("payBills"), "bank-pay-bills"));
    if (!state.creditOpen) {
      wrap.appendChild(button(
        "Open a credit card",
        "Limit " + Sim.money(state.creditLimit) + ". Interest is " + Math.round(state.apr * 100) + "% a year if you carry a balance.",
        () => act("openCredit"),
        "open-credit"
      ));
    } else {
      const min = Sim.minimumPayment(state);
      if (state.creditBalance > 0) {
        wrap.appendChild(button("Pay card minimum", Sim.money(min), () => act("payCard", min), "pay-min"));
        wrap.appendChild(button("Pay off the whole card", Sim.money(state.creditBalance), () => act("payCard", state.creditBalance), "pay-card-full"));
      } else {
        wrap.appendChild(el('<p class="note">The card balance is $0. Nothing to pay right now.</p>'));
      }
      const custom = el('<label>Pay another amount <input id="card-amount" data-testid="card-amount" type="number" min="1" value="20" /></label>');
      wrap.appendChild(custom);
      wrap.appendChild(button("Pay that card amount", "Uses cash. Lowers debt.", () => {
        const input = document.getElementById("card-amount");
        act("payCard", input ? input.value : 20);
      }, "pay-card-custom"));
    }
    wrap.appendChild(el('<label>Savings amount <input id="save-amount" data-testid="save-amount" type="number" min="1" value="20" /></label>'));
    wrap.appendChild(button("Move cash to savings", "Savings are for later, and they earn a little.", () => {
      const input = document.getElementById("save-amount");
      act("save", input ? input.value : 20);
    }, "save-cash"));
    wrap.appendChild(button("Move savings to cash", "Use savings when a bill is due.", () => {
      const input = document.getElementById("save-amount");
      act("unsave", input ? input.value : 20);
    }, "withdraw-savings"));
    return wrap;
  }

  function storePanel(state, act) {
    const mode = Sim.modeOf(state);
    const wrap = document.createElement("div");
    wrap.className = "stack";
    wrap.appendChild(el("<p>A week of groceries costs " + Sim.money(mode.foodWeek) + ". A snack is " + Sim.money(mode.snack) + " and does not replace groceries.</p>"));
    wrap.appendChild(el("<p>Pay for groceries</p>"));
    wrap.appendChild(payButtons(state, (method) => act("food", method)));
    wrap.appendChild(el("<p>Buy a snack</p>"));
    wrap.appendChild(payButtons(state, (method) => act("snack", method)));
    const jobs = jobPanel(state, "market", act);
    wrap.appendChild(jobs);
    return wrap;
  }

  function clinicPanel(state, act) {
    const mode = Sim.modeOf(state);
    const wrap = document.createElement("div");
    wrap.className = "stack";
    wrap.appendChild(el("<p>Insurance is a monthly cost that protects you from a bigger surprise bill.</p>"));
    wrap.appendChild(button(
      state.healthInsured ? "Drop health insurance" : "Buy health insurance",
      Sim.money(mode.healthInsurance) + " each month.",
      () => act("insure", { kind: "health", on: !state.healthInsured }),
      "toggle-health"
    ));
    wrap.appendChild(button(
      state.carInsured ? "Drop car insurance" : "Buy car insurance",
      state.notices.includes("owns-car") ? Sim.money(mode.carInsurance) + " each month." : "Buy a car first.",
      () => act("insure", { kind: "car", on: !state.carInsured }),
      "toggle-car-ins"
    ));
    return wrap;
  }

  function lotPanel(state, act) {
    const mode = Sim.modeOf(state);
    const wrap = document.createElement("div");
    wrap.className = "stack";
    wrap.appendChild(el("<p>Getting around has a price. Walking is free. A bus pass is monthly. A car adds payment, gas, and insurance.</p>"));
    wrap.appendChild(button("Walk", "No fare.", () => act("transit", "walk"), "transit-walk"));
    if (state.mode === "easy") {
      wrap.appendChild(button(state.ownsBike ? "Ride the bike" : "Buy a used bike", Sim.money(mode.bikePrice) + " once.", () => act("transit", "bike"), "transit-bike"));
    }
    wrap.appendChild(button("Use the bus", Sim.money(mode.busPass) + " a month.", () => act("transit", "bus"), "transit-bus"));
    if (!state.notices.includes("owns-car")) {
      wrap.appendChild(button("Buy a used car with cash", Sim.money(mode.carPrice) + ".", () => act("car", "cash"), "car-cash"));
      wrap.appendChild(button("Finance a used car", Sim.money(mode.carDown) + " down, then " + Sim.money(mode.carPayment) + " a month. The rest is debt.", () => act("car", "loan"), "car-loan"));
    } else {
      wrap.appendChild(button("Drive the car", "Loan left: " + Sim.money(state.carLoan) + ".", () => act("transit", "car"), "transit-car"));
    }
    return wrap;
  }

  function hallPanel(state, act) {
    const wrap = document.createElement("div");
    wrap.className = "stack";
    const mode = Sim.modeOf(state);
    const report = Sim.checkInReport(state);
    wrap.appendChild(el("<p>Goal: reach the month " + mode.monthsToCheckIn + " check-in with a home, a way to earn, bills in hand, and some savings.</p>"));
    wrap.appendChild(el("<p>Months finished: " + state.monthsFinished + " of " + mode.monthsToCheckIn + ". Current standing: " + report.passed + " of " + report.goals.length + ".</p>"));
    report.goals.forEach((g) => {
      wrap.appendChild(el("<div class='bill-row'><span>" + g.label + "</span><b>" + (g.pass ? "Yes" : "Not yet") + "</b></div>"));
    });
    if (state.mode === "easy") wrap.appendChild(jobPanel(state, "hall", act));
    if (Sim.checkInReady(state)) {
      wrap.appendChild(button("Open the life check-in", "See how this stretch of life went.", () => act("checkin"), "open-checkin"));
    }
    return wrap;
  }

  function panelFor(placeId, state, act) {
    const home = Sim.housingOf(state);
    if (home && home.building === placeId) return { kicker: "Home", title: home.name, body: homePanel(state, act) };
    if (placeId === "school") return { kicker: "School", title: "Maple School", body: schoolPanel(state, act) };
    if (placeId === "bank") return { kicker: "Bank", title: "Maple Bank", body: bankPanel(state, act) };
    if (placeId === "market") return { kicker: "Store", title: "Corner Market", body: storePanel(state, act) };
    if (placeId === "cafe" || placeId === "office") return { kicker: "Work", title: Data.PLACES[placeId].name, body: jobPanel(state, placeId, act) };
    if (placeId === "clinic") return { kicker: "Insurance", title: "Health Desk", body: clinicPanel(state, act) };
    if (placeId === "lot") return { kicker: "Getting around", title: "Transit & Motors", body: lotPanel(state, act) };
    if (placeId === "hall") return { kicker: "Town", title: "Town Hall", body: hallPanel(state, act) };
    if (["family", "room", "studio", "apartment", "house", "hostel"].includes(placeId)) {
      const wrap = document.createElement("div");
      wrap.className = "stack";
      const option = Data.HOUSING[state.mode].find((h) => h.building === placeId);
      if (!option) {
        wrap.appendChild(el("<p>This home is not part of your current life stage. Try the homes marked for this mode.</p>"));
      } else {
        wrap.appendChild(el("<p>" + option.blurb + "</p>"));
        wrap.appendChild(button("Move here", option.moveIn ? "Move-in " + Sim.money(option.moveIn) : "No move-in fee", () => act("house", option.id), "move-here"));
      }
      return { kicker: "Housing", title: Data.PLACES[placeId].name, body: wrap };
    }
    return { kicker: "Town", title: "Maple Street", body: el("<p>Nothing to do here.</p>") };
  }

  root.MapleUI = { panelFor, renderMoney };
})(typeof window !== "undefined" ? window : globalThis);
