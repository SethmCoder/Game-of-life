(function () {
  const E = window.LifeEngine;
  const C = window.LifeContent;
  const UI = window.LifeUI;
  const NAV = ["Decision", "Overview", "Career", "Education", "Housing", "Vehicles", "Finances", "Investments", "Business", "Relationships", "Activities", "Events", "Timeline", "Goals", "Settings"];
  const SAVE_PREFIX = "life-sim-slot-";

  let state = null;
  let view = "Overview";
  let notice = "";
  let filters = { industry: "", location: "", remote: false, q: "" };

  const titleScreen = document.getElementById("title-screen");
  const createScreen = document.getElementById("create-screen");
  const gameScreen = document.getElementById("game-screen");
  const viewEl = document.getElementById("view");
  const modal = document.getElementById("modal");

  function slots() {
    return [1, 2, 3].map((n) => {
      try { return { n, data: JSON.parse(localStorage.getItem(SAVE_PREFIX + n) || "null") }; }
      catch (err) { return { n, data: null }; }
    });
  }

  function save(slot) {
    if (!state) return;
    localStorage.setItem(SAVE_PREFIX + (slot || state.slot || 1), JSON.stringify(state));
  }

  function showTitle() {
    state = null;
    gameScreen.hidden = true;
    createScreen.hidden = true;
    titleScreen.hidden = false;
    const list = document.getElementById("slot-list");
    list.innerHTML = "";
    slots().forEach((slot) => {
      const row = UI.el("<div class='listing'><strong></strong><span class='muted'></span><div class='row'></div></div>");
      row.querySelector("strong").textContent = "Slot " + slot.n;
      row.querySelector("span").textContent = slot.data ? slot.data.name + " · age " + slot.data.age + " · " + E.MONTHS[slot.data.month - 1] + " " + slot.data.year : "Empty";
      if (slot.data) row.querySelector(".row").appendChild(UI.button("Load", () => start(slot.data)));
      if (slot.data) row.querySelector(".row").appendChild(UI.button("Delete", () => { localStorage.removeItem(SAVE_PREFIX + slot.n); showTitle(); }, true));
      list.appendChild(row);
    });
  }

  function showCreate() {
    titleScreen.hidden = true;
    createScreen.hidden = false;
    const loc = document.getElementById("create-location");
    const career = document.getElementById("create-career");
    loc.innerHTML = C.LOCATIONS.map((l) => "<option value='" + l.id + "'>" + l.name + "</option>").join("");
    career.innerHTML = C.INDUSTRIES.map((name) => "<option>" + name + "</option>").join("");
    const scenarios = document.getElementById("scenario-list");
    scenarios.innerHTML = "";
    C.SCENARIOS.forEach((scenario, index) => {
      const btn = UI.button(scenario.name + " — " + scenario.blurb, () => {
        scenarios.querySelectorAll("button").forEach((b) => b.classList.remove("active"));
        btn.classList.add("active");
        scenarios.dataset.scenario = scenario.id;
      });
      btn.className = "scenario" + (index === 0 ? " active" : "");
      scenarios.appendChild(btn);
    });
    scenarios.dataset.scenario = "independent";
    const interests = document.getElementById("interest-list");
    interests.innerHTML = "";
    C.INTERESTS.forEach((interest) => {
      const shown = interest.charAt(0).toUpperCase() + interest.slice(1);
      const label = UI.el("<label class='check'><input type='checkbox' value='" + interest + "'" + (interest === "building" ? " checked" : "") + " /><span>" + shown + "</span></label>");
      interests.appendChild(label);
    });
  }

  function start(saved) {
    state = saved;
    state.slot = state.slot || 1;
    notice = "";
    titleScreen.hidden = true;
    createScreen.hidden = true;
    gameScreen.hidden = false;
    view = E.openingDecision(state) || state.openingResult || state.scenarioResult || state.pendingScenario || state.pending || state.flags.scenariosDone ? "Decision" : "Overview";
    renderNav();
    render();
    if (state.ended) showReport();
  }

  function renderNav() {
    const nav = document.getElementById("nav");
    nav.innerHTML = "";
    NAV.forEach((name) => {
      const btn = UI.button(name, () => { view = name; render(); });
      if (name === view) btn.classList.add("active");
      nav.appendChild(btn);
    });
  }

  function currentDecision() {
    if (state.ended && state.report) return "Retirement report";
    if (view !== "Decision") return view;
    if (state.scenarioResult) return state.scenarioResult.title || "After the choice";
    if (state.pendingScenario) return state.pendingScenario.title;
    if (state.pending) return state.pending.title;
    const decision = E.openingDecision(state);
    if (decision) return decision.title;
    return state.flags.scenariosDone ? "The next years" : "The first choices are in place";
  }

  function render() {
    if (!state) return;
    document.getElementById("who").textContent = state.name;
    document.getElementById("when").textContent = "Age " + state.age + " · " + (state.job ? state.job.title : "No job") + " · " + E.locOf(state).name;
    document.getElementById("head-cash").textContent = E.money(state.checking);
    document.getElementById("head-decision").textContent = currentDecision();
    const opening = view === "Decision";
    gameScreen.classList.toggle("deciding", opening);
    renderNav();
    viewEl.innerHTML = "";
    const draw = views[view] || views.Overview;
    draw();
    if (!opening && !(state.ended && state.report && view === "Decision")) drawNext();
    save();
    requestAnimationFrame(() => {
      const chart = document.getElementById("chart-worth");
      if (chart) UI.drawChart(chart, state.history.netWorth);
    });
  }

  function drawNext() {
    const step = E.nextStep(state);
    const btn = document.getElementById("next-step");
    btn.textContent = step.short;
    btn.onclick = () => followNext(step);
    const existing = viewEl.querySelector(".next-card");
    if (existing) existing.remove();
    const card = UI.el("<div class='next-card'><p class='eyebrow'>Next</p><h2></h2><p class='next-detail'></p></div>");
    card.querySelector("h2").textContent = step.title;
    card.querySelector(".next-detail").textContent = step.detail;
    if (notice) {
      const line = UI.el("<p class='notice'></p>");
      line.textContent = notice;
      card.appendChild(line);
    }
    card.appendChild(UI.button(step.short, () => followNext(step)));
    viewEl.insertBefore(card, viewEl.firstChild);
  }

  function followNext(step) {
    if (step.action === "advance") {
      advance(1);
      return;
    }
    if (step.action === "event") {
      showEvent();
      return;
    }
    if (step.action === "scenario") {
      view = "Decision";
      render();
      return;
    }
    if (step.action === "opening") {
      view = "Decision";
      render();
      return;
    }
    if (step.action === "interview") {
      showInterview();
      return;
    }
    if (step.action === "report") {
      showReport();
      return;
    }
    if (step.view) {
      view = step.view;
      render();
    }
  }

  function stat(label, value) {
    return UI.el("<div class='stat'><span class='muted'>" + label + "</span><b>" + value + "</b></div>");
  }

  const views = {};

  function drawBudget(opening) {
    const budget = E.budgetSnapshot(state);
    const stats = UI.el("<div class='stats'></div>");
    const lines = [["Take-home pay", budget.takeHome], ["Housing", budget.housing], ["Car", budget.car], ["Food", budget.food], ["Insurance", budget.insurance], ["Debt", budget.debt], ["Other spending", budget.other], ["Money left", budget.moneyLeft], ["Savings", budget.savings]];
    if (budget.tuition) lines.splice(6, 0, ["Tuition", budget.tuition]);
    if (budget.family) lines.splice(6, 0, ["Family", budget.family]);
    lines.forEach((row) => {
      stats.appendChild(stat(row[0], E.moneyExact(row[1])));
    });
    const spent = budget.housing + budget.car + budget.food + budget.insurance + budget.debt + budget.other + (budget.tuition || 0) + (budget.family || 0);
    viewEl.appendChild(UI.el("<p>Take-home " + E.moneyExact(budget.takeHome) + " minus the costs above, " + E.moneyExact(spent) + ", leaves " + E.moneyExact(budget.moneyLeft) + ".</p>"));
    viewEl.appendChild(stats);
    viewEl.appendChild(UI.button("Spend less on food", () => { apply(E.adjustBudget(state, "food-down")); view = "Decision"; render(); }));
    viewEl.appendChild(UI.button("Spend more on food", () => { apply(E.adjustBudget(state, "food-up")); view = "Decision"; render(); }, true));
    viewEl.appendChild(UI.button("Move $50 to savings", () => { apply(E.adjustBudget(state, "save")); view = "Decision"; render(); }, true));
    viewEl.appendChild(UI.button("Move $50 from savings", () => { apply(E.adjustBudget(state, "unsave")); view = "Decision"; render(); }, true));
    if (opening) viewEl.appendChild(UI.button("Use this budget", () => {
      apply(E.adjustBudget(state, "done"));
      E.continueOpening(state);
      view = "Decision";
      render();
    }));
  }

  views.Decision = function () {
    if (state.openingResult) {
      viewEl.appendChild(UI.el("<p class='eyebrow'>After the choice</p>"));
      viewEl.appendChild(UI.el("<h2>What that choice changed</h2>"));
      state.openingResult.lines.forEach((line) => viewEl.appendChild(UI.el("<p>" + line + "</p>")));
      viewEl.appendChild(UI.button("Continue", () => {
        apply(E.continueOpening(state));
        view = "Decision";
        render();
      }));
      return;
    }
    if (state.scenarioResult) {
      const result = state.scenarioResult;
      viewEl.appendChild(UI.el("<p class='eyebrow'>After the choice</p>"));
      const heading = UI.el("<h2></h2>");
      heading.textContent = "What that choice changed";
      viewEl.appendChild(heading);
      viewEl.appendChild(UI.el("<p>Cash changed by " + E.money(result.cashChange) + ". Stress changed by " + result.stressChange + ".</p>"));
      result.because.forEach((line) => viewEl.appendChild(UI.el("<p>" + line + "</p>")));
      viewEl.appendChild(UI.button("Continue", () => {
        apply(E.continueScenarioResult(state));
        view = "Decision";
        render();
      }));
      return;
    }
    if (state.ended && state.report) {
      drawRetirementReport();
      return;
    }
    if (state.pending && state.pending.choices) {
      const event = state.pending;
      viewEl.appendChild(UI.el("<p class='eyebrow'>Decision</p>"));
      const heading = UI.el("<h2></h2>");
      heading.textContent = event.title;
      viewEl.appendChild(heading);
      viewEl.appendChild(UI.el("<p class='muted'>" + event.description + "</p>"));
      const pair = UI.el("<div class='pair'></div>");
      event.choices.forEach((choice, index) => {
        const card = UI.el("<article class='choice-card'><h3></h3><p class='muted'></p></article>");
        card.querySelector("h3").textContent = choice;
        card.querySelector(".muted").textContent = "This choice can change money, time, or a relationship.";
        card.appendChild(UI.button("Choose " + choice, () => {
          apply(E.resolveEvent(state, index));
          view = "Decision";
          render();
        }));
        pair.appendChild(card);
      });
      viewEl.appendChild(pair);
      return;
    }
    if (state.pendingScenario && state.pendingScenario.choices) {
      const scenario = state.pendingScenario;
      viewEl.appendChild(UI.el("<p class='eyebrow'>Decision</p>"));
      const heading = UI.el("<h2></h2>");
      heading.textContent = scenario.title;
      viewEl.appendChild(heading);
      const teach = UI.el("<p class='muted'></p>");
      teach.textContent = scenario.description;
      viewEl.appendChild(teach);
      const pair = UI.el("<div class='pair'></div>");
      scenario.choices.forEach((choice) => {
        const card = UI.el("<article class='choice-card'><h3></h3><p class='muted'></p><dl></dl></article>");
        card.querySelector("h3").textContent = choice.label;
        const facts = [];
        if (scenario.id === "promotion-choice") {
          card.querySelector(".muted").textContent = choice.id === "promote" ? "Higher pay, more hours, and a different commute" : "Keep the job already chosen";
          facts.push(["Pay", E.money(choice.pay) + " a month"], ["Hours", choice.hours + " a week"], ["Commute", choice.commute + " min"], ["Benefits", choice.benefits ? "Included" : "Not included"]);
        } else if (choice.id === "replace") {
          card.querySelector(".muted").textContent = "Pay the cash due and replace the car";
          facts.push(["Replacement price", E.money(choice.price || choice.bill)], ["Insurance covers", E.money(choice.covers || 0)], ["Cash due", E.money(choice.cost)]);
        } else if (choice.id === "delay") {
          card.querySelector(".muted").textContent = "Pay less now and accept more risk";
          facts.push(["Bill", E.money(choice.bill)], ["Cost now", E.money(choice.cost)]);
        } else {
          card.querySelector(".muted").textContent = "Pay the repair and keep the car";
          facts.push(["Bill", E.money(choice.bill)]);
          if (state.policy && state.policy.kind === "car") facts.push(["Deductible", E.money(state.policy.deductible)]);
          facts.push(["Cost now", E.money(choice.cost)]);
        }
        if (scenario.id === "card-choice") {
          facts.length = 0;
          card.querySelector(".muted").textContent = choice.id === "pay-full" ? "Clear the balance now" : choice.id === "pay-min" ? "Pay less now and leave a balance" : "Pay nothing now";
          facts.push(["Pay now", E.money(choice.payNow)], ["Balance left", E.money(choice.balanceLeft)], ["Interest if the balance stays", E.moneyExact(choice.interest)]);
        } else if (scenario.id === "invest-choice") {
          facts.length = 0;
          card.querySelector(".muted").textContent = choice.note;
          facts.push(["Amount", E.money(choice.amount)], ["What this does", choice.note]);
        } else if (scenario.id === "career-choice") {
          facts.length = 0;
          const art = UI.el("<div class='choice-art'></div>");
          art.innerHTML = UI.picture(choice.id === "change-career" ? "career" : choice.id === "better-job" ? "clinic" : "office");
          card.insertBefore(art, card.firstChild);
          card.querySelector(".muted").textContent = choice.note;
          facts.push(["Pay", E.money(choice.pay) + " a month"], ["Hours", choice.hours + " a week"], ["Training cost", E.money(choice.training)], ["Qualification", choice.qualification]);
        } else if (scenario.id === "rent-buy") {
          facts.length = 0;
          const art = UI.el("<div class='choice-art'></div>");
          art.innerHTML = UI.picture(choice.id === "buy-home" || choice.id === "keep-home" ? "house" : "alone");
          card.insertBefore(art, card.firstChild);
          card.querySelector(".muted").textContent = choice.note;
          facts.push(["Monthly housing cost", E.money(choice.monthly)], ["Cash spent over 5 years", E.money(choice.cashSpent)], ["Cash left after 5 years", E.money(choice.cashLeft)], ["Home equity after 5 years", E.money(choice.equity)], ["Leaves the player with", E.money(choice.leavesWith)]);
          if (choice.mortgage) facts.push(["Mortgage", E.money(choice.mortgage) + " a month"]);
          if (choice.down) facts.push(["Down payment and closing", E.money(choice.down)]);
          if (choice.principalPaid != null) facts.push(["Mortgage principal paid in 5 years", E.money(choice.principalPaid)], ["Mortgage interest paid in 5 years", E.money(choice.interestPaid)]);
        } else if (scenario.id === "cash-plan") {
          facts.length = 0;
          const art = UI.el("<div class='choice-art'></div>");
          art.innerHTML = UI.picture(choice.id === "invest-leftover" ? "career" : choice.id === "save-leftover" ? "office" : "family");
          card.insertBefore(art, card.firstChild);
          card.querySelector(".muted").textContent = choice.note;
          facts.push(["Monthly pay", E.money(choice.pay)], ["Monthly costs", E.money(choice.costs)], ["Leftover", E.money(choice.leftover)], ["Monthly amount", E.money(choice.monthly)]);
          if (choice.id === "invest-leftover") facts.push(["What can happen", "The fund can fall"]);
          if (choice.id !== "keep-checking") facts.push(["If pay or costs change", "The amount follows the leftover"]);
        } else if (scenario.id === "retire-plan") {
          facts.length = 0;
          const art = UI.el("<div class='choice-art'></div>");
          art.innerHTML = UI.picture(choice.id === "invest-more" ? "career" : choice.id === "save-more" ? "office" : "family");
          card.insertBefore(art, card.firstChild);
          card.querySelector(".muted").textContent = choice.note;
          facts.push(["Monthly cost", E.money(choice.monthly)]);
        } else if (scenario.id === "work-again") {
          facts.length = 0;
          const art = UI.el("<div class='choice-art'></div>");
          art.innerHTML = UI.picture(choice.id === "keep-looking" ? "career" : "office");
          card.insertBefore(art, card.firstChild);
          card.querySelector(".muted").textContent = choice.note;
          facts.push(["Pay", E.money(choice.pay) + " a month"], ["Hours", choice.hours + " a week"], ["Employer", choice.employer]);
        } else if (scenario.id === "family-choice") {
          facts.length = 0;
          const art = UI.el("<div class='choice-art'></div>");
          art.innerHTML = UI.picture(choice.id === "child" ? "child" : choice.id === "partner" ? "partner" : "family");
          card.insertBefore(art, card.firstChild);
          card.querySelector(".muted").textContent = choice.note;
          facts.push(["Monthly cost now", E.money(choice.monthlyNow)], ["Monthly cost after", E.money(choice.monthlyAfter)], ["Monthly change", E.money(choice.change)]);
        } else if (scenario.id === "health-bill" || scenario.id === "home-repair") {
          facts.length = 0;
          const art = UI.el("<div class='choice-art'></div>");
          art.innerHTML = UI.picture(scenario.id === "home-repair" ? "homebill" : "health");
          card.insertBefore(art, card.firstChild);
          card.querySelector(".muted").textContent = choice.id === "delay" ? "Pay less now. The amount due comes due next month." : "Pay the amount due now";
          facts.push(["Bill", E.money(choice.bill)]);
          if (choice.deductible != null) facts.push(["Deductible", E.money(choice.deductible)]);
          facts.push(["Cost now", E.money(choice.cost)]);
          if (choice.id === "delay") facts.push(["Later cost", E.money(choice.later)]);
        }
        facts.forEach((fact) => {
          const row = UI.el("<div><dt></dt><dd></dd></div>");
          row.querySelector("dt").textContent = fact[0];
          row.querySelector("dd").textContent = fact[1];
          card.querySelector("dl").appendChild(row);
        });
        card.appendChild(UI.button("Choose " + choice.label, () => {
          const result = E.resolveScenario(state, choice.id);
          apply(result);
          view = "Decision";
          render();
        }));
        pair.appendChild(card);
      });
      viewEl.appendChild(pair);
      return;
    }
    const decision = E.openingDecision(state);
    if (!decision) {
      viewEl.appendChild(UI.el("<p class='eyebrow'>Decision</p>"));
      viewEl.appendChild(UI.el("<h2>" + (state.flags.scenariosDone ? "The next years" : "The first choices are in place") + "</h2>"));
      viewEl.appendChild(UI.el("<p class='muted'>" + (state.flags.scenariosDone ? "Live the next months. The age rises, costs can rise with prices, and later choices appear as years go by." : "The next step is to live a month. A repair choice or a job choice can follow.") + "</p>"));
      const pair = UI.el("<div class='pair'></div>");
      const monthlyPay = E.takeHome(state, (state.job ? state.job.salary : 0) + (state.education && state.education.stipend ? state.education.stipend : 0)).net;
      const monthlyCosts = E.expenseTotal(state);
      [["Live the next month", 1, "One month passes. A later choice can appear."], ["Live the next year", 12, "Twelve months pass, unless a choice or event stops the calendar."]].forEach((row) => {
        const card = UI.el("<article class='choice-card'><h3></h3><p class='muted'></p><dl></dl></article>");
        card.querySelector("h3").textContent = row[0];
        card.querySelector(".muted").textContent = row[2];
        [["Current cash", E.money(state.checking)], ["Monthly pay", E.money(monthlyPay)], ["Monthly costs", E.money(monthlyCosts)]].forEach((fact) => {
          const line = UI.el("<div><dt></dt><dd></dd></div>");
          line.querySelector("dt").textContent = fact[0];
          line.querySelector("dd").textContent = fact[1];
          card.querySelector("dl").appendChild(line);
        });
        card.appendChild(UI.button("Choose " + row[0], () => advance(row[1])));
        pair.appendChild(card);
      });
      viewEl.appendChild(pair);
      return;
    }
    viewEl.appendChild(UI.el("<p class='eyebrow'>Decision</p>"));
    const heading = UI.el("<h2></h2>");
    heading.className = "decision-head";
    heading.textContent = decision.title;
    viewEl.appendChild(heading);
    const teach = UI.el("<p class='muted decision-teach'></p>");
    teach.textContent = decision.teach;
    viewEl.appendChild(teach);
    if (state.flags.openingNotice) {
      const noticeLine = UI.el("<p class='notice'></p>");
      noticeLine.textContent = state.flags.openingNotice;
      viewEl.appendChild(noticeLine);
    }
    if (notice && decision.kind === "budget") {
      const noticeLine = UI.el("<p class='notice'></p>");
      noticeLine.textContent = notice;
      viewEl.appendChild(noticeLine);
    }
    if (decision.kind === "budget") {
      drawBudget(true);
      viewEl.appendChild(UI.button("Look things up", () => { view = "Overview"; render(); }, true));
      return;
    }
    const pair = UI.el("<div class='pair'></div>");
    decision.options.forEach((option) => {
      const card = UI.el("<article class='choice-card'><h3></h3><p class='muted'></p><dl></dl></article>");
      if (option.available === false) card.classList.add("unavailable");
      if (option.art) {
        const art = UI.el("<div class='choice-art'></div>");
        art.innerHTML = UI.picture(option.art);
        card.insertBefore(art, card.firstChild);
      }
      card.querySelector("h3").textContent = option.title;
      card.querySelector(".muted").textContent = option.subtitle;
      option.facts.forEach((fact) => {
        const row = UI.el("<div><dt></dt><dd></dd></div>");
        if (["Price", "Monthly cost", "Monthly payment", "Pay", "Total interest", "Cost now"].indexOf(fact[0]) >= 0) row.className = "key-fact";
        row.querySelector("dt").textContent = fact[0];
        row.querySelector("dd").textContent = fact[1];
        card.querySelector("dl").appendChild(row);
      });
      if (option.note) {
        const note = UI.el("<p></p>");
        note.textContent = option.note;
        card.appendChild(note);
      }
      if (option.available === false) {
        card.appendChild(UI.el("<p>This cannot be paid with the cash on hand.</p>"));
      } else {
        card.appendChild(UI.button("Choose " + option.title, () => {
          const result = E.chooseOpening(state, option.id);
          apply(result);
          view = "Decision";
          render();
        }));
      }
      pair.appendChild(card);
    });
    viewEl.appendChild(pair);
    viewEl.appendChild(UI.button("Look things up", () => { view = "Overview"; render(); }, true));
  };

  views.Overview = function () {
    const strip = UI.el("<div class='money-strip'></div>");
    [["Cash", state.checking], ["Debt", E.debtTotal(state)], ["Net worth", E.netWorth(state)]].forEach((row) => {
      const item = UI.el("<div class='stat'><span></span><b></b></div>");
      item.querySelector("span").textContent = row[0];
      item.querySelector("b").textContent = E.money(row[1]);
      strip.appendChild(item);
    });
    viewEl.appendChild(strip);
    const stats = UI.el("<div class='stats'></div>");
    stats.appendChild(stat("Savings", E.money(state.savings)));
    stats.appendChild(stat("Income", E.money(state.job ? state.job.salary : 0)));
    stats.appendChild(stat("Monthly costs", E.money(E.expenseTotal(state))));
    stats.appendChild(stat("Credit", String(E.creditScore(state))));
    stats.appendChild(stat("Quality of life", String(E.happiness(state))));
    viewEl.appendChild(stats);
    const grid = UI.el("<div class='dash-board'></div>");
    const worth = state.history.netWorth;
    const change = worth.length > 1 ? worth[worth.length - 1] - worth[0] : 0;
    const chartNote = worth.length < 2
      ? "One month is recorded: " + E.money(worth[0] || 0) + ". Advance time and the line will show whether net worth rose or fell."
      : "From " + E.money(worth[0]) + " to " + E.money(worth[worth.length - 1]) + " across " + (worth.length - 1) + (worth.length === 2 ? " month" : " months") + ". Change " + E.money(change) + ".";
    const left = UI.el("<div class='dash-panel stack'><h2>Net worth</h2><canvas id='chart-worth'></canvas><p class='chart-note'>" + chartNote + "</p><h2>Recent</h2></div>");
    state.recent.forEach((line) => left.appendChild(UI.el("<p class='muted'>" + line + "</p>")));
    if (!state.recent.length) left.appendChild(UI.el("<p class='muted'>No recent events yet. Advance a month to live the next stretch.</p>"));
    const right = UI.el("<div class='dash-panel stack'><h2>This month</h2></div>");
    const costs = E.livingCosts(state);
    Object.keys(costs).forEach((key) => right.appendChild(UI.el("<div class='stat'><span>" + key + "</span><b>" + E.money(costs[key]) + "</b></div>")));
    grid.appendChild(left);
    grid.appendChild(right);
    viewEl.appendChild(grid);
    UI.drawChart(document.getElementById("chart-worth"), state.history.netWorth);
  };

  views.Career = function () {
    viewEl.appendChild(UI.el("<h2>Career</h2>"));
    if (state.job) {
      viewEl.appendChild(UI.el("<p>" + state.job.title + " at " + state.job.employer + " · " + E.money(state.job.salary) + " a month · " + state.job.hours + " hours. Experience " + state.experience.toFixed(1) + " years.</p>"));
      viewEl.appendChild(UI.button("Quit this job", () => apply(E.quitJob(state)), true));
    } else viewEl.appendChild(UI.el("<p class='muted'>No current job. Search the listings and interview.</p>"));
    if (state.offer) {
      const listing = C.jobs.find((j) => j.id === state.offer.jobId);
      viewEl.appendChild(UI.el("<div class='event-card'><strong>Offer from " + listing.employer + "</strong><p>" + E.money(state.offer.salary) + " a month · " + state.offer.vacation + " vacation days</p></div>"));
      viewEl.appendChild(UI.button("Ask for more salary", () => apply(E.negotiate(state, "salary"))));
      viewEl.appendChild(UI.button("Ask for more vacation", () => apply(E.negotiate(state, "vacation")), true));
      viewEl.appendChild(UI.button("Ask for remote work", () => apply(E.negotiate(state, "remote")), true));
      viewEl.appendChild(UI.button("Ask for a signing bonus", () => apply(E.negotiate(state, "bonus")), true));
      viewEl.appendChild(UI.button("Ask for benefits", () => apply(E.negotiate(state, "benefits")), true));
      viewEl.appendChild(UI.button("Ask for fewer hours", () => apply(E.negotiate(state, "hours")), true));
      viewEl.appendChild(UI.button("Accept offer", () => decide(E.lesson("accept"), () => E.acceptOffer(state))));
      viewEl.appendChild(UI.button("Decline offer", () => { state.offer = null; apply({ ok: true, message: "You declined the offer." }); }, true));
    }
    const filtersEl = UI.el("<div class='filters'></div>");
    const industry = UI.el("<select><option value=''>All industries</option>" + C.INDUSTRIES.map((n) => "<option>" + n + "</option>").join("") + "</select>");
    const location = UI.el("<select><option value=''>All locations</option>" + C.LOCATIONS.map((l) => "<option value='" + l.id + "'>" + l.name + "</option>").join("") + "</select>");
    const search = UI.el("<input placeholder='Search title or employer' />");
    industry.value = filters.industry;
    location.value = filters.location;
    search.value = filters.q;
    industry.onchange = () => { filters.industry = industry.value; render(); };
    location.onchange = () => { filters.location = location.value; render(); };
    search.onchange = () => { filters.q = search.value; render(); };
    filtersEl.appendChild(industry);
    filtersEl.appendChild(location);
    filtersEl.appendChild(search);
    viewEl.appendChild(filtersEl);
    const jobs = C.jobs.filter((job) => {
      if (filters.industry && job.industry !== filters.industry) return false;
      if (filters.location && job.location !== filters.location) return false;
      const q = filters.q.toLowerCase();
      if (q && (job.title + job.employer).toLowerCase().indexOf(q) < 0) return false;
      return true;
    }).sort((a, b) => Number(b.industry === state.careerInterest) - Number(a.industry === state.careerInterest)).slice(0, 24);
    jobs.forEach((job) => {
      const q = E.qualified(state, job);
      const card = UI.listing(job.title + " · " + job.employer, E.money(job.salaryMin) + "–" + E.money(job.salaryMax), [
        UI.button(q.ok ? "Interview" : "Not qualified", () => decide(E.lesson("job"), () => E.startInterview(state, job.id)), !q.ok),
      ]);
      card.querySelector("p").textContent = job.industry + " · " + job.location + (job.remote ? " · remote" : "") + " · needs " + job.education + " · " + job.experience + " years · " + job.stability + (q.ok ? "" : " · " + q.reason);
      viewEl.appendChild(card);
    });
  };

  views.Education = function () {
    viewEl.appendChild(UI.el("<h2>Education</h2>"));
    if (state.education && state.education.enrolled) {
      viewEl.appendChild(UI.el("<p>Enrolled in " + state.education.name + ". " + state.education.left + " months left. Performance " + Math.round(state.education.performance) + ". Tuition " + E.money(state.education.tuition) + ".</p>"));
      viewEl.appendChild(UI.button("Study more this month", () => { state.studyHours = 20; apply({ ok: true, message: "Study time increased. Performance depends on time and stress." }); }));
      viewEl.appendChild(UI.button("Apply for a scholarship", () => apply(E.applyScholarship(state)), true));
      viewEl.appendChild(UI.button("Withdraw", () => apply(E.withdrawProgram(state)), true));
    }
    viewEl.appendChild(UI.el("<p class='muted'>Credentials: " + (state.credentials.map((c) => c.name).join(", ") || "none yet") + "</p>"));
    C.programs.forEach((program) => {
      const trade = program.kind === "trade" || program.kind === "apprenticeship" || program.kind === "certificate" || program.kind === "technical";
      const enrolled = state.education && state.education.enrolled;
      const card = UI.listing(program.name, program.kind + " · " + program.months + " months", enrolled ? [
        UI.button("Change to this program", () => apply(E.changeMajor(state, program.id)), true),
      ] : [
        UI.button("Enroll", () => decide(E.lesson(trade ? "trade" : "school"), () => E.applyProgram(state, program.id, "cash"))),
        UI.button("Enroll with loan", () => decide(E.lesson(trade ? "trade" : "school"), () => E.applyProgram(state, program.id, "loan")), true),
        UI.button("Enroll with grant", () => decide(E.lesson(trade ? "trade" : "school"), () => E.applyProgram(state, program.id, "grant")), true),
      ]);
      card.querySelector("p").textContent = "Tuition " + E.money(program.tuition) + " a month" + (program.stipend ? " · stipend " + E.money(program.stipend) : "") + (program.admitGpa ? " · admission asks for a stronger record" : "");
      viewEl.appendChild(card);
    });
  };

  views.Housing = function () {
    viewEl.appendChild(UI.el("<h2>Housing</h2>"));
    viewEl.appendChild(UI.el("<p class='muted'>Renting keeps cash free and does not build ownership. Buying uses a down payment and adds a mortgage, taxes, and maintenance. Either can be the better fit.</p>"));
    if (state.housing) viewEl.appendChild(UI.el("<p>Living in " + state.housing.neighborhood + " · " + (state.housing.rent ? "rent " + E.money(state.housing.rent) : "owned, mortgage " + E.money(state.housing.mortgage || 0)) + " · commute " + (state.housing.commute || 0) + " min · insurance " + E.money(state.housing.insurance || 0) + "</p>"));
    if (state.ownedHome) {
      viewEl.appendChild(UI.button("Pay $500 extra principal", () => apply(E.extraMortgage(state, 500))));
      viewEl.appendChild(UI.button("Refinance", () => decide(E.lesson("refinance"), () => E.refinanceMortgage(state)), true));
      viewEl.appendChild(UI.button("Sell home", () => apply(E.sellHome(state)), true));
    }
    C.housing.filter((h) => h.location === state.location || !filters.location).slice(0, 20).forEach((home) => {
      const actions = [];
      if (home.rent) actions.push(UI.button("Apply to rent", () => decide(E.lesson("rent"), () => E.rentHome(state, home.id))));
      if (home.price) actions.push(UI.button("Buy", () => decide(E.lesson("buy"), () => E.buyHome(state, home.id)), true));
      const card = UI.listing(home.kind + " in " + home.neighborhood, home.rent ? "Rent " + E.money(home.rent) : "Price " + E.money(Math.round(home.price * state.economy.housing)), actions);
      card.querySelector("p").textContent = home.beds + " bed · " + home.baths + " bath · " + home.sqft + " sq ft · commute " + home.commute + " min · utilities " + E.money(home.utilities) + " · insurance " + E.money(home.insurance);
      viewEl.appendChild(card);
    });
  };

  views.Vehicles = function () {
    viewEl.appendChild(UI.el("<h2>Vehicles</h2>"));
    if (state.flags.lease) {
      viewEl.appendChild(UI.el("<p>Leased " + state.flags.lease.name + " · " + E.money(state.flags.lease.payment) + " a month · " + state.flags.lease.left + " months left. A lease does not build ownership.</p>"));
      viewEl.appendChild(UI.button("Return the lease", () => apply(E.returnLease(state)), true));
    }
    state.vehicles.forEach((car) => {
      const card = UI.listing(car.name, car.leased ? "Leased" : "Value " + E.money(car.value), car.leased ? [] : [UI.button("Sell", () => apply(E.sellVehicle(state, car.id)))]);
      card.querySelector("p").textContent = "Condition " + Math.round(car.condition) + " · " + car.mileage + " miles · insurance " + E.money(car.insurance);
      viewEl.appendChild(card);
    });
    C.vehicles.filter((car) => !state.vehicles.some((owned) => owned.id === car.id)).slice(0, 18).forEach((car) => {
      const card = UI.listing(car.year + " " + car.make + " " + car.model, E.money(car.price), [
        UI.button("Cash", () => apply(E.buyVehicle(state, car.id, "cash"))),
        UI.button("Finance", () => decide(E.lesson("finance"), () => E.buyVehicle(state, car.id, "finance")), true),
        UI.button("Lease", () => decide(E.lesson("lease"), () => E.buyVehicle(state, car.id, "lease")), true),
      ]);
      card.querySelector("p").textContent = car.category + " · " + car.mileage + " miles · condition " + car.condition + " · " + car.history + " · " + car.mpg + (car.powertrain === "electric" ? " mpge" : " mpg");
      viewEl.appendChild(card);
    });
  };

  views.Finances = function () {
    viewEl.appendChild(UI.el("<h2>Finances</h2>"));
    viewEl.appendChild(UI.el("<p>" + E.locOf(state).taxNote + " Federal income tax uses a simplified bracket model with a standard deduction. Payroll tax is modeled at 7.65%. This is not tax advice.</p>"));
    const sample = E.takeHome(state, state.job ? state.job.salary : 3000);
    viewEl.appendChild(UI.el("<p>On " + E.money(sample.gross) + " gross, estimated tax is " + E.money(sample.tax) + " and take-home is " + E.money(sample.net) + ".</p>"));
    viewEl.appendChild(UI.el("<p>Checking " + E.money(state.checking) + " · Savings " + E.money(state.savings) + " · Emergency " + E.money(state.emergency) + " · Credit score " + E.creditScore(state) + "</p>"));
    const budget = E.budgetSnapshot(state);
    viewEl.appendChild(UI.el("<p>Take-home " + E.money(budget.takeHome) + " · Housing " + E.money(budget.housing) + " · Car " + E.money(budget.car) + " · Food " + E.money(budget.food) + " · Insurance " + E.money(budget.insurance) + " · Debt " + E.money(budget.debt) + " · Money left " + E.money(budget.moneyLeft) + "</p>"));
    viewEl.appendChild(UI.button("Spend less on food", () => apply(E.adjustBudget(state, "food-down"))));
    viewEl.appendChild(UI.button("Spend more on food", () => apply(E.adjustBudget(state, "food-up")), true));
    viewEl.appendChild(UI.button("Move $200 to savings", () => decide(E.lesson("save"), () => E.transfer(state, "checking", "savings", 200))));
    viewEl.appendChild(UI.button("Move $200 to emergency fund", () => decide(E.lesson("save"), () => E.transfer(state, "checking", "emergency", 200)), true));
    state.debts.forEach((debt) => viewEl.appendChild(UI.el("<p>" + debt.name + ": " + E.money(debt.balance) + " at " + Math.round(debt.rate * 1000) / 10 + "% · payment " + E.money(debt.payment) + "</p>")));
    if (state.card) {
      viewEl.appendChild(UI.el("<p>Card balance " + E.money(state.card.balance) + " of " + E.money(state.card.limit) + ". Interest is " + Math.round(state.card.apr * 100) + "% a year.</p>"));
      viewEl.appendChild(UI.button("Pay $100 on the card", () => decide(E.lesson("credit"), () => E.payCard(state, 100))));
    }
    const canvas = UI.el("<canvas id='chart-cash'></canvas>");
    viewEl.appendChild(UI.el("<h3>Income and expenses</h3>"));
    viewEl.appendChild(canvas);
    UI.drawChart(canvas, state.history.expenses, "#b85c38");
  };

  views.Investments = function () {
    viewEl.appendChild(UI.el("<h2>Investments</h2>"));
    viewEl.appendChild(UI.el("<p>Prices are Simulated from the in-game market. They are not Live or Delayed quotes, and no outside price is invented as a real quote.</p>"));
    viewEl.appendChild(UI.el("<p>Index " + state.market.index + " · Bonds " + state.market.bond + " · Retirement " + E.money(state.retirement) + "</p>"));
    viewEl.appendChild(UI.button("Buy $500 index fund", () => decide(E.lesson("invest"), () => E.invest(state, "index", 500))));
    viewEl.appendChild(UI.button("Buy $500 bonds", () => decide(E.lesson("invest"), () => E.invest(state, "bond", 500)), true));
    viewEl.appendChild(UI.button("Buy $500 stock basket", () => decide(E.lesson("invest"), () => E.invest(state, "stock", 500)), true));
    viewEl.appendChild(UI.button("Contribute $200 to retirement", () => apply(E.contributeRetirement(state, 200))));
    viewEl.appendChild(UI.button("Withdraw $400 from retirement", () => apply(E.withdrawRetirement(state, 400)), true));
    if (!state.flags.retired) viewEl.appendChild(UI.button("Retire", () => apply(E.retire(state)), true));
    state.investments.forEach((h) => {
      viewEl.appendChild(UI.listing(h.kind, E.money(h.value), [UI.button("Sell", () => apply(E.sellInvest(state, h.kind)))]));
    });
    const canvas = UI.el("<canvas></canvas>");
    viewEl.appendChild(canvas);
    UI.drawChart(canvas, state.market.history);
    const yearly = (state.retirement || 0) * 0.04;
    viewEl.appendChild(UI.el("<p class='muted'>A rough retirement check: 4% of current retirement savings is about " + E.money(yearly) + " a year. This is an estimate, not a guarantee.</p>"));
  };

  views.Business = function () {
    viewEl.appendChild(UI.el("<h2>Business</h2>"));
    if (!state.business) {
      viewEl.appendChild(UI.el("<p>Startup cost depends on the category. It covers registration, equipment, and a small opening balance. A business can profit, stall, or fail.</p>"));
      ["consulting", "technology", "retail", "construction", "manufacturing", "transportation", "hospitality", "professional services"].forEach((cat) => {
        viewEl.appendChild(UI.button("Start " + cat, () => decide(E.lesson("business"), () => E.startBusiness(state, cat))));
      });
    } else {
      viewEl.appendChild(UI.el("<p>" + state.business.category + " · cash " + E.money(state.business.cash) + " · equipment " + E.money(state.business.equipment) + " · premises " + E.money(state.business.premises || 0) + " · employees " + state.business.employees + " · last profit " + E.money(state.business.profit) + (state.business.loan ? " · loan " + E.money(state.business.loan) : "") + "</p>"));
      viewEl.appendChild(UI.button("Hire", () => apply(E.businessAction(state, "hire"))));
      viewEl.appendChild(UI.button("Market", () => apply(E.businessAction(state, "market")), true));
      viewEl.appendChild(UI.button("Buy equipment", () => apply(E.businessAction(state, "equipment")), true));
      viewEl.appendChild(UI.button("Expand premises", () => apply(E.businessAction(state, "expand")), true));
      viewEl.appendChild(UI.button("Take a business loan", () => decide(E.lesson("credit"), () => E.businessAction(state, "loan")), true));
      viewEl.appendChild(UI.button("Close business", () => apply(E.businessAction(state, "close")), true));
    }
  };

  views.Relationships = function () {
    viewEl.appendChild(UI.el("<h2>Relationships</h2>"));
    viewEl.appendChild(UI.el("<p>Family " + Math.round(state.relationships.family) + " · Friends " + Math.round(state.relationships.friends) + " · Partner " + Math.round(state.relationships.partner) + (state.relationships.married ? " · married" : "") + " · Children " + state.children + "</p>"));
    viewEl.appendChild(UI.el("<p class='muted'>Health " + Math.round(state.health) + " · Stress " + Math.round(state.stress) + " · Free time " + Math.round(state.freeTime) + "</p>"));
  };

  views.Activities = function () {
    viewEl.appendChild(UI.el("<h2>Activities</h2>"));
    [["family", "Spend time with family"], ["friends", "See friends"], ["date", "Spend time with a partner"], ["hobby", "Hobby"], ["marry", "Marry"], ["child", "Have a child"]].forEach((row) => {
      viewEl.appendChild(UI.button(row[1], () => apply(E.relationshipAction(state, row[0]))));
    });
  };

  views.Events = function () {
    viewEl.appendChild(UI.el("<h2>Events</h2>"));
    if (state.pending) viewEl.appendChild(UI.button("Open the waiting decision", showEvent));
    else viewEl.appendChild(UI.el("<p class='muted'>No decision is waiting. Advancing time can pause for one.</p>"));
    state.timeline.filter((row) => row.text.indexOf(":") > 0).slice(0, 12).forEach((row) => viewEl.appendChild(UI.el("<p>" + row.text + "</p>")));
  };

  views.Timeline = function () {
    viewEl.appendChild(UI.el("<h2>Timeline</h2>"));
    state.timeline.forEach((row) => viewEl.appendChild(UI.el("<p><span class='muted'>Age " + row.age + " · " + E.MONTHS[row.month - 1] + " " + row.year + "</span><br>" + row.text + "</p>")));
  };

  views.Goals = function () {
    viewEl.appendChild(UI.el("<h2>Goals</h2>"));
    C.goals.forEach((goal) => {
      const done = state.achievements.includes(goal.id);
      viewEl.appendChild(UI.el("<p>" + (done ? "Reached · " : "") + goal.title + " · " + goal.horizon + "</p>"));
    });
    viewEl.appendChild(UI.el("<h3>Notes you have unlocked</h3>"));
    C.explanations.filter((item) => state.explanations.includes(item.id)).forEach((item) => {
      viewEl.appendChild(UI.el("<p><strong>" + item.title + ".</strong> " + item.text + "</p>"));
    });
  };

  views.Settings = function () {
    viewEl.appendChild(UI.el("<h2>Settings</h2>"));
    [1, 2, 3].forEach((n) => viewEl.appendChild(UI.button("Save to slot " + n, () => { state.slot = n; save(n); apply({ ok: true, message: "Saved to slot " + n + "." }); })));
    viewEl.appendChild(UI.button("Return to title", showTitle, true));
    if (!state.ended) viewEl.appendChild(UI.button("End this life and read the report", () => { apply(E.finishLife(state)); }, true));
  };

  function apply(result) {
    if (!result) return;
    const quiet = result.message === "Next question." || result.message === "Interview started." || result.message === "The next decision is ready.";
    if (result.message && !quiet) notice = result.message;
    if (result.message && !quiet && state.recent[0] !== result.message) {
      state.recent.unshift(result.message);
      state.recent = state.recent.slice(0, 8);
    }
    render();
    if (state.interview) showInterview();
    else if (state.lesson && state.lesson.after) showLesson(state.lesson, true);
    else if (state.scenarioResult || state.pendingScenario) {
      view = "Decision";
      render();
    } else if (state.pending) {
      view = "Decision";
      render();
    } else if (state.ended) showReport();
  }

  function showScenario() {
    const scenario = state.pendingScenario;
    if (!scenario) return;
    modal.hidden = false;
    document.getElementById("modal-title").textContent = scenario.title;
    const body = document.getElementById("modal-body");
    body.innerHTML = "<p>" + scenario.description + "</p><p class='muted'>The result uses the housing, job, savings, insurance, debt, and commute already chosen.</p>";
    if (scenario.choices && scenario.choices.length) {
      scenario.choices.forEach((choice) => {
        body.appendChild(UI.button(choice.label, () => {
          modal.hidden = true;
          const result = E.resolveScenario(state, choice.id);
          apply(result);
          if (result && result.result) showScenarioResult(result.result);
        }));
      });
      return;
    }
    body.appendChild(UI.button("See what changed", () => {
      modal.hidden = true;
      const result = E.resolveScenario(state);
      apply(result);
      if (result && result.result) showScenarioResult(result.result);
    }));
  }

  function showScenarioResult(result) {
    modal.hidden = false;
    document.getElementById("modal-title").textContent = result.title;
    const body = document.getElementById("modal-body");
    body.innerHTML = "<p>Cash changed by " + E.money(result.cashChange) + ". Stress changed by " + result.stressChange + ".</p>";
    result.because.forEach((line) => body.appendChild(UI.el("<p>" + line + "</p>")));
    body.appendChild(UI.button("Continue", () => {
      modal.hidden = true;
      render();
      if (state.pendingScenario) showScenario();
    }));
  }

  function showLesson(lesson, after) {
    if (!lesson) return;
    modal.hidden = false;
    document.getElementById("modal-title").textContent = after ? "What that choice changed" : lesson.title;
    const body = document.getElementById("modal-body");
    body.innerHTML = "";
    const card = UI.el("<div class='lesson-card'></div>");
    card.appendChild(UI.el("<p>" + (after ? lesson.after : lesson.before) + "</p>"));
    if (!after && lesson.later) card.appendChild(UI.el("<p class='muted'>" + lesson.later + "</p>"));
    body.appendChild(card);
    if (after) {
      state.lesson = null;
      body.appendChild(UI.button("Continue", () => {
        modal.hidden = true;
        render();
        if (state.pendingScenario || state.pending) {
          view = "Decision";
          render();
        } else if (state.ended) showReport();
      }));
    }
  }

  function decide(lesson, run) {
    const key = lesson && lesson.title;
    state.flags.taught = state.flags.taught || {};
    if (key && state.flags.taught[key]) {
      apply(run());
      return;
    }
    modal.hidden = false;
    document.getElementById("modal-title").textContent = lesson.title;
    const body = document.getElementById("modal-body");
    body.innerHTML = "";
    const card = UI.el("<div class='lesson-card'></div>");
    card.appendChild(UI.el("<p>" + lesson.before + "</p>"));
    if (lesson.later) card.appendChild(UI.el("<p class='muted'>" + lesson.later + "</p>"));
    body.appendChild(card);
    body.appendChild(UI.button(lesson.confirm || "Continue", () => {
      modal.hidden = true;
      const result = run();
      if (result && result.ok && lesson.after) {
        state.flags.taught[key] = true;
        const quietResult = result.message === "Interview started." || result.message === "Next question.";
        state.lesson = { title: lesson.title, after: lesson.after + (!quietResult && result.message ? " " + result.message : "") };
      }
      apply(result);
    }));
    body.appendChild(UI.button("Not now", () => { modal.hidden = true; }, true));
  }

  function showInterview() {
    const interview = state.interview;
    if (!interview) return;
    const question = interview.questions[interview.step];
    modal.hidden = false;
    document.getElementById("modal-title").textContent = "Interview";
    const body = document.getElementById("modal-body");
    body.innerHTML = "<p>" + question.q + "</p>";
    question.options.forEach((option) => {
      body.appendChild(UI.button(option.text, () => {
        modal.hidden = true;
        apply(E.answerInterview(state, option.id));
      }));
    });
  }

  function showEvent() {
    const event = state.pending;
    if (!event) return;
    modal.hidden = false;
    document.getElementById("modal-title").textContent = event.title;
    const body = document.getElementById("modal-body");
    body.innerHTML = "<p>" + event.description + "</p>";
    event.choices.forEach((choice, index) => {
      body.appendChild(UI.button(choice, () => {
        modal.hidden = true;
        apply(E.resolveEvent(state, index));
      }));
    });
  }

  function drawRetirementReport() {
    const report = state.report;
    viewEl.appendChild(UI.el("<p class='eyebrow'>Retirement report</p>"));
    viewEl.appendChild(UI.el("<h2>How this life ended</h2>"));
    viewEl.appendChild(UI.el("<p>Age reached: " + report.age + ".</p>"));
    viewEl.appendChild(UI.el("<p class='muted'>" + report.note + "</p>"));
    const strip = UI.el("<div class='money-strip'></div>");
    [["Cash", report.cash], ["Savings", report.savings], ["Retirement savings", report.retirement], ["Investments", report.investments], ["Home equity", report.homeEquity], ["Debt", report.debt], ["Monthly costs", report.monthlyCosts], ["Net worth", report.netWorth]].forEach((row) => {
      const item = UI.el("<div class='stat'><span></span><b></b></div>");
      item.querySelector("span").textContent = row[0];
      item.querySelector("b").textContent = E.money(row[1] || 0);
      strip.appendChild(item);
    });
    viewEl.appendChild(strip);
    viewEl.appendChild(UI.el("<p>Monthly costs at the start of adult life: " + E.money(report.monthlyCostsStart || 0) + ". Monthly costs at the ending: " + E.money(report.monthlyCosts || 0) + ".</p>"));
    viewEl.appendChild(UI.el("<p>Quality of life " + report.quality + ". This is not a money score.</p>"));
    viewEl.appendChild(UI.el("<h2>Earlier choices</h2>"));
    (report.earlierChoices || []).forEach((line) => viewEl.appendChild(UI.el("<p>" + line + "</p>")));
    if (!(report.earlierChoices || []).length) viewEl.appendChild(UI.el("<p>No opening choices were recorded.</p>"));
  }

  function showReport() {
    if (!state.report) return;
    modal.hidden = true;
    view = "Decision";
    render();
  }

  function advance(months) {
    if (months > 1 && !window.confirm("Advance " + months + " months? Time stops if a decision or emergency appears.")) return;
    const result = E.advance(state, months);
    apply(result);
  }

  document.getElementById("btn-new").addEventListener("click", showCreate);
  document.getElementById("btn-back").addEventListener("click", showTitle);
  document.getElementById("create-form").addEventListener("submit", (event) => {
    event.preventDefault();
    const interests = Array.from(document.querySelectorAll("#interest-list input:checked")).map((input) => input.value);
    const created = E.createLife({
      name: document.getElementById("create-name").value,
      location: document.getElementById("create-location").value,
      careerInterest: document.getElementById("create-career").value,
      scenario: document.getElementById("scenario-list").dataset.scenario || "independent",
      interests,
      age: 18,
    });
    created.slot = 1;
    start(created);
  });
  document.querySelectorAll("[data-advance]").forEach((btn) => {
    btn.addEventListener("click", () => advance(Number(btn.getAttribute("data-advance"))));
  });

  showTitle();
})();
