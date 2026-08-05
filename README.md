# Photography drop-in guide

The prototype references these exact paths. Until a file exists, a labelled
placeholder shows the path and the crop it expects — nothing breaks, and the
page still reads as finished. Drop a file in with the matching name and it
appears immediately. No code changes needed.

## Naming rule

`images/<folder>/<brand-model>-<nn>.jpg` — lower case, hyphens, no spaces.

## Files the prototype is looking for

### images/fleet/ — 2400 × 1029 (21:9 wide crop) or 2000 × 1333 (3:2)

Used on the home page and the fleet listing. Vehicle centred, three-quarter
front, plain or uncluttered background, consistent camera height across all six
so the listing reads as one set.

| File | Vehicle |
|---|---|
| `mercedes-c-class-01.jpg` | Mercedes-Benz C-Class |
| `bmw-5-series-01.jpg` | BMW 5 Series |
| `range-rover-sport-01.jpg` | Range Rover Sport |
| `porsche-macan-01.jpg` | Porsche Macan |
| `audi-q8-01.jpg` | Audi Q8 |
| `mercedes-gle-01.jpg` | Mercedes-Benz GLE |

### images/vehicle/ — 2400 × 1350 (16:9)

The detail page gallery. Four shots of the same car, same lighting.

| File | Shot |
|---|---|
| `range-rover-sport-01.jpg` | Exterior, three-quarter front |
| `range-rover-sport-02.jpg` | Exterior, rear three-quarter |
| `range-rover-sport-03.jpg` | Interior, front cabin |
| `range-rover-sport-04.jpg` | Detail — boot space, wheel or badge |

### images/corporate/ — 1800 × 1350 (4:3)

| File | Shot |
|---|---|
| `corporate-01.jpg` | Vehicle at an office forecourt or hotel entrance |

### images/hero/

Currently unused. The hero backdrop is generated in CSS, not a photograph. If
you would rather use footage or a still there, drop `hero/hero-01.jpg` in and
say so — it is a small change to the hero section.

## Preparing files

- Export at the pixel dimensions above, quality 80, sRGB.
- Keep each file under roughly 400 KB so the local prototype stays quick.
- Landscape only. Portrait shots will crop badly in the 21:9 listing rows.
- Consistency across the set matters more than any single shot.
