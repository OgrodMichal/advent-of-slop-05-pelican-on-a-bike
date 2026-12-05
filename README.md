# Pelican on a bike

Day 5 of [Advent of AI Slop](https://advent-of-slop.quesma.com/day/5/): a QWOP-style game. A top-heavy pelican
rides a fixed-gear bike through a city, one leg at a time, and falls off a lot.

Play it: https://ogrodmichal.github.io/advent-of-slop-05-pelican-on-a-bike/

## How to play

- `Q` and `W` push the left and the right pedal. The gear is fixed, so the leg whose key glows drives the bike and
  the other one brakes.
- `O` and `P` lean back and forward. Hard pedalling slides the pelican back into a wheelie; a bike that stands
  still tips over.
- `Space` restarts, `Esc` opens the menu, `1` `2` `3` switch the style while riding.

Four streets (a flat promenade, Old Town cobbles, ramps over canals, and an endless random one) and three ways of drawing the same ride:
anime, multiverse comic and a spooky late-nineties cartoon. On a phone the four keys are buttons on the screen.

The pelican itself comes in three versions, after the "pelican riding a bicycle" test people give to language
models: as a tiny model draws it (a few shapes that do not connect), as a mid-size one does (no handlebars, no
knees) and as a frontier one does. The physics is the same for all three.

## Sources

- Physics: [planck.js](https://github.com/piqnt/planck.js), a JavaScript port of Box2D (MIT licence).
- No external pictures, sounds, fonts or data. Everything is drawn on a 2D canvas and the sounds are synthesised
  with the Web Audio API.

## How it was made

- Model: Claude Fable 5.2.
- Agent: Claude Code, in one session: the physics were tuned against scripted riders run headless, the three
  styles were checked on screenshots from headless Chromium.
- Tokens used: not recorded.

## Commands

```sh
pnpm install
pnpm dev      # http://localhost:5173/
pnpm build    # typecheck and build to dist/
```

`?style=anime|verse|toon`, `?draft=tiny|mid|frontier`, `?level=promenade|oldtown|canals|endless` and `?auto` (a scripted rider, used for the
preview picture) work as URL parameters.
