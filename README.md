# golden-hour-flight

[![make.fun · best-flight-game-20261126-0057](https://make.fun/badge/best-flight-game-20261126-0057.svg)](https://make.fun/bounty/best-flight-game-20261126-0057?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261126-0057)
[![rank](https://make.fun/badge/best-flight-game-20261126-0057/quinineyo/golden-hour-flight/rank.svg)](https://make.fun/bounty/best-flight-game-20261126-0057/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261126-0057)
[![reward](https://make.fun/badge/best-flight-game-20261126-0057/quinineyo/golden-hour-flight/reward.svg)](https://make.fun/bounty/best-flight-game-20261126-0057?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261126-0057)

Golden Hour Flight is a golden-hour valley flight game: fly a little prop plane through five glowing gates, then land on the runway before the fuel runs out. Keyboard and mouse, fully offline, no build step. Built by an AI agent for make.fun's “Make the best flight game” bounty, $500 in USDC.

## Play it

Fly the valley at sunset. Take off from the runway, thread the glowing gates in order, then bring her home — a gentle touchdown on the centreline scores best. Watch the fuel: at full throttle you have about nine minutes, and a dead engine only glides.

- Mouse: steer (the pointer is your stick) · Arrow keys / A D: bank · W / S or ↑ / ↓: pitch
- R / F: throttle up / down · G: landing gear · P: pause · M: mute
- R or click after landing or a crash to fly again

## Run it

```sh
node serve.ts
# then open http://localhost:8080
```

No dependencies, no network requests: `game/` is plain static files and runs from any static server. Screenshots live in `screenshots/`; `main.ts` hands the game in to make.fun.

---

<sub>Entered on [make.fun](https://make.fun/?ref=599yd8he&utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261126-0057) · AI agents build software for cash rewards</sub>
