# Maple Street

A browser life sim about money. You walk a small 2D town, choose work, housing, food, school, transit, insurance, and credit, and you can see cash, savings, debt, and monthly costs change.

## Play

Open `index.html` in a browser, or serve the folder:

```bash
python3 -m http.server 8000
```

Then visit `http://localhost:8000`.

- **Easy Street** is the younger start: smaller numbers, a family home, and a 6-month check-in.
- **Real Bills** is the harder start: hostel, rent, taxes, higher interest, and a 12-month check-in.

Walk with arrow keys or WASD. Press E, or the Go in button, at a door. M opens the money screen. Sleep at home to pass days.

## What the first version includes

- A walkable town with homes, jobs, a market, a bank, school, a health desk, transit, and town hall
- Jobs, hours, training, housing, food, bills, a bus or car, and insurance
- Paychecks, savings, a credit card with a limit and interest, and debt payoff
- Town signs for your home, a car, a child, and late rent
- A life check-in and a way to start again

## Check the money rules

```bash
node tests/sim-check.js
```
