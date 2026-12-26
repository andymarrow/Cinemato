# Design brief

**Mood:** dusk, arrival, hush. **One idea:** there are no pages, only one building.

## The real place
| Seen in Century's own photos and posts | In the app |
|---|---|
| Black louvred box with the ring sign over a white portal, white-gridded glass wings, blue tower behind | The building, modelled from that photo |
| Royal blue seats and walls, red carpet | Hall 1 |
| Red and navy seats | Hall 2 |
| Posted schedule for 26-27 December 2026, with hall numbers C1 and C3 | The programme, exactly |
| Dates printed in both calendars | Amharic mode uses the Ethiopian calendar and clock |

**Assumed, needs the cinema:** seat plan per hall (a directory lists three halls and 750 seats; the split is ours), Hall 3's
colours, where the halls sit in the building, the 350 birr price (from one undated listing), days after 27 December.

## Principles taken from references
| Reference | Principle | Where |
|---|---|---|
| [Codrops cinema seat preview](https://tympanus.net/codrops/2016/01/12/cinema-seat-preview-experiment/) | A view from the seat beats any legend. Its weakness is tap, then wait. | The view is live while the finger moves |
| Stadium seat picker, isometric cutaway and doll's house shots (Dribbble, Pinterest) | Open the building, keep one object in light | Roof lifts off, only halls with the film are lit |
| Auditorium photography: raked light fins, step lights (Pinterest) | Light describes the room | Fins climb with the seats and stay faintly on in the dark |
| Ticket and wallet shots (Dribbble) | One clear stub, few facts | The ticket |

| [Apple on materials](https://developer.apple.com/design/human-interface-guidelines/materials.md) and [adopting Liquid Glass](https://developer.apple.com/documentation/technologyoverviews/adopting-liquid-glass.md) | Glass belongs to controls, never to content, and sparingly | The cinema and the ticket are never glass |
| Control centre and tab bar studies (Pinterest, Dribbble) | Light bends at the rim; one lens slides between choices | Round buttons, day row, people row |

**The gap:** glass usually sits on wallpaper. Here a whole cinema moves behind it, and its light comes through.

## System
- **Glass over the building.** The 3D fills the display. One rounded glass panel floats on it and changes shape from step to step.
- **Lens.** Small controls bend what is behind them at the rim. Browsers that cannot bend light show plain frosted glass.
- **Solid when it should be.** Slow phones, and people who ask for less see-through, get solid panels.
- **The timetable is the facade's window grid.** Lit panes are showings, dark ones have passed.
- **One action colour:** sign red `#d6301b` (white on it 4.8:1). The violet to blue ring appears only as the ring.
- **Type:** Archivo, using its width axis for hierarchy, with Noto Sans Ethiopic. Both under the SIL Open Font License.
- **Words:** as few as possible, never technical. "Right up close", not degrees.

## Signature moments
1. Sliding across the seats with the live view.
2. The view growing to fill the display as the lights go down.
3. The view shrinking into the ticket.

## Colour
The film colours the building. Each one has its own hue (green, amber, red); the floor around the halls takes it on, and slow
rings of light spread from the halls that are showing it. So colour answers "what", and the rings answer "where".

## Motion
Camera moves ease in and out, 1.2 to 5 s. Panels, buttons and the lens move on springs and can be interrupted. Seat to seat is a glide, never a cut.
With reduced motion on, cameras arrive at once and nothing drifts.

## Light
Nothing in the building is a flat picture. Blender works out how light travels (sky, shop lamps, hall lamps, a white screen) and
saves only that light; the app adds the surface on top, from scanned stone, asphalt, cloth, wood and plaster. So edges stay crisp up close, and
polished floors, glass and car paint mirror the real street around them.

Each hall has two light sheets: house lights, and a pure white screen. The app mixes them every frame and colours the second with the
film's current picture, so a green scene turns the walls green. Seats and people are lit one pixel at a time by the same picture.
House light is generous: a hall must look like a room you want to sit in, and stay readable when the film runs.
If a phone struggles, the app lowers sharpness before smoothness.

## The real neighbourhood
| Source | What it gave |
|---|---|
| [OpenStreetMap](https://www.openstreetmap.org/node/5081538522) (ODbL) | Where the mall stands, Fikre Mariam Aba Techan Street, lanes, the light rail in the median and its two Gurd Sholla stops |
| [Overture Maps](https://overturemaps.org) with Google Open Buildings and Microsoft footprints (ODbL) | The mall's own outline, 77.5 m wide, and about 4,900 neighbours |
| [Terrain tiles](https://registry.opendata.aws/terrain-tiles/) | The true skyline, Entoto included |
| Wikimedia Commons photographs | The white and green trams |

**Estimated:** open data has no heights here, so floors of the neighbours are guessed from their size and place, and the look of their fronts is invented.

## Made with (all CC0)
[Poly Haven](https://polyhaven.com) scanned surfaces and leaves. [MakeHuman](http://www.makehumancommunity.org) people, dressed without logos.
