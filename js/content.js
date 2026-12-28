(function (root) {
  const INDUSTRIES = [
    "aerospace", "aviation", "software", "technology", "healthcare", "finance",
    "construction", "engineering", "manufacturing", "government", "education",
    "transportation", "hospitality", "legal", "skilled trades", "scientific research",
  ];

  const FIELDS = [
    "aerospace", "mechanical", "electrical", "computer science", "software", "business",
    "finance", "medicine", "nursing", "law", "education", "construction", "aviation",
    "automotive", "electrical trades", "plumbing", "logistics",
  ];

  const LOCATIONS = [
    { id: "seattle", name: "Seattle", col: 1.18, wage: 1.12, taxNote: "Washington has no state income tax. Seattle sales tax is modeled at 10.35%." },
    { id: "tacoma", name: "Tacoma", col: 1.0, wage: 1.0, taxNote: "Washington has no state income tax. Local sales tax is modeled at 10.2%." },
    { id: "spokane", name: "Spokane", col: 0.86, wage: 0.9, taxNote: "Washington has no state income tax. Local sales tax is modeled at 9%." },
    { id: "portland", name: "Portland", col: 1.08, wage: 1.02, taxNote: "Oregon income tax is modeled as a simplified state bracket. This is not tax advice." },
  ];

  const SCENARIOS = [
    { id: "independent", name: "Independent", blurb: "Age 18, modest savings, no family help, and no career yet." },
    { id: "family", name: "Family Support", blurb: "Some family help at the start. It is not guaranteed to continue." },
    { id: "college", name: "College Student", blurb: "Already enrolled. Tuition is due, income is limited, and part-time work is possible." },
    { id: "trade", name: "Trade School", blurb: "A skilled-trade path with an apprenticeship instead of a four-year degree." },
    { id: "career", name: "Early Career", blurb: "A qualification and an entry-level job are already in place." },
    { id: "hardship", name: "Financial Difficulty", blurb: "Debt, thin savings, and high monthly costs." },
    { id: "founder", name: "Entrepreneur", blurb: "A business idea and limited starting capital." },
    { id: "military", name: "Military Service", blurb: "Enlistment, training pay, benefits, and a later civilian transition." },
  ];

  const INTERESTS = ["building", "care", "numbers", "outdoors", "teaching", "machines", "design", "service"];

  const OCCUPATIONS = [];
  const ladders = {
    aerospace: ["Aerospace intern", "Junior aerospace engineer", "Manufacturing engineer", "Senior aerospace engineer", "Principal engineer", "Engineering manager", "Aerospace director"],
    aviation: ["Ramp agent", "Aircraft mechanic", "Lead mechanic", "Maintenance supervisor", "Aviation manager"],
    software: ["Software intern", "Junior software engineer", "Software engineer", "Senior software engineer", "Staff engineer", "Engineering manager"],
    technology: ["IT support", "Systems administrator", "Network engineer", "Infrastructure lead", "Technology manager"],
    healthcare: ["Medical assistant", "Registered nurse", "Charge nurse", "Nurse manager", "Clinic director"],
    finance: ["Bank teller", "Financial analyst", "Senior analyst", "Finance manager", "Finance director"],
    construction: ["Construction laborer", "Carpenter", "Site lead", "Superintendent", "Construction manager"],
    engineering: ["Engineering technician", "Mechanical engineer", "Senior mechanical engineer", "Principal engineer", "Engineering manager"],
    manufacturing: ["Production worker", "Machine operator", "Production lead", "Plant supervisor", "Plant manager"],
    government: ["Office assistant", "Program specialist", "Analyst", "Program manager", "Department director"],
    education: ["Instructional aide", "Teacher", "Lead teacher", "Assistant principal", "Principal"],
    transportation: ["Delivery driver", "Dispatcher", "Logistics coordinator", "Fleet supervisor", "Operations manager"],
    hospitality: ["Line cook", "Shift lead", "Restaurant manager", "General manager", "Regional manager"],
    legal: ["Legal assistant", "Paralegal", "Associate", "Senior counsel", "Partner"],
    "skilled trades": ["Trade helper", "Apprentice electrician", "Journeyman electrician", "Master electrician", "Electrical contractor"],
    "scientific research": ["Lab assistant", "Research associate", "Scientist", "Senior scientist", "Research director"],
  };
  Object.keys(ladders).forEach((industry) => {
    ladders[industry].forEach((title, level) => {
      OCCUPATIONS.push({
        id: industry.replace(/\s+/g, "-") + "-" + level,
        industry,
        title,
        level,
        base: 2800 + level * 1100 + (industry === "software" || industry === "aerospace" || industry === "legal" ? 700 : 0),
        degree: level >= 2 && ["aerospace", "software", "engineering", "healthcare", "legal", "education", "scientific research", "finance"].includes(industry),
        trade: ["construction", "skilled trades", "aviation", "manufacturing"].includes(industry) && level >= 1,
      });
    });
  });

  const EMPLOYERS = ["Northline", "Harbor & Co", "Cascade Works", "Pike Systems", "Rainier Health", "Sound Transit Partners", "Olympic Fabrication", "Cedar Legal", "Ballard Kitchen", "Union Labs"];

  function jobListings() {
    const jobs = [];
    OCCUPATIONS.forEach((occ, index) => {
      for (let n = 0; n < 2; n += 1) {
        const loc = LOCATIONS[(index + n) % LOCATIONS.length];
        const spread = 400 + ((index * 37 + n * 90) % 900);
        jobs.push({
          id: "job-" + occ.id + "-" + n,
          occupationId: occ.id,
          employer: EMPLOYERS[(index + n) % EMPLOYERS.length],
          title: occ.title,
          industry: occ.industry,
          location: loc.id,
          remote: (occ.industry === "software" || occ.industry === "technology") && n === 1,
          salaryMin: Math.round(occ.base * loc.wage),
          salaryMax: Math.round((occ.base + spread) * loc.wage),
          education: occ.degree ? "degree" : occ.trade ? "trade" : "none",
          experience: occ.level,
          hours: occ.level === 0 ? 32 : 40,
          benefits: occ.level >= 1,
          vacation: 10 + occ.level * 2,
          retirementMatch: occ.level >= 2 ? 0.04 : 0.02,
          advancement: occ.level < ladders[occ.industry].length - 1,
          stability: occ.industry === "government" || occ.industry === "healthcare" ? "steady" : "market",
        });
      }
    });
    return jobs;
  }

  function educationPrograms() {
    const schools = [
      { school: "Seattle Central College", kind: "community", tuition: 420, months: 24, admit: 0 },
      { school: "University of Washington", kind: "public", tuition: 1400, months: 48, admit: 3.0 },
      { school: "Whitman College", kind: "private", tuition: 2800, months: 48, admit: 3.4 },
      { school: "South Seattle Trade School", kind: "trade", tuition: 380, months: 18, admit: 0 },
      { school: "Lake Washington Technical", kind: "technical", tuition: 510, months: 20, admit: 0 },
      { school: "Open Campus Online", kind: "online", tuition: 260, months: 16, admit: 0 },
      { school: "Cascade Certificate Center", kind: "certificate", tuition: 190, months: 6, admit: 0 },
      { school: "Puget Sound Apprenticeship", kind: "apprenticeship", tuition: 0, months: 36, admit: 0 },
    ];
    const programs = [];
    FIELDS.forEach((field, i) => {
      const a = schools[i % schools.length];
      const b = schools[(i + 3) % schools.length];
      [a, b].forEach((school, n) => {
        programs.push({
          id: "edu-" + field.replace(/\s+/g, "-") + "-" + n,
          name: field + " at " + school.school,
          field,
          school: school.school,
          kind: school.kind,
          tuition: school.kind === "apprenticeship" ? 0 : Math.round(school.tuition * (1 + (i % 4) * 0.08)),
          months: school.months,
          admitGpa: school.admit,
          stipend: school.kind === "apprenticeship" ? 2200 : 0,
        });
      });
    });
    programs.push({ id: "edu-nursing-clinical", name: "nursing clinical track at Seattle Central College", field: "nursing", school: "Seattle Central College", kind: "community", tuition: 640, months: 24, admitGpa: 2.5, stipend: 0 });
    programs.push({ id: "edu-aviation-maint", name: "aviation maintenance at South Seattle Trade School", field: "aviation", school: "South Seattle Trade School", kind: "trade", tuition: 470, months: 18, admitGpa: 0, stipend: 0 });
    programs.push({ id: "edu-law-prep", name: "law foundation at University of Washington", field: "law", school: "University of Washington", kind: "public", tuition: 2100, months: 36, admitGpa: 3.2, stipend: 0 });
    programs.push({ id: "edu-med-prep", name: "pre-medicine at University of Washington", field: "medicine", school: "University of Washington", kind: "public", tuition: 1800, months: 48, admitGpa: 3.3, stipend: 0 });
    programs.push({ id: "edu-cs-online", name: "software certificate online", field: "software", school: "Open Campus Online", kind: "online", tuition: 240, months: 12, admitGpa: 0, stipend: 0 });
    programs.push({ id: "edu-plumb-app", name: "plumbing apprenticeship", field: "plumbing", school: "Puget Sound Apprenticeship", kind: "apprenticeship", tuition: 0, months: 48, admitGpa: 0, stipend: 2400 });
    return programs;
  }

  function vehicles() {
    const cats = [
      ["economy", "Nimble", "Sparrow", 9000, 32],
      ["sedan", "Northline", "Alder", 16000, 28],
      ["hatchback", "Nimble", "Pebble", 12000, 34],
      ["suv", "Cascade", "Ridge", 24000, 22],
      ["truck", "Cascade", "Hauler", 28000, 18],
      ["sports", "Velo", "Arc", 32000, 20],
      ["luxury", "Velo", "Marin", 42000, 21],
      ["ev", "Volt", "Current", 30000, 110],
      ["hybrid", "Northline", "Leafway", 22000, 48],
      ["van", "Cascade", "Carry", 26000, 19],
    ];
    const list = [];
    cats.forEach((cat, i) => {
      for (let n = 0; n < 6; n += 1) {
        const year = 2014 + ((i + n) % 11);
        const age = 2026 - year;
        const miles = 8000 + age * 9000 + n * 1500;
        const condition = Math.max(0.45, 0.95 - age * 0.03 - n * 0.02);
        const price = Math.round(cat[3] * condition * Math.max(0.35, 1 - age * 0.045));
        list.push({
          id: "veh-" + cat[0] + "-" + n,
          category: cat[0],
          make: cat[1],
          model: cat[2],
          year,
          price: Math.max(2200, price),
          mileage: miles,
          condition: Math.round(condition * 100),
          history: n % 3 === 0 ? "one owner" : n % 3 === 1 ? "minor accident" : "fleet vehicle",
          reliability: Math.round(condition * 90),
          mpg: cat[4],
          powertrain: cat[0] === "ev" ? "electric" : cat[0] === "hybrid" ? "hybrid" : "gas",
          insurance: Math.round(70 + cat[3] / 400),
          maintenance: Math.round(40 + age * 6),
        });
      }
    });
    return list;
  }

  function housing() {
    const types = [
      ["apartment", 1450, 1, 1, 620],
      ["condo", 0, 2, 1, 880],
      ["townhouse", 0, 3, 2, 1200],
      ["house", 0, 3, 2, 1600],
      ["family", 0, 4, 2, 1900],
      ["luxury", 0, 3, 3, 2400],
    ];
    const hoods = ["Capitol Hill", "Ballard", "Beacon Hill", "Tacoma Hilltop", "Spokane South Hill", "Portland Alberta"];
    const list = [];
    for (let i = 0; i < 54; i += 1) {
      const type = types[i % types.length];
      const hood = hoods[i % hoods.length];
      const loc = hood.indexOf("Tacoma") >= 0 ? "tacoma" : hood.indexOf("Spokane") >= 0 ? "spokane" : hood.indexOf("Portland") >= 0 ? "portland" : "seattle";
      const rent = type[1] ? Math.round(type[1] * (0.9 + (i % 5) * 0.05) * (loc === "seattle" ? 1.15 : 1)) : Math.round(type[4] * 1.1);
      const price = type[1] ? 0 : Math.round((180000 + type[4] * 180 + (i % 7) * 12000) * (loc === "seattle" ? 1.25 : 1));
      list.push({
        id: "home-" + i,
        kind: type[0],
        location: loc,
        neighborhood: hood,
        rent: type[0] === "apartment" || i % 6 === 1 ? rent : 0,
        price,
        beds: type[2],
        baths: type[3],
        sqft: type[4] + (i % 4) * 40,
        utilities: 90 + type[2] * 25,
        taxRate: 0.009,
        insurance: 40 + type[2] * 12,
        maintenance: type[0] === "apartment" ? 0 : 80 + type[2] * 20,
        commute: 12 + (i % 6) * 6,
        condition: 60 + (i % 8) * 5,
      });
    }
    return list;
  }

  function events() {
    const templates = [
      ["financial", "Unexpected bill", "A bill arrived that was not in the budget.", ["Pay it from checking", "Use savings", "Put it on a card"]],
      ["career", "Out-of-state offer", "An employer offers a higher salary in another city.", ["Accept and relocate", "Ask to work remotely", "Request a relocation package", "Decline"]],
      ["education", "Course warning", "A class is slipping because work hours are high.", ["Cut work hours", "Ask for tutoring", "Keep the current pace"]],
      ["housing", "Lease renewal", "The landlord offers a renewal at a higher rent.", ["Renew", "Negotiate", "Move"]],
      ["transportation", "Car repair", "The vehicle needs a repair before it is reliable.", ["Repair now", "Delay and risk a breakdown", "Sell the vehicle"]],
      ["family", "Family request", "A relative asks for help with a cost.", ["Help with cash", "Help with time", "Decline"]],
      ["relationships", "Weekend plans", "Someone close wants more of your time.", ["Make time", "Keep the work schedule", "Suggest a cheaper plan"]],
      ["health", "Clinic visit", "A health issue needs attention.", ["See a clinician", "Wait", "Use urgent care"]],
      ["business", "Slow month", "Customers are quieter than planned.", ["Cut costs", "Spend on marketing", "Hold steady"]],
      ["economic", "Rate change", "Borrowing costs moved with the economy.", ["Refinance if eligible", "Pay extra on debt", "Wait"]],
    ];
    const list = [];
    for (let i = 0; i < 100; i += 1) {
      const t = templates[i % templates.length];
      list.push({
        id: "event-" + i,
        category: t[0],
        title: t[1],
        description: t[2],
        choices: t[3],
        minAge: 18,
        weight: 1 + (i % 3),
      });
    }
    return list;
  }

  function explanations() {
    const topics = [
      ["compound", "Compound interest", "Interest earned on earlier interest grows faster over time than a flat addition."],
      ["inflation", "Inflation", "If prices rise and pay does not, the same cash buys less."],
      ["debt", "Debt interest", "A longer loan can lower the monthly payment and raise the total interest."],
      ["credit", "Credit score", "On-time payments and low card balances help. Missed payments and maxed cards hurt."],
      ["taxes", "Taxes", "Pay is not the same as take-home pay. Tax depends on income, location, and payroll rules."],
      ["mortgage", "Mortgage", "A larger down payment reduces the loan and the interest paid over the term."],
      ["insurance", "Insurance", "Insurance trades a known premium for protection against a large loss."],
      ["invest", "Investments", "Higher expected return usually comes with a wider range of outcomes. No return is guaranteed."],
      ["retire", "Retirement", "Money saved earlier has more years to grow. Withdrawals later have to last."],
      ["career", "Career planning", "A qualification can open a door. Experience and the labor market still decide the offer."],
      ["opportunity", "Opportunity cost", "Choosing one path uses time and money that cannot also fund the other path."],
      ["emergency", "Emergency fund", "Cash set aside covers a repair or job loss without a new high-interest loan."],
      ["apr", "APR", "The annual rate is the price of borrowing. Compare APR, not only the monthly payment."],
      ["util", "Credit utilization", "Using most of a card limit can lower a score even if the bill is paid."],
      ["diversify", "Diversification", "One stock can rise or fall sharply. A mix of assets reduces the damage from one holding."],
      ["lease", "Lease", "A lease can lower the monthly cost and does not build ownership."],
      ["depr", "Depreciation", "Most vehicles lose value as they age and gain mileage." ],
      ["dti", "Debt payments", "Lenders compare monthly debt payments with income before approving a loan."],
      ["rent", "Renting", "Rent is a monthly housing cost. A deposit is cash set aside, not a purchase."],
      ["budget", "Budget", "A budget compares planned amounts with what actually happened."],
      ["payroll", "Payroll tax", "Social Security and Medicare come out of wages before the money reaches checking."],
      ["sales", "Sales tax", "Many purchases cost more than the sticker price because sales tax is added."],
      ["grant", "Grants", "A grant does not have to be repaid. A student loan does."],
      ["apprentice", "Apprenticeship", "An apprenticeship can pay wages while training, on a different path from a degree."],
      ["layoff", "Layoffs", "A job can end because of company or economy conditions, not only performance."],
      ["refi", "Refinance", "A lower rate can reduce interest. Closing costs can erase the savings if the loan is short."],
      ["match", "Retirement match", "An employer match is pay that arrives only if the employee contributes."],
      ["cashflow", "Business cash flow", "A business can show a profit on paper and still run short of cash."],
      ["healthcost", "Health costs", "Skipping care can save money now and raise the later cost."],
      ["move", "Moving", "A higher salary in another city can be offset by rent, moving costs, and distance from family."],
    ];
    return topics.map((row) => ({ id: row[0], title: row[1], text: row[2] }));
  }

  function goals() {
    const rows = [
      ["save-5k", "Save $5,000", "short"],
      ["debt-free-card", "Pay off the credit card", "short"],
      ["emergency", "Build a 3-month emergency fund", "medium"],
      ["first-job", "Hold a job for a year", "short"],
      ["finish-school", "Finish a program", "medium"],
      ["buy-car", "Own a reliable vehicle", "medium"],
      ["buy-home", "Buy a home", "long"],
      ["mortgage-free", "Own a home with no mortgage", "long"],
      ["promotion", "Earn a promotion", "medium"],
      ["senior", "Reach a senior role", "long"],
      ["change-industry", "Change industries", "medium"],
      ["start-business", "Start a business", "medium"],
      ["business-profit", "Run a profitable business year", "long"],
      ["travel", "Take a trip", "short"],
      ["marry", "Marry", "long"],
      ["child", "Have a child", "long"],
      ["family-time", "Keep family time steady for a year", "medium"],
      ["retire-60", "Be ready to retire before 60", "long"],
      ["retire-save", "Reach $250,000 in retirement savings", "long"],
      ["invest-10k", "Invest $10,000", "medium"],
      ["credit-700", "Reach a 700 credit score", "medium"],
      ["no-high-interest", "Clear debt above 12% APR", "medium"],
      ["relocate", "Relocate by choice", "medium"],
      ["return-school", "Return to education", "medium"],
      ["give", "Support family without missing rent", "short"],
    ];
    return rows.map((row) => ({ id: row[0], title: row[1], horizon: row[2] }));
  }

  function economicEvents() {
    return [
      { id: "recession", title: "Recession", inflation: -0.002, rates: -0.005, unemployment: 0.03, growth: -0.02 },
      { id: "boom", title: "Expansion", inflation: 0.002, rates: 0.002, unemployment: -0.015, growth: 0.02 },
      { id: "rate-hike", title: "Interest-rate increase", inflation: -0.001, rates: 0.007, unemployment: 0.005, growth: -0.005 },
      { id: "rate-cut", title: "Interest-rate cut", inflation: 0.001, rates: -0.006, unemployment: -0.004, growth: 0.006 },
      { id: "fuel-spike", title: "Fuel price spike", inflation: 0.004, rates: 0, unemployment: 0.002, growth: -0.004, fuel: 0.25 },
      { id: "fuel-drop", title: "Fuel price drop", inflation: -0.002, rates: 0, unemployment: 0, growth: 0.002, fuel: -0.15 },
      { id: "housing-heat", title: "Housing demand rises", inflation: 0.002, rates: 0.001, unemployment: 0, growth: 0.008, housing: 0.04 },
      { id: "housing-cool", title: "Housing demand cools", inflation: 0, rates: -0.001, unemployment: 0.004, growth: -0.004, housing: -0.03 },
      { id: "tech-hiring", title: "Technology hiring wave", inflation: 0.001, rates: 0, unemployment: -0.01, growth: 0.01, industry: "software" },
      { id: "factory-slow", title: "Manufacturing slowdown", inflation: 0, rates: 0, unemployment: 0.012, growth: -0.008, industry: "manufacturing" },
      { id: "health-demand", title: "Healthcare demand rises", inflation: 0.001, rates: 0, unemployment: -0.006, growth: 0.006, industry: "healthcare" },
      { id: "infra", title: "Infrastructure spending", inflation: 0.001, rates: 0.001, unemployment: -0.008, growth: 0.007, industry: "construction" },
      { id: "policy-wage", title: "Wage rule change", inflation: 0.002, rates: 0, unemployment: 0.003, growth: 0.001 },
      { id: "supply", title: "Supply disruption", inflation: 0.006, rates: 0.002, unemployment: 0.004, growth: -0.006 },
      { id: "tourism", title: "Travel season", inflation: 0.001, rates: 0, unemployment: -0.004, growth: 0.004, industry: "hospitality" },
      { id: "school-funding", title: "Education funding shift", inflation: 0, rates: 0, unemployment: 0, growth: 0.002, industry: "education" },
      { id: "credit-tight", title: "Credit tightens", inflation: 0, rates: 0.004, unemployment: 0.006, growth: -0.007 },
      { id: "credit-ease", title: "Credit eases", inflation: 0.001, rates: -0.003, unemployment: -0.003, growth: 0.005 },
      { id: "research", title: "Research grant cycle", inflation: 0, rates: 0, unemployment: -0.002, growth: 0.003, industry: "scientific research" },
      { id: "aviation-fuel", title: "Aviation fuel shock", inflation: 0.003, rates: 0, unemployment: 0.004, growth: -0.003, industry: "aviation", fuel: 0.18 },
    ];
  }

  root.LifeContent = {
    INDUSTRIES, FIELDS, LOCATIONS, SCENARIOS, INTERESTS, OCCUPATIONS, ladders,
    jobs: jobListings(),
    programs: educationPrograms(),
    vehicles: vehicles(),
    housing: housing(),
    events: events(),
    explanations: explanations(),
    goals: goals(),
    economicEvents: economicEvents(),
  };
})(typeof window !== "undefined" ? window : globalThis);
