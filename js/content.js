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
    const banks = {
      financial: [
        ["Utility catch-up", "The utility company says last winter was underbilled.", ["Pay from checking", "Use savings", "Ask for a payment plan"]],
        ["Tax adjustment", "A payroll correction changes this month's tax.", ["Pay the difference", "Use savings", "Dispute the notice"]],
        ["Insurance deductible", "A covered loss still leaves a deductible.", ["Pay the deductible", "Use the emergency fund", "Delay the repair"]],
        ["Phone replacement", "A phone fails and work messages depend on it.", ["Buy a modest replacement", "Repair the old one", "Borrow a spare"]],
        ["Gift request", "A family event expects a gift.", ["Give a modest gift", "Give time instead", "Skip it"]],
        ["Subscription pile", "Several subscriptions renewed at once.", ["Cancel the unused ones", "Keep them and pay", "Move the cost to a card"]],
        ["Side repair", "A household item breaks.", ["Replace it", "Repair it cheaply", "Do without for now"]],
        ["Parking fine", "A parking notice arrives.", ["Pay it", "Contest it", "Ignore it for now"]],
        ["Medical bill", "A clinic bill is higher than the estimate.", ["Pay it", "Ask for a payment plan", "Use savings"]],
        ["Friend loan", "A friend asks to borrow money.", ["Lend a small amount", "Decline", "Offer help without cash"]],
      ],
      career: [
        ["Out-of-state offer", "An employer offers a higher salary in another city.", ["Accept and relocate", "Ask to work remotely", "Request a relocation package", "Decline"]],
        ["Shift change", "The schedule moves to earlier hours.", ["Accept the new hours", "Ask to keep the old shift", "Look for another role"]],
        ["Difficult manager", "A manager questions a recent decision in front of others.", ["Ask for a private follow-up", "Defend the decision immediately", "Let it pass"]],
        ["Training offer", "The employer offers paid training.", ["Take the training", "Decline to protect free time", "Ask to do it next quarter"]],
        ["Overtime request", "The team asks for extra hours this month.", ["Take the overtime", "Decline", "Offer a shorter extra shift"]],
        ["Peer conflict", "A colleague disagrees with your approach.", ["Talk it through", "Escalate to a manager", "Avoid the topic"]],
        ["Review season", "A performance review is due.", ["Prepare examples", "Ask for a raise with the review", "Wait for the manager"]],
        ["Restructuring rumor", "The company may cut a team.", ["Update the resume", "Ask the manager directly", "Wait"]],
        ["Remote request", "You want more remote days.", ["Ask for two remote days", "Keep the current arrangement", "Look for a remote listing"]],
        ["Bonus decision", "A small bonus is offered as cash or extra vacation.", ["Take the cash", "Take the vacation", "Split the difference"]],
      ],
      education: [
        ["Course warning", "A class is slipping because work hours are high.", ["Cut work hours", "Ask for tutoring", "Keep the current pace"]],
        ["Group project", "A group project needs more of your evenings.", ["Take the lead", "Do only your share", "Ask the instructor for a different group"]],
        ["Scholarship window", "A scholarship application is open.", ["Apply", "Skip it", "Ask an instructor for a reference first"]],
        ["Failed quiz", "A quiz score pulls the course average down.", ["Study more", "Ask for office hours", "Keep the current pace"]],
        ["Major doubt", "The current field feels like a poor fit.", ["Stay and finish", "Change major", "Talk with an advisor"]],
        ["Campus job", "A campus job opens with fewer hours than outside work.", ["Take the campus job", "Keep the current job", "Do both for a month"]],
        ["Book cost", "Required materials cost more than planned.", ["Buy them", "Borrow them", "Use older copies"]],
        ["Exam week", "Exams land in the same week as a work deadline.", ["Ask work for lighter hours", "Study late", "Ask to move one exam"]],
        ["Transfer credit", "A prior course might count toward the program.", ["Request the credit", "Retake the course", "Leave it"]],
        ["Advisor meeting", "An advisor wants to review progress.", ["Meet and adjust the plan", "Skip the meeting", "Send a written update"]],
      ],
      housing: [
        ["Lease renewal", "The landlord offers a renewal at a higher rent.", ["Renew", "Negotiate", "Move"]],
        ["Repair request", "A leak needs a decision.", ["Ask the landlord to fix it", "Pay for a quick repair", "Wait"]],
        ["Neighbor noise", "Noise is cutting into sleep.", ["Talk with the neighbor", "Ask the landlord", "Ignore it"]],
        ["Rent due early", "The lease says rent is due before payday.", ["Use savings", "Ask for a short delay", "Pay from checking and skip another cost"]],
        ["Roommate offer", "Someone offers to share housing costs.", ["Accept a roommate", "Decline", "Try it for three months"]],
        ["Utility spike", "A cold month raised the utility bill.", ["Pay it", "Cut other spending", "Ask about a budget plan"]],
        ["Move notice", "A better listing appears in the same city.", ["Apply", "Stay", "Negotiate current rent first"]],
        ["Inspection", "The building schedules an inspection.", ["Prepare the unit", "Ask to reschedule", "Ignore the notice"]],
        ["Deposit question", "A past landlord delays a deposit.", ["Follow up", "Let it go", "Ask for a written reason"]],
        ["Insurance gap", "Renter insurance lapsed.", ["Renew it", "Stay uninsured", "Shop for a cheaper policy"]],
      ],
      transportation: [
        ["Car repair", "The vehicle needs a repair before it is reliable.", ["Repair now", "Delay and risk a breakdown", "Sell the vehicle"]],
        ["Tire wear", "The tires are close to unsafe.", ["Replace the tires", "Drive carefully a bit longer", "Use transit this month"]],
        ["Fuel spike", "Fuel costs jumped.", ["Pay the higher cost", "Drive less", "Check transit"]],
        ["Accident scare", "A close call shows the car needs attention.", ["Get it inspected", "Keep driving", "Park it for a week"]],
        ["Registration", "Vehicle registration is due.", ["Pay it", "Delay and risk a fine", "Sell the vehicle"]],
        ["Parking cost", "A new parking fee appears near work.", ["Pay for parking", "Walk or take transit", "Ask about a work pass"]],
        ["Battery", "The car struggles to start.", ["Replace the battery", "Jump it for now", "Sell the car"]],
        ["Insurance renewal", "The insurance premium changed.", ["Renew", "Shop for another policy", "Raise the deductible"]],
        ["Commute change", "Road work lengthens the commute.", ["Leave earlier", "Ask to shift hours", "Move closer later"]],
        ["Recall notice", "A recall covers a part on the car.", ["Take it in", "Wait", "Sell before the visit"]],
      ],
      family: [
        ["Family request", "A relative asks for help with a cost.", ["Help with cash", "Help with time", "Decline"]],
        ["Visit home", "Family asks for a visit.", ["Go", "Send a shorter visit", "Stay and work"]],
        ["Care need", "A relative needs help for a few weeks.", ["Help in person", "Help with money", "Decline"]],
        ["Sibling news", "A sibling shares a hard month.", ["Call and listen", "Offer money", "Wait"]],
        ["Holiday plan", "A holiday needs a plan.", ["Host modestly", "Travel", "Keep it small"]],
        ["Parent advice", "A parent questions a money choice.", ["Talk it through", "Ignore it", "Ask for their numbers"]],
        ["Family move", "Family may move farther away.", ["Help with the move", "Stay out of it", "Offer a place to stay"]],
        ["Shared bill", "A family bill was left unpaid.", ["Cover part of it", "Help them call the company", "Decline"]],
        ["Celebration", "A family celebration is coming.", ["Attend", "Send a gift", "Skip it"]],
        ["Old promise", "You once promised to help with a project.", ["Keep the promise", "Renegotiate", "Decline"]],
      ],
      relationships: [
        ["Weekend plans", "Someone close wants more of your time.", ["Make time", "Keep the work schedule", "Suggest a cheaper plan"]],
        ["Hard conversation", "A friend wants to talk about a conflict.", ["Make time", "Postpone", "Write instead"]],
        ["New friend", "A coworker invites you out.", ["Go", "Decline", "Suggest a cheaper plan"]],
        ["Distance", "A friend moved away.", ["Plan a visit", "Keep in touch cheaply", "Let it fade"]],
        ["Partner schedule", "A partner's hours changed.", ["Adjust your evenings", "Keep your schedule", "Talk about a shared plan"]],
        ["Birthday", "A close birthday is this month.", ["Plan something", "Send a note", "Skip it"]],
        ["Argument", "A disagreement is still unresolved.", ["Talk it through", "Give it time", "Ask a friend to mediate"]],
        ["Invitation", "You are invited to a wedding.", ["Go", "Send a gift only", "Decline"]],
        ["Quiet month", "Friends have been hard to reach.", ["Reach out", "Wait", "Join a local group"]],
        ["Support ask", "A friend asks for help moving.", ["Help", "Help for an hour", "Decline"]],
      ],
      health: [
        ["Clinic visit", "A health issue needs attention.", ["See a clinician", "Wait", "Use urgent care"]],
        ["Sleep debt", "Short sleep is showing up at work.", ["Protect sleep", "Push through", "Ask for a lighter week"]],
        ["Dental pain", "A tooth hurts.", ["See a dentist", "Wait", "Use urgent care"]],
        ["Checkup due", "A routine checkup is overdue.", ["Book it", "Skip this year", "Book a cheaper clinic"]],
        ["Stress week", "Stress is high after several long days.", ["Take a day off", "Keep the schedule", "Talk with someone"]],
        ["Injury", "A minor injury limits activity.", ["Rest and get it checked", "Keep working", "Use urgent care"]],
        ["Prescription", "A prescription needs a refill.", ["Refill it", "Wait", "Ask about a cheaper option"]],
        ["Exercise gap", "Activity has dropped.", ["Start a short routine", "Leave it", "Join a friend"]],
        ["Food stretch", "Meals have been rushed and expensive.", ["Cook more", "Keep buying ready meals", "Plan a cheaper week"]],
        ["Burnout sign", "Work feels harder than the hours suggest.", ["Take leave if available", "Push through", "Talk with the manager"]],
      ],
      business: [
        ["Slow month", "Customers are quieter than planned.", ["Cut costs", "Spend on marketing", "Hold steady"]],
        ["Late invoice", "A customer has not paid.", ["Follow up", "Offer a payment plan", "Write it off"]],
        ["Equipment fault", "A key tool failed.", ["Repair it", "Replace it", "Pause that work"]],
        ["Supplier price", "A supplier raised prices.", ["Pay the new price", "Find another supplier", "Raise your own price"]],
        ["Hiring need", "Demand is higher than one person can cover.", ["Hire", "Turn work away", "Work longer yourself"]],
        ["Tax filing", "A business tax payment is due.", ["Pay it", "Use business cash reserves", "Ask for a short delay"]],
        ["Bad review", "A public review criticizes the work.", ["Reply and fix the issue", "Ignore it", "Offer a partial refund"]],
        ["Premises renewal", "The business premises can be renewed.", ["Renew", "Negotiate", "Move the business"]],
        ["Cash crunch", "Payroll is due before a large invoice clears.", ["Use personal cash", "Take a business loan", "Delay a purchase"]],
        ["New competitor", "A similar business opened nearby.", ["Compete on service", "Cut prices", "Hold steady"]],
      ],
      economic: [
        ["Rate change", "Borrowing costs moved with the economy.", ["Refinance if eligible", "Pay extra on debt", "Wait"]],
        ["Hiring freeze", "Local employers slowed hiring.", ["Keep the current job", "Look anyway", "Build savings"]],
        ["Price jump", "Everyday prices rose faster than pay.", ["Trim spending", "Ask for more hours", "Hold the budget"]],
        ["Housing demand", "Rents in the area moved.", ["Check listings", "Stay put", "Ask about renewal early"]],
        ["Industry growth", "One industry is hiring faster than others.", ["Look at that industry", "Stay in the current field", "Study for it"]],
        ["Recession sign", "Unemployment ticked up.", ["Build the emergency fund", "Keep spending as planned", "Look for steadier work"]],
        ["Fuel policy", "A fuel rule changed commuting costs.", ["Drive less", "Absorb the cost", "Check transit"]],
        ["Credit tightening", "Lenders are stricter this season.", ["Avoid a new loan", "Apply anyway", "Pay down a balance first"]],
        ["Wage rule", "A local wage rule changed entry pay.", ["Check new listings", "Stay put", "Ask about the current job"]],
        ["Market drop", "Simulated investment prices fell.", ["Hold", "Buy more", "Sell some"]],
      ],
    };
    const list = [];
    Object.keys(banks).forEach((category) => {
      banks[category].forEach((row, index) => {
        list.push({
          id: category + "-" + index,
          category,
          title: row[0],
          description: row[1],
          choices: row[2],
          minAge: 18,
          weight: 1,
        });
      });
    });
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
