# Seattle Life

A browser life sim about growing up and money in a walkable 3D Seattle district. You start as a kid on Capitol Hill, plan later choices, then grow up and carry those choices out. You can still change them.

This is a stylized, place-accurate district, not a full photoreal Seattle. You can walk Capitol Hill streets on a hill, downtown avenues with sidewalks and storefronts, Pike Place Market, the waterfront pier on Elliott Bay, and the Space Needle.

## Play

Open `index.html`, or serve the folder:

```bash
python3 -m http.server 8000
```

- Walk with WASD or arrow keys. Drag to look.
- Press E, or Go in, at a gold marker.
- P opens your life plan. M opens money. F drives after you own a car.

As a kid you plan which stock to buy, which car to get, which home to rent or buy, and you can also plan a job, school path, food, and whether to have a child later.

Places in the district:

- Capitol Hill: family house, elementary school, Garfield High, studio rental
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
