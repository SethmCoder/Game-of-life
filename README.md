# Maple Street

A browser life sim about growing up and money. You start at age 10, cross a large 2D town, and make choices that change cash, savings, debt, and investments. Walking is slow and tiring, so a bike, bus, or car matters.

## Play

Open `index.html`, or serve the folder:

```bash
python3 -m http.server 8000
```

- The guide on the left leads each life stage. It presents the next decision, the tradeoff, and then what changed in money, time, and later options.
- Walk with arrow keys or WASD. Press E, or Go in, at a door. You can also make the guided choice without hunting for the building.
- The town is spread out. Walking uses time and energy. The HUD shows energy, how you are traveling, and the cost of the current trip.
- Transit Stop compares walking, a bike, a bus pass, and cars. A car is the fastest way to school, work, the store, and far places.
- Travel Desk offers a day trip, a nearby trip, and a farther trip. Each option shows cost and whether it uses walking, a bike, the bus, or a car. You can skip a vacation. A trip spends cash and advances the calendar.
- As a child: attend Maple Elementary, do chores for allowance, and save at the bank.
- Grow up at home. Teens use Maple High, the Job Board, and Maple Brokerage.
- The Job Board lists careers. Each job shows pay, training, and what a month of that pay can cover.
- Corner Market food is a choice: home cooking, fruit groceries, takeout, or a snack. Price and how many days it lasts are different.
- Transit Stop compares three cars. They differ in price, payment, gas, and insurance.
- At home as an adult you can choose to have a child. That adds monthly care cost and uses one work shift a week. You can also play without a child.
- At 18 you can rent or buy at the Housing Office, build at the Builder Yard, open credit, and keep investing.
- A new life starts with no food at home. Buy a meal at the Corner Market before school.
- M opens money. Sleep at home to pass days. Food days go down each night. If food runs out, school and work wait until you buy a meal.

**Easy Street** uses smaller prices. **Real Bills** uses tighter allowance, taxes, and higher housing costs.

## Stocks

Maple Brokerage asks the CNBC public quote feed for company names and latest prices. Each quote is labeled Live or Delayed from the feed. If a quote cannot be fetched, the game says so and does not invent a price. You buy and sell with your own cash. Fractional shares keep the amounts kid-scale, and the share count follows the real quoted price.

## Check the rules

```bash
node tests/sim-check.js
```
