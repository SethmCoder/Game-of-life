# Life Simulator

A browser life simulation. Start at 18, choose one of eight beginnings, and live month by month through education, work, housing, vehicles, money, relationships, business, and later life.

The interface is 2D. The economy and investment prices are simulated and work without an internet connection. Simulated prices are labeled Simulated. They are not Live or Delayed market quotes.

Washington starts use no state income tax. Federal tax, payroll tax, and sales tax are simplified models for play. This is not tax advice.

## Play

```bash
python3 -m http.server 8000
```

Open the page and start a new life. The first screens are side-by-side decisions: a starting path, a car and how to pay for it, a home, insurance, a job, and a monthly budget. Pick one card, read what that choice changed, then take the next decision. The dashboard stays available for looking things up. Insurance is chosen one need at a time: car, then health, then home. Each need compares a cheaper policy with a higher deductible and a fuller policy with a lower deductible, or no coverage. Choosing one need does not remove the others. After the first month, a card payment choice and an investing choice come before the repair. Repair uses the car policy. Replace shows the replacement price, what insurance covers, and the cash due. A job or promotion choice follows. A waiting decision pauses the calendar.

Saves use three local slots.

## Check the rules

```bash
node tests/sim-check.js
```
