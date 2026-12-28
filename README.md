# Seattle Life

A browser life sim about growing up and money in a walkable 3D Seattle district. You start as a kid on Capitol Hill. An instructor talks you through choices as you age. Kid choices come first. College, a car, and living more on your own wait until college age.

This is a stylized, place-accurate district, not a full photoreal Seattle. You can walk Capitol Hill streets on a hill, downtown avenues with sidewalks and storefronts, Pike Place Market, the waterfront pier on Elliott Bay, and the Space Needle.

## Play

Open `index.html`, or serve the folder:

```bash
python3 -m http.server 8000
```

- Walk with WASD or arrow keys. Drag to look.
- Press E, or Go in, at a gold marker.
- T talks to the instructor. M opens money. F drives after you own a car at college age.

As a kid the instructor helps you decide food, a small purchase, school, chores or allowance, and saving. At college age the instructor asks which path to take: University of Washington, Seattle Central College, or going to work. Then you decide whether and which car to get, and how to live more on your own. Investing comes after those first choices. Prices stay Live or Delayed, and no price is invented.

Places in the district:

- Capitol Hill: instructor, family house, Broadway Corner shop, elementary school, Garfield High, studio rental
- Downtown: Pacific Brokerage, bank, jobs desk, housing office, Belltown condo
- Pike Place Market: food and teen jobs
- Waterfront: Elliott Bay pier and the Great Wheel
- Seattle Center: Space Needle
- Stewart Street Motors: cars, far enough that walking takes time

Stock prices come from the CNBC public quote feed. Each quote is labeled Live or Delayed. If a quote cannot be fetched, the game says so and does not invent a price.

**Kid Budget** uses smaller prices. **Real Seattle Bills** uses tighter allowance, taxes, and higher housing costs.

## Check the rules

```bash
node tests/sim-check.js
```
