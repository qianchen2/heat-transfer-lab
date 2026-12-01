# Heat Transfer Lab: Particle House

An interactive particle simulation for Grade 7 science (heat and temperature). Students explore a house room by room and open close-ups that show conduction, convection and radiation at the particle level.

## Use it

Open `index.html` in a web browser. It is one self-contained file and works offline, including on Chromebooks.

- 7 rooms: kitchen, living room, sunroom, bathroom, bedroom, front entrance and attic
- 20 close-ups, each with a timer, a thermometer tool and Speed ×5
- 8 languages

## Source

`index.html` is built from the files in `src/`:

```
cd src
python3 build.py      # writes particle-house.html; copy it to ../index.html
```

- `sim.js`: the physics model
- `app.js`: the close-ups, drawing and controls
- `i18n.js` and `lang/`: the on-screen text in every language
- `style.css`, `index.tpl.html`: page layout

## Tests

`tests/` holds the test suite used before each release (physics checks, every setting run to its end, repeatability, text fit in every language, and frame rate on a slow computer). They expect the files from `src/` and the built page in the same folder.
