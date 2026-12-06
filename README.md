# Bug Hunt

A short QA game. **Eight bugs are hiding in a cinema booking page.** Use the page like a customer, and when something looks wrong, switch on report mode, point at it and file a bug report. False alarms cost points, clear reports earn them.

**Play it:** https://andienssy.github.io/bug-hunt/

| Start | Report mode | Result |
|---|---|---|
| ![Start](assets/intro.png) | ![Report mode](assets/game-after-false.png) | ![Result](assets/results.png) |

## Why I built it

Testing is mostly about noticing what others do not, then explaining it so a developer can act on it. This game turns that into something anyone can try in five minutes, and shows how I think about bugs: boundaries, calculations, validation, consistency between screens, and the small details that erode trust.

The bug patterns come from defects commonly found in counter and payment systems. The page, brand and data are fictional.

## How it is scored

| Event | Points |
|---|---|
| Find a bug | 20 major, 12 medium, 6 minor |
| Right type of problem | +4 |
| Right severity | +4 |
| A clear description (20+ characters) | +2 |
| Reporting something that is not a bug | −3 |
| Using a hint | −3 |

Your rank depends on the share of the maximum score you reach, and the result screen shows three traits: thoroughness, precision and reporting.

## Run it

It is a static site with no dependencies. Open `index.html` in a browser, or serve the folder with any static server.

```bash
npm test      # unit tests for the scoring rules (Node 18+, no packages to install)
```

## Project layout

```
index.html        page structure
styles.css        design
src/scoring.js    rules, the list of bugs, scoring (pure logic, unit tested)
src/app.js        the mock booking page and the game flow
tests/            unit tests for the scoring rules
```

> Spoiler warning: the eight bugs are listed in `src/scoring.js` and in the comments in `src/app.js`.

## Testing notes

- The scoring rules have 15 unit tests: bonuses, penalties, duplicates, hints, rank thresholds and data integrity (every bug has a unique id, a valid severity and its own target).
- I also played the whole game through in a real browser to confirm that each of the eight bugs can be reproduced, that clean parts of the page are not counted as bugs, and that the layout holds on a phone-sized screen.

## Author

Andieni Dwi Syaputri, QA engineer. [LinkedIn](https://linkedin.com/in/andiensyaputri)

Released under the MIT License.
