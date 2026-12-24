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

  function payButtons(state, onPay, testid) {
    const row = document.createElement("div");
    row.className = "row-actions";
    const cash = document.createElement("button");
    cash.type = "button";
    cash.textContent = "Pay with cash";
    cash.dataset.testid = testid || "pay-cash";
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

  function renderMoney(state, quotes) {
    const costs = Sim.monthlyCosts(state);
    const port = Sim.portfolioValue(state, quotes);
    const box = document.createElement("div");
    box.className = "stack";
    box.innerHTML =
      '<div class="money-grid">' +
      "<div>Cash<br><b data-testid='money-cash'>" + Sim.money(state.cash) + "</b></div>" +
      "<div>Savings<br><b data-testid='money-savings'>" + Sim.money(state.savings) + "</b></div>" +
      "<div>Debt<br><b data-testid='money-debt'>" + Sim.money(Sim.debtOf(state)) + "</b></div>" +
      "<div>Investments<br><b data-testid='money-invest'>" + (port.missing ? "Quote needed" : Sim.money(port.value)) + "</b></div>" +
      "<div>Age<br><b>" + state.age + " · " + state.stage + "</b></div>" +
      "<div>Month costs<br><b data-testid='money-costs'>" + Sim.money(costs.total) + "</b></div>" +
      "</div>";
    costs.lines.forEach((line) => {
      const row = document.createElement("div");
      row.className = "bill-row";
      row.innerHTML = "<span></span><b></b>";
      row.querySelector("span").textContent = line.label;
      row.querySelector("b").textContent = Sim.money(line.amount);
      box.appendChild(row);
    });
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
    wrap.appendChild(el("<p>You are <b>" + state.age + "</b>, in your <b>" + state.stage + "</b> years. You live at " + home.name + ".</p>"));
    if (state.hungry) wrap.appendChild(el('<p class="warn">No food at home. Buy groceries at the Corner Market.</p>'));
    else wrap.appendChild(el('<p class="note">Food on hand: ' + state.foodDays + " day" + (state.foodDays === 1 ? "" : "s") + ".</p>"));
    wrap.appendChild(el('<p class="note">Energy: ' + Math.round(state.energy == null ? 100 : state.energy) + ". Walking across town uses a lot of it. Rest here, or sleep to refill.</p>"));
    if (state.hasChild) wrap.appendChild(el('<p class="note">A child is part of this household. Care costs ' + Sim.money(Sim.modeOf(state).childCost) + ' a month, and one weekly shift is set aside.</p>'));
    if (state.stage === "child") {
      wrap.appendChild(button("Do today's chores", "Earn " + Sim.money(Sim.modeOf(state).allowance) + " allowance.", () => act("chores"), "do-chores"));
    }
    if (state.stage !== "adult") {
      wrap.appendChild(button("Grow up", state.stage === "child" ? "Needs 5 school days and 2 chore days." : "Needs school days and teen effort.", () => act("grow"), "grow-up"));
    }
    wrap.appendChild(button("Rest a while", "Get back 40 energy. The day does not change.", () => act("rest"), "rest-home"));
    wrap.appendChild(button("Sleep until morning", "Advance one day and refill energy.", () => act("sleep"), "sleep"));
    if (state.stage === "adult") wrap.appendChild(button("Pay this month's bills", Sim.money(Sim.billTotalDue(state)) + " due.", () => act("payBills"), "pay-bills"));
    if (state.stage === "adult" && !state.hasChild) {
      wrap.appendChild(button("Have a child", "Optional. Adds " + Sim.money(Sim.modeOf(state).childCost) + " a month and uses one work shift each week. You can keep playing without this.", () => act("child"), "welcome-child"));
    }
    wrap.appendChild(button("Open money details", "Cash, savings, debt, and investments.", () => act("money"), "home-money"));
    return wrap;
  }

  function schoolPanel(state, placeId, act) {
    const wrap = document.createElement("div");
    wrap.className = "stack";
    if (placeId === "elementary") {
      wrap.appendChild(el("<p>Maple Elementary is for childhood. Attend on weekdays. School days: " + state.schoolDays + ".</p>"));
      if (state.stage !== "child") wrap.appendChild(el('<p class="note">You have finished elementary school.</p>'));
      else wrap.appendChild(button("Attend school today", "A weekday school day.", () => act("school"), "attend-school"));
    } else {
      wrap.appendChild(el("<p>Maple High is for teen and adult learning. School days so far: " + state.schoolDays + ".</p>"));
      if (state.stage === "child") wrap.appendChild(el('<p class="warn">High school opens when you turn 14.</p>'));
      if (state.stage === "teen") wrap.appendChild(button("Attend high school today", "Teen school day.", () => act("school"), "attend-school"));
      if (state.courseId) wrap.appendChild(button("Study today", "One session a day.", () => act("study"), "study"));
      Object.values(Sim.modeOf(state).courses).forEach((course) => {
        wrap.appendChild(button("Enroll: " + course.name, Sim.money(course.cost) + ", " + course.sessions + " visits. Opens at " + course.stage + ".", () => act("course", course.id), "course-" + course.id));
      });
    }
    return wrap;
  }

  function jobsPanel(state, act) {
    const wrap = document.createElement("div");
    wrap.className = "stack";
    wrap.appendChild(el("<p>Pick a career, then a job. Each card shows pay, training, and what a month of that pay can cover.</p>"));
    if (state.stage === "child") wrap.appendChild(el('<p class="warn">Come back as a teen to take a job. Childhood money comes from chores.</p>'));
    wrap.appendChild(button("Part-time hours", "Fewer shifts each week, less pay, more free days.", () => act("hours", "part"), "hours-part"));
    wrap.appendChild(button("Full-time hours", "More shifts and more pay. Harder to fit with school or a child.", () => act("hours", "full"), "hours-full"));
    const shifts = Math.max(1, Sim.maxShifts(state) || 3);
    Data.CAREERS.forEach((career) => {
      wrap.appendChild(el("<p><b>" + career.name + ".</b> " + career.blurb + "</p>"));
      Data.JOBS[state.mode].filter((job) => job.career === career.id).forEach((job) => {
        const weekPay = job.wage * job.shiftHours * shifts;
        const monthPay = weekPay * 4;
        const homeFood = Data.FOODS[state.mode].find((f) => f.id === "home").price[state.stage === "child" ? "teen" : state.stage] * 4;
        const rent = Data.HOUSING[state.mode].find((h) => h.id === "cottage").monthly;
        const card = el('<div class="choice-card"></div>');
        card.appendChild(el("<b>" + job.name + "</b>"));
        card.appendChild(el("<span class='chip'>" + Sim.money(job.wage) + "/hour · about " + Sim.money(monthPay) + "/month</span>"));
        card.appendChild(el("<small>" + job.training + " Shift: " + job.shiftHours + " hours, before tax. Cottage rent is " + Sim.money(rent) + ". Home-cooked food for a month is about " + Sim.money(homeFood) + ".</small>"));
        card.appendChild(button((state.jobId === job.id ? "Keep this job" : "Take this job"), job.blurb, () => act("job", job.id), "job-" + job.id));
        wrap.appendChild(card);
      });
    });
    return wrap;
  }

  function workplacePanel(state, placeId, act) {
    const wrap = document.createElement("div");
    wrap.className = "stack";
    const job = Sim.jobOf(state);
    if (placeId !== "market" || (job && job.place === "market")) {
      wrap.appendChild(el("<p>Find jobs at the Job Board, then come here to work a shift.</p>"));
      if (job && job.place === placeId) {
        wrap.appendChild(button("Work a shift", job.name + ", " + job.shiftHours + " hours. Pays " + Sim.money(job.wage) + " an hour.", () => act("work"), "work-shift"));
      } else {
        wrap.appendChild(el('<p class="note">You are not hired here yet.</p>'));
      }
    }
    if (placeId === "clinic") {
      wrap.appendChild(button(state.healthInsured ? "Drop health insurance" : "Buy health insurance", Sim.money(Sim.modeOf(state).healthInsurance) + " a month. It is a cost that can prevent a bigger bill.", () => act("insure", { kind: "health", on: !state.healthInsured }), "toggle-health"));
    }
    if (placeId === "market") {
      wrap.appendChild(el("<p>Choose what to eat. Price and how long it lasts are different. Home cooking is cheapest. Takeout costs more and runs out sooner. A snack is not a meal.</p>"));
      Data.FOODS[state.mode].forEach((food) => {
        const price = food.price[state.stage];
        const card = el('<div class="choice-card"></div>');
        card.appendChild(el("<b>" + food.name + "</b>"));
        card.appendChild(el("<span class='chip'>" + Sim.money(price) + " · " + (food.days ? food.days + " days" : "not a meal") + "</span>"));
        card.appendChild(el("<small>" + food.effect + "</small>"));
        card.appendChild(payButtons(state, (method) => act("meal", { foodId: food.id, method }), "food-" + food.id));
        wrap.appendChild(card);
      });
    }
    return wrap;
  }

  function bankPanel(state, act, quotes) {
    const wrap = document.createElement("div");
    wrap.className = "stack";
    wrap.appendChild(renderMoney(state, quotes));
    if (state.stage === "adult") wrap.appendChild(button("Pay bills", Sim.money(Sim.billTotalDue(state)), () => act("payBills"), "bank-pay-bills"));
    if (state.stage === "adult" && !state.creditOpen) {
      wrap.appendChild(button("Open a credit card", "Limit " + Sim.money(state.creditLimit) + ". Interest if you carry a balance.", () => act("openCredit"), "open-credit"));
    }
    if (state.creditOpen && state.creditBalance > 0) {
      wrap.appendChild(button("Pay off the card", Sim.money(state.creditBalance), () => act("payCard", state.creditBalance), "pay-card-full"));
    }
    wrap.appendChild(el('<label>Amount <input id="save-amount" data-testid="save-amount" type="number" min="1" value="5" /></label>'));
    wrap.appendChild(button("Save", "Move cash to savings.", () => act("save", document.getElementById("save-amount").value), "save-cash"));
    wrap.appendChild(button("Withdraw savings", "Move savings back to cash.", () => act("unsave", document.getElementById("save-amount").value), "withdraw-savings"));
    return wrap;
  }

  function housingPanel(state, act) {
    const wrap = document.createElement("div");
    wrap.className = "stack";
    wrap.appendChild(el("<p>The Housing Office lists places to rent or buy. Building happens at the Builder Yard. These choices open at 18.</p>"));
    if (state.stage !== "adult") wrap.appendChild(el('<p class="warn">You can look now. You can sign when you are an adult.</p>'));
    Data.HOUSING[state.mode].forEach((home) => {
      if (home.kind === "built") return;
      const price = home.kind === "buy" ? "Price " + Sim.money(home.price) : home.kind === "rent" ? "Rent " + Sim.money(home.monthly) + " a month" : "Family home";
      wrap.appendChild(button(home.name, home.blurb + " " + price, () => act("house", home.id), "house-" + home.id));
    });
    return wrap;
  }

  function builderPanel(state, act) {
    const home = Data.HOUSING[state.mode].find((h) => h.id === "built");
    const wrap = document.createElement("div");
    wrap.className = "stack";
    wrap.appendChild(el("<p>The Builder Yard can put a small house on the empty lot. Cost: " + Sim.money(home.price) + ". After that you pay upkeep, not rent.</p>"));
    wrap.appendChild(button("Build a house", state.stage === "adult" ? "Pay for materials and move in." : "Available at 18.", () => act("build"), "build-house"));
    return wrap;
  }

  function brokerPanel(state, act, quoteState) {
    const wrap = document.createElement("div");
    wrap.className = "stack";
    wrap.appendChild(el("<p>Pick a company and buy or sell with your cash. Prices come from a public market quote. The game does not invent a price.</p>"));
    if (state.stage === "child") wrap.appendChild(el('<p class="warn">You can watch prices as a child. Buying opens at 14.</p>'));
    const status = document.createElement("p");
    status.dataset.testid = "quote-status";
    if (!quoteState || quoteState.loading) status.textContent = "Fetching quotes…";
    else if (!quoteState.ok) status.className = "warn", status.textContent = quoteState.error || "Quotes unavailable. Trading is paused.";
    else status.className = "note", status.textContent = "Quotes from " + quoteState.source + ". Each row says Live or Delayed.";
    wrap.appendChild(status);
    wrap.appendChild(button("Refresh quotes", "Ask the market source again.", () => act("quotes"), "refresh-quotes"));
    Data.STOCKS.forEach((stock) => {
      const quote = quoteState && quoteState.quotes && quoteState.quotes[stock.symbol];
      const row = document.createElement("div");
      row.className = "quote-row";
      row.dataset.testid = "quote-" + stock.symbol;
      const shares = state.holdings[stock.symbol] || 0;
      if (quote && quote.ok) {
        row.innerHTML = "<strong></strong><span></span><small></small>";
        row.querySelector("strong").textContent = quote.name + " (" + stock.symbol + ")";
        row.querySelector("span").textContent = Sim.money(quote.price) + " · " + quote.timing + (quote.changePct ? " · " + quote.changePct : "");
        row.querySelector("small").textContent = (quote.quoteTime ? quote.quoteTime + " · " : "") + "You own " + shares.toFixed(4) + " shares";
      } else {
        row.innerHTML = "<strong></strong><span class='warn'></span>";
        row.querySelector("strong").textContent = stock.name + " (" + stock.symbol + ")";
        row.querySelector("span").textContent = (quote && quote.error) || "Quote unavailable. No price shown.";
      }
      wrap.appendChild(row);
    });
    wrap.appendChild(el('<label>Ticker <input id="trade-symbol" data-testid="trade-symbol" value="AAPL" /></label>'));
    wrap.appendChild(el('<label>Dollars <input id="trade-amount" data-testid="trade-amount" type="number" min="1" value="10" /></label>'));
    wrap.appendChild(button("Buy with cash", "Uses the latest real quote. Fractional shares are allowed.", () => act("buyStock", { symbol: document.getElementById("trade-symbol").value, amount: document.getElementById("trade-amount").value }), "buy-stock"));
    wrap.appendChild(button("Sell", "Sells up to that dollar value at the latest quote.", () => act("sellStock", { symbol: document.getElementById("trade-symbol").value, amount: document.getElementById("trade-amount").value }), "sell-stock"));
    return wrap;
  }

  function clinicPanel(state, act) {
    const wrap = document.createElement("div");
    wrap.className = "stack";
    wrap.appendChild(button(state.healthInsured ? "Drop health insurance" : "Buy health insurance", Sim.money(Sim.modeOf(state).healthInsurance) + " a month.", () => act("insure", { kind: "health", on: !state.healthInsured }), "toggle-health"));
    return wrap;
  }

  function routeLine(fromId, toId, label) {
    const Town = root.MapleTown;
    if (!Town) return "";
    const from = Town.BUILDINGS.find((b) => b.id === fromId);
    const to = Town.BUILDINGS.find((b) => b.id === toId);
    if (!from || !to) return "";
    const a = Town.doorOf(from);
    const b = Town.doorOf(to);
    const pixels = Math.hypot(a.x - b.x, a.y - b.y);
    const walk = Sim.travelEstimate(pixels, "walk");
    const bike = Sim.travelEstimate(pixels, "bike");
    const bus = Sim.travelEstimate(pixels, "bus");
    const car = Sim.travelEstimate(pixels, "car");
    return label + ": walk " + walk.minutes + " min and " + Math.round(walk.energy) + " energy; bike " + bike.minutes + " min / " + Math.round(bike.energy) + " energy; bus " + bus.minutes + " min / " + Math.round(bus.energy) + " energy; car " + car.minutes + " min / " + Math.round(car.energy) + " energy.";
  }

  function transitPanel(state, act) {
    const mode = Sim.modeOf(state);
    const wrap = document.createElement("div");
    wrap.className = "stack";
    wrap.appendChild(el("<p>The town is large. Walking is free, but it is slow and tiring. A bike, bus, or car saves time and energy getting to school, work, the store, and far places.</p>"));
    wrap.appendChild(el('<p class="note" data-testid="travel-compare">' + routeLine("family", "elementary", "Home to Maple Elementary") + "</p>"));
    wrap.appendChild(el('<p class="note">' + routeLine("family", "market", "Home to Corner Market") + "</p>"));
    wrap.appendChild(el('<p class="note">' + routeLine("family", "office", "Home to Town Office") + "</p>"));
    wrap.appendChild(el('<p class="note">' + routeLine("family", "transit", "Home to Transit Stop") + "</p>"));
    wrap.appendChild(button("Walk", "Free. Slowest, and it uses the most energy.", () => act("transit", "walk"), "transit-walk"));
    if (state.mode === "easy") wrap.appendChild(button(state.ownsBike ? "Ride bike" : "Buy used bike", Sim.money(mode.bikePrice) + " once. No monthly fare. Faster than walking.", () => act("transit", "bike"), "transit-bike"));
    wrap.appendChild(button("Bus pass", Sim.money(mode.busPass) + " a month. Faster than walking, cheaper than owning a car.", () => act("transit", "bus"), "transit-bus"));
    Data.CARS[state.mode].forEach((car) => {
      const monthly = car.payment + car.gas + car.insurance;
      const card = el('<div class="choice-card"></div>');
      card.appendChild(el("<b>" + car.name + "</b>"));
      card.appendChild(el("<span class='chip'>Cash " + Sim.money(car.price) + " · about " + Sim.money(monthly) + "/month financed and insured</span>"));
      card.appendChild(el("<small>" + car.blurb + " Loan: " + Sim.money(car.down) + " down, then " + Sim.money(car.payment) + " a month for " + car.months + " months. Gas " + Sim.money(car.gas) + ". Insurance " + Sim.money(car.insurance) + ".</small>"));
      if (state.stage === "adult" && !state.notices.includes("owns-car")) {
        card.appendChild(button("Buy with cash", Sim.money(car.price), () => act("car", { id: car.id, how: "cash" }), "car-cash-" + car.id));
        card.appendChild(button("Finance", Sim.money(car.down) + " down.", () => act("car", { id: car.id, how: "loan" }), "car-loan-" + car.id));
      }
      wrap.appendChild(card);
    });
    if (state.notices.includes("owns-car")) {
      const car = Sim.carOf(state);
      wrap.appendChild(el('<p class="note">You drive a ' + (car ? car.name : "car") + ". Gas is " + Sim.money(car ? car.gas : 0) + " a month. Insurance is " + Sim.money(car ? car.insurance : 0) + " a month if you turn it on.</p>"));
      wrap.appendChild(button(state.carInsured ? "Drop car insurance" : "Buy car insurance", "A monthly cost tied to this car.", () => act("insure", { kind: "car", on: !state.carInsured }), "toggle-car-ins"));
    }
    if (state.stage !== "adult") wrap.appendChild(el('<p class="warn">You can compare cars now. Buying opens at 18.</p>'));
    return wrap;
  }

  function travelPanel(state, act) {
    const wrap = document.createElement("div");
    wrap.className = "stack";
    const costs = Sim.monthlyCosts(state);
    wrap.appendChild(el("<p>Pick a vacation, or skip it. Each trip shows the price, whether it uses walking, a bike, the bus, or a car, and how that spend sits against bills and savings.</p>"));
    wrap.appendChild(el('<p class="note" data-testid="vacation-budget">Cash ' + Sim.money(state.cash) + ". Savings " + Sim.money(state.savings) + ". This month's costs " + Sim.money(costs.total) + ". A vacation spends cash now. Bills and savings stay on the money screen.</p>"));
    wrap.appendChild(button("Skip vacation", "Stay home. Cash and the calendar do not change.", () => act("skipVacation"), "skip-vacation"));
    (Data.VACATIONS[state.mode] || []).forEach((trip) => {
      const card = el('<div class="choice-card"></div>');
      card.appendChild(el("<b>" + trip.name + "</b>"));
      card.appendChild(el("<span class='chip'>" + trip.days + " day" + (trip.days === 1 ? "" : "s") + "</span>"));
      card.appendChild(el("<small>" + trip.blurb + "</small>"));
      Object.keys(trip.options).forEach((travel) => {
        const option = trip.options[travel];
        const left = Sim.money(Math.max(0, state.cash - option.price));
        const ride = travel === "walk" ? "walking" : travel === "bike" ? "a bike" : travel === "bus" ? "the bus" : "a car";
        card.appendChild(button(
          "Go by " + ride + " · " + Sim.money(option.price),
          option.note + " After this, cash would be about " + left + ". Savings stay " + Sim.money(state.savings) + ". Month costs stay " + Sim.money(costs.total) + ".",
          () => act("vacation", { id: trip.id, travel: travel }),
          "vacation-" + trip.id + "-" + travel
        ));
      });
      wrap.appendChild(card);
    });
    return wrap;
  }

  function hallPanel(state, act, quotes) {
    const wrap = document.createElement("div");
    wrap.className = "stack";
    const report = Sim.checkInReport(state, quotes);
    wrap.appendChild(el("<p>Age " + state.age + ", " + state.stage + ". Goal: grow up, learn, earn, save, and choose investments.</p>"));
    report.goals.forEach((g) => wrap.appendChild(el("<div class='bill-row'><span>" + g.label + "</span><b>" + (g.pass ? "Yes" : "Not yet") + "</b></div>")));
    wrap.appendChild(button("Open life check-in", "See how this life is going.", () => act("checkin"), "open-checkin"));
    return wrap;
  }

  function panelFor(placeId, state, act, quotes, quoteState) {
    const home = Sim.housingOf(state);
    if (home && home.building === placeId) return { kicker: "Home", title: home.name, body: homePanel(state, act) };
    if (placeId === "family" || placeId === "cottage" || placeId === "oak" || placeId === "built") {
      const wrap = document.createElement("div");
      wrap.className = "stack";
      wrap.appendChild(el("<p>Housing choices are made at the Housing Office or the Builder Yard.</p>"));
      return { kicker: "Home", title: Data.PLACES[placeId].name, body: wrap };
    }
    if (placeId === "elementary" || placeId === "highschool") return { kicker: "School", title: Data.PLACES[placeId].name, body: schoolPanel(state, placeId, act) };
    if (placeId === "jobs") return { kicker: "Work", title: "Job Board", body: jobsPanel(state, act) };
    if (placeId === "cafe" || placeId === "market" || placeId === "office" || placeId === "clinic") return { kicker: placeId === "market" ? "Store" : "Work", title: Data.PLACES[placeId].name, body: workplacePanel(state, placeId, act) };
    if (placeId === "bank") return { kicker: "Bank", title: "Maple Bank", body: bankPanel(state, act, quotes) };
    if (placeId === "housing") return { kicker: "Housing", title: "Housing Office", body: housingPanel(state, act) };
    if (placeId === "lotdev") return { kicker: "Build", title: "Builder Yard", body: builderPanel(state, act) };
    if (placeId === "broker") return { kicker: "Invest", title: "Maple Brokerage", body: brokerPanel(state, act, quoteState) };
    if (placeId === "clinic") return { kicker: "Health", title: "Health Desk", body: clinicPanel(state, act) };
    if (placeId === "transit") return { kicker: "Travel", title: "Transit Stop", body: transitPanel(state, act) };
    if (placeId === "travel") return { kicker: "Vacation", title: "Travel Desk", body: travelPanel(state, act) };
    if (placeId === "hall") return { kicker: "Town", title: "Town Hall", body: hallPanel(state, act, quotes) };
    return { kicker: "Town", title: "Maple Street", body: el("<p>Nothing to do here.</p>") };
  }

  root.MapleUI = { panelFor, renderMoney };
})(typeof window !== "undefined" ? window : globalThis);
