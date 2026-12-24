(function (root) {
  const DAYS = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];

  const STOCKS = [
    { symbol: "AAPL", name: "Apple Inc." },
    { symbol: "MSFT", name: "Microsoft Corporation" },
    { symbol: "DIS", name: "The Walt Disney Company" },
    { symbol: "NKE", name: "Nike, Inc." },
    { symbol: "SBUX", name: "Starbucks Corporation" },
    { symbol: "KO", name: "The Coca-Cola Company" },
  ];

  const MODES = {
    easy: {
      id: "easy",
      name: "Easy Street",
      taxRate: 0,
      creditLimit: 120,
      apr: 0.12,
      lateFee: 12,
      snack: 3,
      foodWeek: { child: 8, teen: 14, adult: 22 },
      allowance: 12,
      phone: { child: 0, teen: 8, adult: 12 },
      utilities: 18,
      healthInsurance: 16,
      busPass: 10,
      bikePrice: 40,
      carPrice: 640,
      carDown: 80,
      carPayment: 40,
      carMonths: 16,
      gas: 16,
      carInsurance: 14,
      familyShare: 20,
      childCost: 35,
      savingsGoal: 40,
      courses: {
        basics: { id: "basics", name: "Money basics", cost: 8, sessions: 2, unlocks: "clerk", stage: "teen" },
        skill: { id: "skill", name: "Customer skills", cost: 14, sessions: 2, unlocks: "office", stage: "adult" },
      },
    },
    hard: {
      id: "hard",
      name: "Real Bills",
      taxRate: 0.12,
      creditLimit: 280,
      apr: 0.22,
      lateFee: 28,
      snack: 6,
      foodWeek: { child: 12, teen: 22, adult: 48 },
      allowance: 7,
      phone: { child: 0, teen: 14, adult: 28 },
      utilities: 55,
      healthInsurance: 70,
      busPass: 32,
      bikePrice: 0,
      carPrice: 1600,
      carDown: 220,
      carPayment: 95,
      carMonths: 18,
      gas: 42,
      carInsurance: 48,
      familyShare: 45,
      childCost: 90,
      savingsGoal: 120,
      courses: {
        basics: { id: "basics", name: "Workplace certificate", cost: 60, sessions: 2, unlocks: "office", stage: "teen" },
        skill: { id: "skill", name: "Lead training", cost: 110, sessions: 3, unlocks: "lead", stage: "adult" },
      },
    },
  };

  const HOUSING = {
    easy: [
      { id: "family", name: "Family house", kind: "family", monthly: 0, price: 0, building: "family", blurb: "Home while you grow up. As an adult you can stay and chip in." },
      { id: "cottage", name: "Garden cottage", kind: "rent", monthly: 70, price: 0, building: "cottage", blurb: "A small rental. First month is due when you move in." },
      { id: "oak", name: "Oak house", kind: "buy", monthly: 12, price: 240, building: "oak", blurb: "Buy this house with cash. After that you pay upkeep, not rent." },
      { id: "built", name: "House you built", kind: "built", monthly: 10, price: 180, building: "built", blurb: "Build on the empty lot. You own it and pay upkeep." },
    ],
    hard: [
      { id: "family", name: "Family house", kind: "family", monthly: 0, price: 0, building: "family", blurb: "Home while you grow up. As an adult, staying means a larger household share." },
      { id: "cottage", name: "Garden cottage", kind: "rent", monthly: 180, price: 0, building: "cottage", blurb: "Rent is due every month. First month is due at move-in." },
      { id: "oak", name: "Oak house", kind: "buy", monthly: 28, price: 720, building: "oak", blurb: "A house for sale. Buying takes real cash, then monthly upkeep." },
      { id: "built", name: "House you built", kind: "built", monthly: 22, price: 540, building: "built", blurb: "Materials and labor for a small house on the empty lot." },
    ],
  };

  const CAREERS = [
    { id: "food", name: "Food service", blurb: "Cafes hire early. Pay starts lower, and training is light." },
    { id: "retail", name: "Retail", blurb: "Stores pay a bit more once you learn the register." },
    { id: "office", name: "Office work", blurb: "Higher pay later. It needs a course first." },
    { id: "care", name: "Care work", blurb: "Helping at the Health Desk. Steady pay, needs a short course." },
  ];

  const JOBS = {
    easy: [
      { id: "cafe", career: "food", name: "Cafe helper", place: "cafe", stage: "teen", wage: 8, shiftHours: 3, need: null, training: "No course. Show up and learn on the shift.", blurb: "After-school shifts at Sunny Cafe." },
      { id: "market", career: "retail", name: "Market helper", place: "market", stage: "teen", wage: 9, shiftHours: 3, need: null, training: "No course yet. A later clerk job needs Money basics.", blurb: "Bag groceries and restock shelves." },
      { id: "clerk", career: "retail", name: "Market clerk", place: "market", stage: "teen", wage: 11, shiftHours: 4, need: "basics", training: "Money basics at Maple High, $8 and 2 study visits.", blurb: "Register work after the basics course." },
      { id: "office", career: "office", name: "Office helper", place: "office", stage: "adult", wage: 13, shiftHours: 4, need: "skill", training: "Customer skills at Maple High, $14 and 2 study visits.", blurb: "Adult office job with better pay." },
      { id: "aide", career: "care", name: "Health aide", place: "clinic", stage: "adult", wage: 14, shiftHours: 4, need: "basics", training: "Money basics is enough to start. Later training can raise pay.", blurb: "Help at the Health Desk." },
    ],
    hard: [
      { id: "cafe", career: "food", name: "Cafe crew", place: "cafe", stage: "teen", wage: 11, shiftHours: 4, need: null, training: "No course. Teen pay is steadier than allowance.", blurb: "Cafe shifts after school." },
      { id: "market", career: "retail", name: "Grocery associate", place: "market", stage: "adult", wage: 14, shiftHours: 6, need: null, training: "No course. Adult hours are longer.", blurb: "Adult grocery job." },
      { id: "office", career: "office", name: "Office assistant", place: "office", stage: "adult", wage: 17, shiftHours: 6, need: "basics", training: "Workplace certificate, $60 and 2 study visits.", blurb: "Office pay after the certificate." },
      { id: "lead", career: "office", name: "Shift lead", place: "office", stage: "adult", wage: 22, shiftHours: 6, need: "skill", training: "Lead training, $110 and 3 study visits.", blurb: "Best office pay in town." },
      { id: "aide", career: "care", name: "Clinic aide", place: "clinic", stage: "adult", wage: 16, shiftHours: 6, need: "basics", training: "Workplace certificate first.", blurb: "Care work with mid-level pay." },
    ],
  };

  const FOODS = {
    easy: [
      { id: "home", name: "Home-cooked groceries", days: 7, price: { child: 6, teen: 10, adult: 16 }, effect: "Cheapest way to stay fed. Covers 7 days, so school and work stay open." },
      { id: "fresh", name: "Groceries and fruit", days: 7, price: { child: 9, teen: 14, adult: 22 }, effect: "Same 7 days as home cooking. You pay extra for fruit. It does not last longer." },
      { id: "takeout", name: "Takeout meals", days: 3, price: { child: 8, teen: 12, adult: 18 }, effect: "Fast, but it only covers 3 days. You will need food again soon." },
      { id: "snack", name: "Snack only", days: 0, price: { child: 2, teen: 3, adult: 4 }, effect: "A treat. It does not replace meals, so hunger can still stop school or work." },
    ],
    hard: [
      { id: "home", name: "Home-cooked groceries", days: 7, price: { child: 9, teen: 16, adult: 36 }, effect: "Cheapest full week of food. Skip it and you cannot study or work." },
      { id: "fresh", name: "Groceries and fruit", days: 7, price: { child: 13, teen: 22, adult: 48 }, effect: "Same 7 days as home cooking. The fruit costs more and does not last longer." },
      { id: "takeout", name: "Takeout meals", days: 3, price: { child: 12, teen: 18, adult: 32 }, effect: "Convenient and expensive. Only 3 days of food." },
      { id: "snack", name: "Snack only", days: 0, price: { child: 4, teen: 6, adult: 8 }, effect: "Does not count as a meal." },
    ],
  };

  const CARS = {
    easy: [
      { id: "hatch", name: "Used hatchback", price: 280, down: 40, payment: 22, months: 12, gas: 10, insurance: 8, blurb: "Lowest price and lowest monthly cost. Fine for getting to work." },
      { id: "sedan", name: "Family sedan", price: 520, down: 70, payment: 38, months: 14, gas: 16, insurance: 14, blurb: "More room, more gas, and a bigger payment." },
      { id: "wagon", name: "Newer wagon", price: 860, down: 120, payment: 55, months: 16, gas: 24, insurance: 22, blurb: "Nicest car. The payment, gas, and insurance take a big bite." },
    ],
    hard: [
      { id: "hatch", name: "Used hatchback", price: 900, down: 140, payment: 70, months: 14, gas: 32, insurance: 36, blurb: "Cheapest car, still a real monthly cost." },
      { id: "sedan", name: "Family sedan", price: 1600, down: 220, payment: 95, months: 18, gas: 42, insurance: 48, blurb: "Middle price. Payment plus gas and insurance add up." },
      { id: "wagon", name: "Newer wagon", price: 2600, down: 400, payment: 140, months: 20, gas: 58, insurance: 70, blurb: "High price and high monthly cost. Easy to become house-poor and car-poor." },
    ],
  };

  const TRAVEL = {
    walk: { id: "walk", name: "Walk", speed: 1.85, minutesPerTile: 1.7, energyPerTile: 0.92 },
    bike: { id: "bike", name: "Bike", speed: 3.5, minutesPerTile: 0.95, energyPerTile: 0.38 },
    bus: { id: "bus", name: "Bus", speed: 5.1, minutesPerTile: 0.58, energyPerTile: 0.1 },
    car: { id: "car", name: "Car", speed: 7.2, minutesPerTile: 0.36, energyPerTile: 0.04 },
  };

  const VACATIONS = {
    easy: [
      {
        id: "day",
        name: "Day trip to Riverside Park",
        days: 1,
        blurb: "A local day out. Walking is possible, but a ride saves time and energy.",
        options: {
          walk: { price: 6, energy: 28, note: "Walk both ways. Cheapest, and it uses the most energy." },
          bike: { price: 6, energy: 12, note: "Ride your bike. No fare, some energy." },
          bus: { price: 11, energy: 6, note: "Bus tickets both ways. Fare is in the price." },
          car: { price: 14, energy: 3, note: "Drive. Gas money, and you need a car." },
        },
      },
      {
        id: "nearby",
        name: "Nearby trip to Mill Town",
        days: 2,
        blurb: "A neighboring town. Walking is too far for this trip.",
        options: {
          bike: { price: 18, energy: 22, note: "Bike there and back. Slow, no ticket." },
          bus: { price: 26, energy: 8, note: "Bus ticket. Cheaper than driving." },
          car: { price: 34, energy: 4, note: "Drive. Gas and parking." },
        },
      },
      {
        id: "far",
        name: "Farther trip to Lake Harbor",
        days: 4,
        blurb: "A longer stay. The cost competes with bills and savings.",
        options: {
          bus: { price: 58, energy: 10, note: "Long bus ride. Cheaper than a car trip." },
          car: { price: 74, energy: 5, note: "Drive and stay over. Highest cost, easiest travel." },
        },
      },
    ],
    hard: [
      {
        id: "day",
        name: "Day trip to Riverside Park",
        days: 1,
        blurb: "A local day out. Walking is possible, but a ride saves time and energy.",
        options: {
          walk: { price: 12, energy: 28, note: "Walk both ways. Cheapest, and it uses the most energy." },
          bike: { price: 12, energy: 12, note: "Ride a bike. No fare, some energy." },
          bus: { price: 22, energy: 6, note: "Bus tickets both ways. Fare is in the price." },
          car: { price: 28, energy: 3, note: "Drive. Gas money, and you need a car." },
        },
      },
      {
        id: "nearby",
        name: "Nearby trip to Mill Town",
        days: 2,
        blurb: "A neighboring town. Walking is too far for this trip.",
        options: {
          bus: { price: 54, energy: 8, note: "Bus ticket. Cheaper than driving." },
          car: { price: 72, energy: 4, note: "Drive. Gas and parking." },
        },
      },
      {
        id: "far",
        name: "Farther trip to Lake Harbor",
        days: 4,
        blurb: "A longer stay. The cost competes with bills and savings.",
        options: {
          bus: { price: 140, energy: 10, note: "Long bus ride. Cheaper than a car trip." },
          car: { price: 180, energy: 5, note: "Drive and stay over. Highest cost, easiest travel." },
        },
      },
    ],
  };

  const PLACES = {
    family: { id: "family", name: "Family House" },
    cottage: { id: "cottage", name: "Garden Cottage" },
    oak: { id: "oak", name: "Oak House" },
    built: { id: "built", name: "Your Built House" },
    elementary: { id: "elementary", name: "Maple Elementary" },
    highschool: { id: "highschool", name: "Maple High School" },
    housing: { id: "housing", name: "Housing Office" },
    bank: { id: "bank", name: "Maple Bank" },
    broker: { id: "broker", name: "Maple Brokerage" },
    jobs: { id: "jobs", name: "Job Board" },
    market: { id: "market", name: "Corner Market" },
    cafe: { id: "cafe", name: "Sunny Cafe" },
    office: { id: "office", name: "Town Office" },
    clinic: { id: "clinic", name: "Health Desk" },
    lotdev: { id: "lotdev", name: "Builder Yard" },
    transit: { id: "transit", name: "Transit Stop" },
    travel: { id: "travel", name: "Travel Desk" },
    hall: { id: "hall", name: "Town Hall" },
  };

  root.MapleData = { DAYS, STOCKS, MODES, HOUSING, CAREERS, JOBS, FOODS, CARS, TRAVEL, VACATIONS, PLACES };
})(typeof window !== "undefined" ? window : globalThis);
