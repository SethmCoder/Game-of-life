# Life Simulator

A browser life simulation. Start at 18, choose one of eight beginnings, and live month by month through education, work, housing, vehicles, money, relationships, business, and later life.

The interface is 2D. The economy and investment prices are simulated and work without an internet connection. Simulated prices are labeled Simulated. They are not Live or Delayed market quotes.

Washington starts use no state income tax. Federal tax, payroll tax, and sales tax are simplified models for play. This is not tax advice.

## Play

```bash
python3 -m http.server 8000
```

Open the page and start a new life. The first screens are side-by-side decisions: a starting path, a car and how to pay for it, a home, insurance, a job, and a monthly budget. Car, home, and job cards show a simple picture of the choice. Pick one card, read what that choice changed, then take the next decision. The dashboard stays available for looking things up, with cash, debt, and net worth at the top. Insurance is chosen one need at a time: car, then health, then home. Each need compares a cheaper policy with a higher deductible and a fuller policy with a lower deductible, or no coverage. Choosing one need does not remove the others. When the deposit can be paid, buying sits beside the rent cards, and the home is bought only after two mortgage offers are compared. After the first month, a card payment choice and an investing choice come before the repair. Repair uses the car policy. Replace shows the replacement price, what insurance covers, and the cash due. A job or promotion choice follows, then a health bill and a home repair. Each bill uses the matching deductible, or the full bill if that policy was declined. A later career choice compares keeping the current job, applying for a better job that needs a qualification, and changing careers. Pay, hours, and training cost are shown, and the higher pay is not guaranteed. An optional household choice follows: stay as you are, share costs with a partner, or take on a child. Each card shows the monthly cost change. After that, the next years stay on side-by-side decisions. At 19, a leftover-cash choice shows monthly pay, monthly costs, and what remains. It compares keeping the leftover in checking, saving about half, or investing about half. If pay or costs change later, the monthly amount follows the leftover. Investing can fall. Months continue, the age rises, and living costs rise as prices rise. At 22, a rent versus buy comparison shows cash spent over five years and what each choice leaves, including home equity for buying and the cash a renter still holds. It does not say buying is always better. If a job ends, a later job choice can start wages again. At 60, a retirement planning choice compares keeping the current savings, saving more each month, and investing more, and shows the monthly cost. Save more moves $150 into ordinary savings, not retirement savings. After that choice, months continue. Prices and pay change once a year. At 65 the life reaches a retirement ending and the report opens with the age reached, cash, savings, retirement savings, investments, home equity, remaining debt, monthly costs at the start and at the ending, and a few earlier choices. Net worth on the report is cash, savings, investments, and home equity, minus debt. A waiting decision pauses the calendar.

Saves use three local slots.

## Check the rules

```bash
node tests/sim-check.js
```
