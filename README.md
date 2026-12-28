# Seattle Life

A browser life sim about growing up and money on a simple 2D Seattle map. You start as a kid living with your parents on Capitol Hill. An instructor talks you through choices as you age. Kid choices come first. College, a car, living more on your own, and a computer for stock trading wait until later.

The map covers Capitol Hill, Pike Place, downtown, the University District, Ballard, the waterfront, and a south car dealer. You can walk, or ride after you have a car.

## Play

Open `index.html`, or serve the folder:

```bash
python3 -m http.server 8000
```

- Walk with WASD or arrow keys.
- Press E, or Go in, at a gold marker.
- T talks with your parents or the instructor. M opens money. F drives after you own a car at college age.

As a kid the instructor helps you decide food, a small purchase, school, chores or allowance, and saving. At college age the instructor asks which path to take: University of Washington, Seattle Central College, or going to work. Then you decide whether and which car to get, and how to live more on your own. Your parents give you a computer after that. Stock trading opens on the computer. Prices stay Live or Delayed, and no price is invented.

Places on the map:

- Capitol Hill: parents, instructor, family house, Broadway Corner shop, elementary school, Garfield High, Seattle Central College, studio rental
- Downtown: bank, jobs desk, housing office, Belltown condo
- Pike Place Market: food and teen jobs
- University District: University of Washington
- Waterfront: Elliott Bay
- Stewart Street Motors: cars, far enough that walking takes time

Stock prices come from the CNBC public quote feed. Each quote is labeled Live or Delayed. If a quote cannot be fetched, the game says so and does not invent a price.

**Kid Budget** uses smaller prices. **Real Seattle Bills** uses tighter allowance, taxes, and higher housing costs.

## Check the rules

```bash
node tests/sim-check.js
```
