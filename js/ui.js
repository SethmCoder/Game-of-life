(function (root) {
  const Sim = root.SeattleSim;
  const Data = root.SeattleData;

  function el(html) {
    const wrap = document.createElement("div");
    wrap.innerHTML = html.trim();
    return wrap.firstElementChild;
  }

  function button(label, testid, onClick, ghost) {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.textContent = label;
    if (testid) btn.setAttribute("data-testid", testid);
    if (ghost) btn.className = "ghost";
    btn.addEventListener("click", onClick);
    return btn;
  }

  function renderPlan(state, handlers) {
    const body = document.createDocumentFragment();
    const summary = Sim.planSummary(state);
    body.appendChild(el("<p class='muted'>As a kid you plan. Later you make these choices, and you can still change them.</p>"));
    if (state.stage !== "adult") body.appendChild(button("Grow up", "plan-grow-up", handlers.grow));
    body.appendChild(el("<div class='choice'><strong>Current plan</strong><span>Stock: " + summary.stock + " · " + Sim.money(summary.stockAmount) + "</span><span>Car: " + summary.car + "</span><span>Home: " + summary.housing + "</span><span>Job: " + summary.job + "</span><span>Food: " + summary.food + "</span><span>School: " + summary.school + "</span><span>Family: " + summary.kids + "</span></div>"));

    body.appendChild(el("<h3>Stocks to buy later</h3>"));
    Data.STOCKS.forEach((stock) => {
      const card = el("<div class='choice" + (state.plans.stock === stock.symbol ? " planned" : "") + "'><strong>" + stock.symbol + "</strong><span class='muted'>" + stock.name + "</span></div>");
      card.appendChild(button(state.plans.stock === stock.symbol ? "Planned" : "Plan this stock", "plan-stock-" + stock.symbol, () => handlers.plan("stock", stock.symbol)));
      body.appendChild(card);
    });
    const amountRow = el("<div class='choice'><strong>First stock amount</strong><span class='muted'>Kid-scale dollars. The share count will follow the real quoted price.</span></div>");
    const amount = document.createElement("input");
    amount.type = "number";
    amount.min = "5";
    amount.value = String(state.plans.stockAmount || 10);
    amount.setAttribute("data-testid", "plan-stock-amount");
    amountRow.appendChild(amount);
    amountRow.appendChild(button("Save amount", "plan-stock-amount-save", () => handlers.plan("stockAmount", amount.value)));
    body.appendChild(amountRow);

    body.appendChild(el("<h3>Car later</h3>"));
    Data.CARS[state.mode].forEach((car) => {
      const card = el("<div class='choice" + (state.plans.car === car.id ? " planned" : "") + "'><strong>" + car.name + "</strong><span class='muted'>" + car.blurb + "</span><span>Cash " + Sim.money(car.price) + " · down " + Sim.money(car.down) + " · payment " + Sim.money(car.payment) + "</span></div>");
      card.appendChild(button("Plan this car", "plan-car-" + car.id, () => handlers.plan("car", car.id)));
      body.appendChild(card);
    });

    body.appendChild(el("<h3>Housing later</h3>"));
    Data.HOUSING[state.mode].filter((h) => h.id !== "family").forEach((home) => {
      const card = el("<div class='choice" + (state.plans.housing === home.id ? " planned" : "") + "'><strong>" + home.name + "</strong><span class='muted'>" + home.blurb + "</span><span>" + (home.kind === "rent" ? "Rent " + Sim.money(home.monthly) + " / month" : "Price " + Sim.money(home.price)) + "</span></div>");
      card.appendChild(button("Plan this home", "plan-home-" + home.id, () => handlers.plan("housing", home.id)));
      body.appendChild(card);
    });

    body.appendChild(el("<h3>Job, school, food, family</h3>"));
    Data.JOBS[state.mode].forEach((job) => {
      const card = el("<div class='choice" + (state.plans.job === job.id ? " planned" : "") + "'><strong>" + job.name + "</strong><span class='muted'>" + job.blurb + "</span></div>");
      card.appendChild(button("Plan this job", "plan-job-" + job.id, () => handlers.plan("job", job.id)));
      body.appendChild(card);
    });
    Data.SCHOOLS.forEach((school) => {
      const card = el("<div class='choice" + (state.plans.school === school.id ? " planned" : "") + "'><strong>" + school.name + "</strong><span class='muted'>" + school.blurb + "</span></div>");
      card.appendChild(button("Plan this path", "plan-school-" + school.id, () => handlers.plan("school", school.id)));
      body.appendChild(card);
    });
    Data.FOODS[state.mode].forEach((food) => {
      const card = el("<div class='choice" + (state.plans.food === food.id ? " planned" : "") + "'><strong>" + food.name + "</strong><span class='muted'>" + food.effect + "</span></div>");
      card.appendChild(button("Plan this food", "plan-food-" + food.id, () => handlers.plan("food", food.id)));
      body.appendChild(card);
    });
    Data.KIDS_PLANS.forEach((kids) => {
      const card = el("<div class='choice" + (state.plans.kids === kids.id ? " planned" : "") + "'><strong>" + kids.name + "</strong><span class='muted'>" + kids.blurb + "</span></div>");
      card.appendChild(button("Plan this", "plan-kids-" + kids.id, () => handlers.plan("kids", kids.id)));
      body.appendChild(card);
    });
    return body;
  }

  function renderMoney(state, quotes) {
    const body = document.createDocumentFragment();
    const port = Sim.portfolioValue(state, quotes);
    body.appendChild(el("<div class='money-line'><strong>Cash</strong><span>" + Sim.money(state.cash) + "</span></div>"));
    body.appendChild(el("<div class='money-line'><strong>Savings</strong><span>" + Sim.money(state.savings) + "</span></div>"));
    body.appendChild(el("<div class='money-line'><strong>Debt</strong><span>" + Sim.money(Sim.debtOf(state)) + "</span></div>"));
    body.appendChild(el("<div class='money-line'><strong>Investments</strong><span>" + (port.missing ? "Waiting on a real quote" : Sim.money(port.value)) + "</span></div>"));
    const costs = Sim.monthlyCosts(state);
    body.appendChild(el("<h3>Monthly costs · " + Sim.money(costs.total) + "</h3>"));
    costs.lines.forEach((line) => {
      body.appendChild(el("<div class='money-line'><span>" + line.label + "</span><span>" + Sim.money(line.amount) + "</span></div>"));
    });
    body.appendChild(el("<p class='muted'>Food days left: " + state.foodDays + (state.hungry ? " · hungry" : "") + "</p>"));
    if (state.creditOpen) {
      body.appendChild(el("<p>Credit card: " + Sim.money(state.creditBalance) + " of " + Sim.money(state.creditLimit) + "</p>"));
    }
    state.ledger.slice(0, 8).forEach((row) => {
      body.appendChild(el("<p class='muted'>" + row.text + "</p>"));
    });
    return body;
  }

  function renderPlace(placeId, state, quotes, quoteState, handlers) {
    const body = document.createDocumentFragment();
    if (placeId === "plan") return renderPlan(state, handlers);
    if (placeId === "money") return renderMoney(state, quotes);

    if (placeId === "family" || placeId === "studio" || placeId === "condo" || placeId === "cottage") {
      body.appendChild(el("<p>Home is where you sleep, plan, and grow up. Food days: " + state.foodDays + ".</p>"));
      body.appendChild(button("Open life plan", "home-plan", handlers.openPlan));
      if (state.stage === "child") body.appendChild(button("Do chores for allowance", "do-chores", handlers.chores));
      if (state.stage !== "adult") body.appendChild(button("Grow up", "grow-up", handlers.grow));
      body.appendChild(el("<p class='muted'>Plan a stock, a car, and a home before growing up. You can change those plans later.</p>"));
      body.appendChild(button("Sleep", "sleep", handlers.sleep));
      if (state.stage === "adult") {
        body.appendChild(button("Have a child", "have-child", handlers.haveChild, true));
        body.appendChild(button("Not now", "no-child", handlers.noChild, true));
      }
      return body;
    }

    if (placeId === "school" || placeId === "highschool") {
      body.appendChild(el("<p>" + (state.stage === "child" ? "Elementary school on Capitol Hill." : "High school classes.") + " Plan: " + Sim.planSummary(state).school + ".</p>"));
      body.appendChild(button("Attend today", "attend-school", handlers.school));
      return body;
    }

    if (placeId === "pike") {
      body.appendChild(el("<p>Pike Place Market sells food. A snack is not a meal.</p>"));
      Data.FOODS[state.mode].forEach((food) => {
        const card = el("<div class='choice" + (state.plans.food === food.id ? " planned" : "") + "'><strong>" + food.name + "</strong><span class='muted'>" + food.effect + "</span><span>" + Sim.money(food.price[state.stage]) + "</span></div>");
        card.appendChild(button("Buy", "buy-food-" + food.id, () => handlers.food(food.id)));
        body.appendChild(card);
      });
      if (state.stage !== "child") {
        Data.JOBS[state.mode].filter((job) => job.place === "pike").forEach((job) => {
          const card = el("<div class='choice'><strong>" + job.name + "</strong><span class='muted'>" + job.blurb + "</span></div>");
          card.appendChild(button(state.jobId === job.id ? "Work a shift" : "Take this job", "job-" + job.id, () => handlers.job(job.id)));
          body.appendChild(card);
        });
      }
      return body;
    }

    if (placeId === "broker") {
      body.appendChild(el("<p>Pacific Brokerage shows real quotes. Each price is labeled Live or Delayed. If a quote cannot be fetched, trading pauses and no price is invented.</p>"));
      if (state.plans.stock) body.appendChild(el("<p>Childhood plan: buy " + state.plans.stock + " with " + Sim.money(state.plans.stockAmount) + ".</p>"));
      if (quoteState.loading) body.appendChild(el("<p>Fetching quotes…</p>"));
      if (quoteState.error) body.appendChild(el("<p class='muted'>" + quoteState.error + "</p>"));
      Data.STOCKS.forEach((stock) => {
        const quote = quotes[stock.symbol];
        const card = el("<div class='quote-row" + (state.plans.stock === stock.symbol ? " planned" : "") + "' data-testid='quote-" + stock.symbol + "'></div>");
        if (quote && quote.ok) {
          card.appendChild(el("<strong>" + stock.symbol + " · " + Sim.money(quote.price) + "</strong>"));
          card.appendChild(el("<span data-testid='timing-" + stock.symbol + "'>" + quote.timing + " · " + quote.source + "</span>"));
          card.appendChild(el("<span class='muted'>" + (quote.name || stock.name) + (quote.quoteTime ? " · " + quote.quoteTime : "") + "</span>"));
          const row = document.createElement("div");
          row.className = "row";
          const input = document.createElement("input");
          input.type = "number";
          input.min = "1";
          input.value = String(state.plans.stock === stock.symbol ? state.plans.stockAmount : 10);
          input.setAttribute("data-testid", "buy-amount-" + stock.symbol);
          row.appendChild(input);
          row.appendChild(button("Buy", "buy-" + stock.symbol, () => handlers.trade(stock.symbol, input.value, "buy")));
          row.appendChild(button("Sell", "sell-" + stock.symbol, () => handlers.trade(stock.symbol, input.value, "sell"), true));
          card.appendChild(row);
        } else {
          card.appendChild(el("<strong>" + stock.symbol + "</strong>"));
          card.appendChild(el("<span>" + ((quote && quote.error) || "Quote unavailable. No price is shown.") + "</span>"));
        }
        body.appendChild(card);
      });
      if (state.plans.stock && state.age >= 18) {
        body.appendChild(button("Buy planned stock", "buy-planned-stock", handlers.buyPlannedStock));
      }
      return body;
    }

    if (placeId === "dealer") {
      body.appendChild(el("<p>Stewart Street Motors. The district is large enough that walking from Capitol Hill to the waterfront takes a while. A car matters once you can drive.</p>"));
      if (state.age < 16) body.appendChild(el("<p class='muted'>You can look and plan now. Buying waits until you are 16.</p>"));
      Data.CARS[state.mode].forEach((car) => {
        const card = el("<div class='choice" + (state.plans.car === car.id ? " planned" : "") + "'><strong>" + car.name + "</strong><span class='muted'>" + car.blurb + "</span><span>Cash " + Sim.money(car.price) + " · finance down " + Sim.money(car.down) + "</span></div>");
        card.appendChild(button("Pay cash", "car-cash-" + car.id, () => handlers.car(car.id, "cash")));
        card.appendChild(button("Finance", "car-finance-" + car.id, () => handlers.car(car.id, "finance"), true));
        body.appendChild(card);
      });
      if (state.carId) body.appendChild(button(state.carInsured ? "Drop car insurance" : "Add car insurance", "car-insurance", () => handlers.insure("car", !state.carInsured)));
      return body;
    }

    if (placeId === "housing") {
      body.appendChild(el("<p>Housing Office for renting or buying. You can follow your childhood plan or change it.</p>"));
      Data.HOUSING[state.mode].forEach((home) => {
        const card = el("<div class='choice" + (state.plans.housing === home.id || state.housingId === home.id ? " planned" : "") + "'><strong>" + home.name + "</strong><span class='muted'>" + home.blurb + "</span></div>");
        card.appendChild(button(home.id === "family" ? "Stay with family" : home.kind === "rent" ? "Rent" : "Buy", "housing-" + home.id, () => handlers.housing(home.id)));
        body.appendChild(card);
      });
      return body;
    }

    if (placeId === "jobs") {
      body.appendChild(el("<p>Downtown jobs. Planned job: " + Sim.planSummary(state).job + ".</p>"));
      Data.JOBS[state.mode].forEach((job) => {
        const card = el("<div class='choice'><strong>" + job.name + "</strong><span class='muted'>" + job.blurb + " Pay " + Sim.money(job.wage) + "/hour.</span></div>");
        card.appendChild(button(state.jobId === job.id ? "Work a shift" : "Take this job", "desk-job-" + job.id, () => handlers.job(job.id)));
        body.appendChild(card);
      });
      return body;
    }

    if (placeId === "bank") {
      body.appendChild(el("<p>Save cash, withdraw, or open credit at 18. Credit has a limit and interest.</p>"));
      const saveAmt = document.createElement("input");
      saveAmt.type = "number";
      saveAmt.value = "5";
      saveAmt.setAttribute("data-testid", "save-amount");
      body.appendChild(saveAmt);
      body.appendChild(button("Deposit to savings", "deposit", () => handlers.deposit(saveAmt.value)));
      body.appendChild(button("Withdraw", "withdraw", () => handlers.withdraw(saveAmt.value), true));
      body.appendChild(button("Open credit card", "open-credit", handlers.credit));
      const payAmt = document.createElement("input");
      payAmt.type = "number";
      payAmt.value = "10";
      body.appendChild(payAmt);
      body.appendChild(button("Pay card", "pay-credit", () => handlers.payCredit(payAmt.value), true));
      return body;
    }

    if (placeId === "waterfront") {
      body.appendChild(el("<p>The Seattle waterfront looks over Elliott Bay. The Great Wheel and the piers are here. This is a walk, not a shop.</p>"));
      return body;
    }

    body.appendChild(el("<p>Look around.</p>"));
    return body;
  }

  root.SeattleUI = { renderPlace, renderPlan, renderMoney };
})(typeof window !== "undefined" ? window : globalThis);
