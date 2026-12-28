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

  function renderTalk(state, handlers) {
    const body = document.createDocumentFragment();
    Sim.ensureTalk(state);
    const node = Sim.currentTalk(state);
    body.appendChild(el("<p class='talk-speaker'>" + node.speaker + "</p>"));
    body.appendChild(el("<p class='talk-line' data-testid='talk-line'>" + node.text + "</p>"));
    node.choices.forEach((choice) => {
      body.appendChild(button(choice.label, "talk-" + choice.id, () => handlers.talk(choice.id)));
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
    if (placeId === "talk" || placeId === "instructor" || placeId === "parents") return renderTalk(state, handlers);
    if (placeId === "money") return renderMoney(state, quotes);

    if (placeId === "family" || placeId === "studio" || placeId === "condo" || placeId === "cottage") {
      body.appendChild(el("<p>Home is where you live with your parents, sleep, and use a computer later. Food days: " + state.foodDays + ".</p>"));
      body.appendChild(button("Talk with parents and the instructor", "home-talk", handlers.openTalk));
      if (state.stage === "child") body.appendChild(button("Do chores for allowance", "do-chores", handlers.chores));
      if (state.hasComputer) body.appendChild(button("Use the computer", "use-computer", handlers.openComputer));
      else body.appendChild(el("<p class='muted'>You do not have a computer yet. Stock trading stays closed.</p>"));
      body.appendChild(button("Sleep", "sleep", handlers.sleep));
      if (state.stage === "adult") {
        body.appendChild(button("Have a child", "have-child", handlers.haveChild, true));
        body.appendChild(button("Not now", "no-child", handlers.noChild, true));
      }
      return body;
    }

    if (placeId === "shop") {
      body.appendChild(el("<p>Broadway Corner sells kid-scale things. Compare prices before you buy.</p>"));
      if (state.stage !== "child") body.appendChild(el("<p class='muted'>These small buys are for childhood. Bigger choices wait for later talks.</p>"));
      Data.KID_ITEMS[state.mode].forEach((item) => {
        const card = el("<div class='choice" + (state.kidPurchase === item.id ? " planned" : "") + "'><strong>" + item.name + "</strong><span class='muted'>" + item.blurb + "</span><span>" + Sim.money(item.price) + "</span></div>");
        card.appendChild(button("Buy", "buy-item-" + item.id, () => handlers.kidItem(item.id)));
        body.appendChild(card);
      });
      return body;
    }

    if (placeId === "school" || placeId === "highschool") {
      const school = Data.SCHOOLS.find((s) => s.id === state.choices.school);
      body.appendChild(el("<p>" + (state.stage === "child" ? "Elementary school on Capitol Hill." : "Garfield High School.") + (school ? " You chose: " + school.name + "." : " Talk with your instructor about school.") + "</p>"));
      body.appendChild(button("Attend today", "attend-school", handlers.school));
      return body;
    }

    if (placeId === "uw" || placeId === "seattlecentral") {
      const path = Sim.pathOf(state);
      body.appendChild(el("<p>" + (placeId === "uw" ? "University of Washington is a large public university in the University District." : "Seattle Central College is a community college on Capitol Hill.") + (path ? " Your path: " + path.name + "." : " College choices wait until college age.") + "</p>"));
      return body;
    }

    if (placeId === "pike") {
      body.appendChild(el("<p>Pike Place Market sells food. A snack is not a meal.</p>"));
      Data.FOODS[state.mode].forEach((food) => {
        const card = el("<div class='choice" + (state.choices.food === food.id ? " planned" : "") + "'><strong>" + food.name + "</strong><span class='muted'>" + food.effect + "</span><span>" + Sim.money(food.price[state.stage]) + "</span></div>");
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

    if (placeId === "broker" || placeId === "computer") {
      if (!state.hasComputer) {
        body.appendChild(el("<p>Stock trading waits until your parents give you a computer. It is not open at the start.</p>"));
        return body;
      }
      body.appendChild(el("<p>Your computer shows real quotes. Each price is labeled Live or Delayed. The amount box is dollars to spend, not a share count. If a quote cannot be fetched, trading pauses and no price is invented.</p>"));
      if (!state.investingIntroduced) {
        body.appendChild(el("<p class='muted'>Talk with your instructor about investing before you trade.</p>"));
      }
      if (quoteState.loading) body.appendChild(el("<p>Fetching quotes…</p>"));
      if (quoteState.error) body.appendChild(el("<p class='muted'>" + quoteState.error + "</p>"));
      Data.STOCKS.forEach((stock) => {
        const quote = quotes[stock.symbol];
        const card = el("<div class='quote-row' data-testid='quote-" + stock.symbol + "'></div>");
        if (quote && quote.ok) {
          card.appendChild(el("<strong>" + stock.symbol + " · " + Sim.money(quote.price) + "</strong>"));
          card.appendChild(el("<span data-testid='timing-" + stock.symbol + "'>" + quote.timing + " · " + quote.source + "</span>"));
          card.appendChild(el("<span class='muted'>" + (quote.name || stock.name) + (quote.quoteTime ? " · " + quote.quoteTime : "") + "</span>"));
          const row = document.createElement("div");
          row.className = "row";
          const input = document.createElement("input");
          input.type = "number";
          input.min = "1";
          input.value = "10";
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
      return body;
    }

    if (placeId === "dealer") {
      body.appendChild(el("<p>Stewart Street Motors. The district is large enough that walking from Capitol Hill to the waterfront takes a while. A car matters once you are college age.</p>"));
      if (state.age < 18) body.appendChild(el("<p class='muted'>You can look now. Buying a car waits until college age, after you talk with your instructor.</p>"));
      Data.CARS[state.mode].forEach((car) => {
        const card = el("<div class='choice" + (state.choices.car === car.id ? " planned" : "") + "'><strong>" + car.name + "</strong><span class='muted'>" + car.blurb + "</span><span>Cash " + Sim.money(car.price) + " · finance down " + Sim.money(car.down) + "</span></div>");
        card.appendChild(button("Pay cash", "car-cash-" + car.id, () => handlers.car(car.id, "cash")));
        card.appendChild(button("Finance", "car-finance-" + car.id, () => handlers.car(car.id, "finance"), true));
        body.appendChild(card);
      });
      if (state.carId) body.appendChild(button(state.carInsured ? "Drop car insurance" : "Add car insurance", "car-insurance", () => handlers.insure("car", !state.carInsured)));
      return body;
    }

    if (placeId === "housing") {
      body.appendChild(el("<p>Housing Office for living more on your own. Talk with your instructor first if you have not reached college age.</p>"));
      Data.HOUSING[state.mode].forEach((home) => {
        const card = el("<div class='choice" + (state.choices.housing === home.id || state.housingId === home.id ? " planned" : "") + "'><strong>" + home.name + "</strong><span class='muted'>" + home.blurb + "</span></div>");
        card.appendChild(button(home.id === "family" ? "Stay with family" : home.kind === "rent" ? "Rent" : "Buy", "housing-" + home.id, () => handlers.housing(home.id)));
        body.appendChild(card);
      });
      return body;
    }

    if (placeId === "jobs") {
      const path = Sim.pathOf(state);
      body.appendChild(el("<p>Downtown jobs." + (path ? " Your path: " + path.name + "." : " College and work paths wait until college age.") + "</p>"));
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

  root.SeattleUI = { renderPlace, renderTalk, renderMoney };
})(typeof window !== "undefined" ? window : globalThis);
