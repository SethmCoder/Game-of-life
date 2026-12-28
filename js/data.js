(function (root) {
  const DAYS = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];

  const STOCKS = [
    { symbol: "SBUX", name: "Starbucks Corporation" },
    { symbol: "AMZN", name: "Amazon.com, Inc." },
    { symbol: "MSFT", name: "Microsoft Corporation" },
    { symbol: "COST", name: "Costco Wholesale Corporation" },
    { symbol: "AAPL", name: "Apple Inc." },
    { symbol: "NKE", name: "Nike, Inc." },
  ];

  const MODES = {
    easy: {
      id: "easy",
      name: "Kid Budget",
      taxRate: 0,
      creditLimit: 180,
      apr: 0.12,
      lateFee: 12,
      snack: 3,
      foodWeek: { child: 8, teen: 14, adult: 22 },
      allowance: 12,
      phone: { child: 0, teen: 8, adult: 14 },
      utilities: 22,
      healthInsurance: 18,
      busPass: 12,
      familyShare: 24,
      childCost: 40,
      familyHelp: 90,
      savingsGoal: 40,
    },
    hard: {
      id: "hard",
      name: "Real Seattle Bills",
      taxRate: 0.12,
      creditLimit: 320,
      apr: 0.22,
      lateFee: 28,
      snack: 6,
      foodWeek: { child: 12, teen: 24, adult: 52 },
      allowance: 7,
      phone: { child: 0, teen: 16, adult: 32 },
      utilities: 70,
      healthInsurance: 85,
      busPass: 36,
      familyShare: 55,
      childCost: 110,
      familyHelp: 40,
      savingsGoal: 140,
    },
  };

  const HOUSING = {
    easy: [
      { id: "family", name: "Capitol Hill family house", kind: "family", monthly: 0, price: 0, blurb: "Home while you grow up. As an adult you can stay and chip in." },
      { id: "studio", name: "Capitol Hill studio", kind: "rent", monthly: 78, price: 0, blurb: "A small rental near Broadway. First month is due when you move in." },
      { id: "condo", name: "Belltown condo", kind: "buy", monthly: 18, price: 260, blurb: "Buy this condo with cash. After that you pay upkeep, not rent." },
      { id: "cottage", name: "Ballard cottage", kind: "buy", monthly: 14, price: 340, blurb: "A farther house. Buying takes more cash, then monthly upkeep." },
    ],
    hard: [
      { id: "family", name: "Capitol Hill family house", kind: "family", monthly: 0, price: 0, blurb: "Home while you grow up. As an adult, staying means a larger household share." },
      { id: "studio", name: "Capitol Hill studio", kind: "rent", monthly: 195, price: 0, blurb: "Rent is due every month. First month is due at move-in." },
      { id: "condo", name: "Belltown condo", kind: "buy", monthly: 42, price: 780, blurb: "A downtown condo for sale. Buying takes real cash, then monthly upkeep." },
      { id: "cottage", name: "Ballard cottage", kind: "buy", monthly: 36, price: 980, blurb: "A house across town. Higher price, then monthly upkeep." },
    ],
  };

  const JOBS = {
    easy: [
      { id: "cafe", name: "Pike Place cafe helper", place: "pike", stage: "teen", wage: 11, shiftHours: 3, blurb: "After-school shifts near the market." },
      { id: "market", name: "Market stall helper", place: "pike", stage: "teen", wage: 12, shiftHours: 3, blurb: "Help at a Pike Place stall." },
      { id: "office", name: "Downtown office helper", place: "jobs", stage: "adult", wage: 16, shiftHours: 4, blurb: "Adult office work downtown." },
    ],
    hard: [
      { id: "cafe", name: "Pike Place cafe crew", place: "pike", stage: "teen", wage: 13, shiftHours: 4, blurb: "Cafe shifts after school." },
      { id: "market", name: "Market associate", place: "pike", stage: "adult", wage: 15, shiftHours: 6, blurb: "Adult market job." },
      { id: "office", name: "Downtown office assistant", place: "jobs", stage: "adult", wage: 19, shiftHours: 6, blurb: "Higher downtown pay." },
    ],
  };

  const FOODS = {
    easy: [
      { id: "home", name: "Home-cooked groceries", days: 7, price: { child: 6, teen: 10, adult: 16 }, effect: "Cheapest full week of food." },
      { id: "fresh", name: "Pike Place groceries and fruit", days: 7, price: { child: 9, teen: 14, adult: 22 }, effect: "Same 7 days. Fruit costs extra and does not last longer." },
      { id: "takeout", name: "Takeout meals", days: 3, price: { child: 8, teen: 12, adult: 18 }, effect: "Fast, but only 3 days of food." },
      { id: "snack", name: "Snack only", days: 0, price: { child: 2, teen: 3, adult: 4 }, effect: "A treat. It does not replace meals." },
    ],
    hard: [
      { id: "home", name: "Home-cooked groceries", days: 7, price: { child: 9, teen: 16, adult: 36 }, effect: "Cheapest full week of food." },
      { id: "fresh", name: "Pike Place groceries and fruit", days: 7, price: { child: 13, teen: 22, adult: 48 }, effect: "Same 7 days as home cooking. Fruit costs more." },
      { id: "takeout", name: "Takeout meals", days: 3, price: { child: 12, teen: 18, adult: 32 }, effect: "Convenient and expensive. Only 3 days." },
      { id: "snack", name: "Snack only", days: 0, price: { child: 4, teen: 6, adult: 8 }, effect: "Does not count as a meal." },
    ],
  };

  const CARS = {
    easy: [
      { id: "hatch", name: "Used hatchback", price: 240, down: 50, payment: 24, months: 12, gas: 12, insurance: 10, blurb: "Lowest price and lowest monthly cost. Enough to cross the city." },
      { id: "sedan", name: "Family sedan", price: 460, down: 80, payment: 40, months: 14, gas: 18, insurance: 16, blurb: "More room, more gas, and a bigger payment." },
      { id: "wagon", name: "Newer wagon", price: 780, down: 130, payment: 58, months: 16, gas: 26, insurance: 24, blurb: "Nicest car. Payment, gas, and insurance take a big bite." },
    ],
    hard: [
      { id: "hatch", name: "Used hatchback", price: 980, down: 160, payment: 78, months: 14, gas: 36, insurance: 40, blurb: "Cheapest car, still a real monthly cost." },
      { id: "sedan", name: "Family sedan", price: 1700, down: 240, payment: 105, months: 18, gas: 46, insurance: 52, blurb: "Middle price. Payment plus gas and insurance add up." },
      { id: "wagon", name: "Newer wagon", price: 2800, down: 420, payment: 150, months: 20, gas: 62, insurance: 74, blurb: "High price and high monthly cost." },
    ],
  };

  const SCHOOLS = [
    { id: "public", name: "Stay in public school", blurb: "No extra tuition. You still need to show up." },
    { id: "clubs", name: "Public school plus clubs", blurb: "A small activity fee later. More practice with teams and time." },
  ];

  const KID_ITEMS = {
    easy: [
      { id: "comic", name: "Comic book", price: 4, blurb: "A fun buy. It does not feed you or help at school." },
      { id: "notebook", name: "School notebook", price: 3, blurb: "Useful for class. Cheaper than the comic." },
      { id: "snack", name: "Corner-store snack", price: 2, blurb: "A treat. It does not replace a meal." },
    ],
    hard: [
      { id: "comic", name: "Comic book", price: 7, blurb: "A fun buy. It does not feed you or help at school." },
      { id: "notebook", name: "School notebook", price: 5, blurb: "Useful for class. Cheaper than the comic." },
      { id: "snack", name: "Corner-store snack", price: 4, blurb: "A treat. It does not replace a meal." },
    ],
  };

  const PATHS = {
    easy: [
      { id: "uw", name: "University of Washington", short: "UW", tuition: 42, blurb: "A large public university in Seattle. Higher monthly tuition, and a campus many people recognize." },
      { id: "seattlecentral", name: "Seattle Central College", short: "Seattle Central", tuition: 16, blurb: "A community college. Lower tuition, and you can transfer later." },
      { id: "work", name: "Go to work", short: "Work", tuition: 0, blurb: "Skip college for now and take a job. You earn sooner, with no tuition bill." },
    ],
    hard: [
      { id: "uw", name: "University of Washington", short: "UW", tuition: 140, blurb: "A large public university in Seattle. Tuition is a real monthly cost." },
      { id: "seattlecentral", name: "Seattle Central College", short: "Seattle Central", tuition: 55, blurb: "A community college. Lower tuition than UW, and you can transfer later." },
      { id: "work", name: "Go to work", short: "Work", tuition: 0, blurb: "Start working now. No tuition, but no college credential yet." },
    ],
  };

  const KIDS_PLANS = [
    { id: "later", name: "Decide later", blurb: "You can wait until you are older." },
    { id: "yes", name: "Plan to have a child someday", blurb: "A child adds monthly care cost and uses time." },
    { id: "no", name: "Plan not to have a child", blurb: "No child-care cost. You can still change this later." },
  ];

  const PLACES = {
    parents: { id: "parents", name: "Parents", district: "Capitol Hill", x: 1124, z: 592, doorX: 1124, doorZ: 624, w: 70, h: 44, color: "#e7c7a4" },
    instructor: { id: "instructor", name: "Instructor", district: "Capitol Hill", x: 1028, z: 592, doorX: 1028, doorZ: 620, w: 52, h: 36, color: "#f0d7a2" },
    family: { id: "family", name: "Family House", district: "Capitol Hill", x: 1124, z: 478, doorX: 1124, doorZ: 512, w: 84, h: 52, color: "#efd2ae" },
    shop: { id: "shop", name: "Broadway Corner", district: "Capitol Hill", x: 1168, z: 668, doorX: 1168, doorZ: 698, w: 72, h: 42, color: "#d7b48c" },
    school: { id: "school", name: "Capitol Hill Elementary", district: "Capitol Hill", x: 1248, z: 468, doorX: 1248, doorZ: 502, w: 96, h: 50, color: "#d9c3a4" },
    highschool: { id: "highschool", name: "Garfield High School", district: "Capitol Hill", x: 1248, z: 640, doorX: 1248, doorZ: 676, w: 100, h: 54, color: "#cbb79a" },
    seattlecentral: { id: "seattlecentral", name: "Seattle Central College", district: "Capitol Hill", x: 960, z: 418, doorX: 960, doorZ: 452, w: 120, h: 52, color: "#c5d5e4" },
    studio: { id: "studio", name: "Capitol Hill studio", district: "Capitol Hill", x: 1160, z: 400, doorX: 1160, doorZ: 430, w: 64, h: 40, color: "#e4c9a8" },
    uw: { id: "uw", name: "University of Washington", district: "University District", x: 1240, z: 180, doorX: 1240, doorZ: 214, w: 130, h: 64, color: "#cbb6d8" },
    cottage: { id: "cottage", name: "Ballard cottage", district: "Ballard", x: 540, z: 140, doorX: 540, doorZ: 168, w: 64, h: 42, color: "#e0c4a0" },
    condo: { id: "condo", name: "Belltown condo", district: "Belltown", x: 400, z: 310, doorX: 400, doorZ: 338, w: 64, h: 44, color: "#c9d5e0" },
    housing: { id: "housing", name: "Housing Office", district: "Downtown", x: 560, z: 470, doorX: 560, doorZ: 500, w: 72, h: 44, color: "#d8cfc2" },
    bank: { id: "bank", name: "Downtown Bank", district: "Downtown", x: 680, z: 470, doorX: 680, doorZ: 500, w: 70, h: 44, color: "#d5dde4" },
    jobs: { id: "jobs", name: "Downtown Jobs Desk", district: "Downtown", x: 760, z: 600, doorX: 760, doorZ: 630, w: 78, h: 44, color: "#d9d1c4" },
    pike: { id: "pike", name: "Pike Place Market", district: "Pike Place", x: 340, z: 510, doorX: 340, doorZ: 542, w: 100, h: 56, color: "#e2b48a" },
    dealer: { id: "dealer", name: "Stewart Street Motors", district: "Auto row", x: 700, z: 900, doorX: 700, doorZ: 932, w: 110, h: 54, color: "#cfd6dc" },
    waterfront: { id: "waterfront", name: "Seattle Waterfront", district: "Waterfront", x: 250, z: 690, doorX: 250, doorZ: 718, w: 90, h: 40, color: "#b9cdd8" },
  };

  root.SeattleData = {
    DAYS, STOCKS, MODES, HOUSING, JOBS, FOODS, CARS, SCHOOLS, KIDS_PLANS, KID_ITEMS, PATHS, PLACES,
  };
})(typeof window !== "undefined" ? window : globalThis);
