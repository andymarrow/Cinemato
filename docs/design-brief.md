# Design brief

**Mood:** dusk, arrival, hush. **One idea:** there are no pages, only the city and its cinemas.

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

## The seven cinemas
| Cinema | Known, and from where | Assumed |
|---|---|---|
| Century, Gurd Shola | See above | See above |
| Gast, CMC | Tower with vertical light lines and a low screen ([real.et](https://real.et/malls/gast-mall), [Capital](https://capitalethiopia.com/2019/03/11/addis-gets-another-mall/)); times and hall names from [its channel](https://t.me/s/gastcinema) | Seats per hall, gold hall price |
| Garad, Bole | Round blue tower on open white floors ([real.et](https://real.et/malls/garad-city-center)); times from [its channel](https://t.me/s/garadmulticinema) | Seats per hall |
| Alem, Bole | Round glass between white frames, red seats, two halls, about 700 seats ([Wikipedia](https://en.wikipedia.org/wiki/Alem_Cinema), [photos](https://hotspot.et/place/alem-cinema-addis-ababa-10846/)); films and times from [its channel](https://t.me/s/alem_cinema) | Which film plays in which hall |
| Addis Cinema Complex, Sengatera | White tower with small windows, black and white wing; halls of 887 and 592 seats ([EBC](https://t.me/s/EBCNEWSNOW/49523), [FSX](https://www.fsxbusiness.com/addis-ababa-opens-15-story-cinema)) | Exact plot, times |
| Ambassador, Stadium | About 1,400 seats ([EBR](https://ethiopianbusinessreview.net/cinemas-on-the-rise-despite-poor-quality/)) | Its whole front, colours, times |
| Cinema Ethiopia, Piassa | 1,012 seats, cream front with canopy | Details of the front, times |

All prices are placeholders. Left out: Edna Mall's Matti, [closed in 2021](https://en.wikipedia.org/wiki/Edna_Mall), and Cinema Empire, [reported lost to redevelopment in 2026](https://www.meseretmedia.org/p/b81).

## Principles taken from references
| Reference | Principle | Where |
|---|---|---|
| [Codrops cinema seat preview](https://tympanus.net/codrops/2016/01/12/cinema-seat-preview-experiment/) | A view from the seat beats any legend. Its weakness is tap, then wait. | The view is live while the finger moves |
| Stadium seat picker, isometric cutaway and doll's house shots (Dribbble, Pinterest) | Open the building, keep one object in light | Roof lifts off, only halls with the film are lit |
| Auditorium photography: raked light fins, step lights (Pinterest) | Light describes the room | Fins climb with the seats and stay faintly on in the dark |
| Ticket and wallet shots (Dribbble) | One clear stub, few facts | The ticket |

| [Apple on materials](https://developer.apple.com/design/human-interface-guidelines/materials.md) and [adopting Liquid Glass](https://developer.apple.com/documentation/technologyoverviews/adopting-liquid-glass.md) | Glass belongs to controls, never to content, and sparingly | The cinema and the ticket are never glass |
| Control centre and tab bar studies (Pinterest, Dribbble) | Light bends at the rim; one lens slides between choices | Round buttons, day row, people row |
| Night route poster and gold street map ([Pinterest 1](https://i.pinimg.com/originals/14/be/83/14be83714a4049a03a1a78fcbc3dc7b6.png), [2](https://i.pinimg.com/originals/6e/b3/ea/6eb3eaeb83a5707d6bca64b992cc6b87.jpg)) | One lit building in a quiet city; the streets are the light | The city: only cinemas are drawn bright |
| [HAVN 3D map search](https://cdn.dribbble.com/userupload/48334286/file/still-95240cc9e9e0bc2320d661851feef677.png), social map shots (Dribbble) | Small pins on stems, one card, one button | Name tags and the cinema card |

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
1. Flying across Addis from cinema to cinema, and down to the door.
1. Sliding across the seats with the live view.
2. The view growing to fill the display as the lights go down.
3. The view shrinking into the ticket.

## Films: a shelf, a wall, a page
| Seen | Principle taken | Where |
|---|---|---|
| [Material: carousel](https://m3.material.io/components/carousel/guidelines), [Bento](https://bento.deliveryhero.net/3d2d84a09/p/407e15) | The next card is always cut by the edge, so it is plain that the row moves; it stops on whole cards | The shelf over the city |
| [Nielsen Norman: carousels on phones](https://www.nngroup.com/articles/mobile-carousels/) | People in a hurry miss carousels and do not swipe far, so a row is never the only way in | "All films" beside the title, and the panel pulls up |
| Cinema apps on [Pinterest](https://www.pinterest.com/search/pins/?q=cinema%20ticket%20booking%20app%20ui%20now%20showing%20coming%20soon) (a cinema chain's home page) | What is coming has its own heading and never mixes with what is on | A line, a heading and a date label on the shelf; its own section on the wall |
| The same search (booking by theatre) | Day, cinemas and times stand together on the film's own page | A film's page: a time leads straight to that hall |
| Film diaries on [Pinterest](https://www.pinterest.com/search/pins/?q=movie%20streaming%20app%20browse%20grid%20film%20detail%20trailer) | One large still, the trailer button beside the facts, calm below | The picture of a film's page |
| Film libraries, same search, and [Dribbble](https://dribbble.com/search/movie-ticket-app) | Few filters above bare pictures; the name under the picture, not on it | The wall |
| [Comparison of two film apps](https://mizusora.medium.com/ux-case-study-movie-app-comparison-4217faa38365), [a cinema redesign](https://medium.com/@fikrirachmanf/movie-ticketing-ui-ux-re-design-major-cineplex-mobile-app-587e180624ef) | People come for the times | The next time under every picture |

Left out on purpose: scores, "trending", numbers nobody measured, posters with their titles, stacks of tilted cards.

**Which films come first** is a rule, not a taste: the one with most showings on the first day, one that opened this week, and always one of our own. What you opened before only nudges the rest, and
that is remembered on the phone alone. The film in the middle of the shelf lights the city; near the ends the middle leans outwards, so the first and the last get their turn.
A film without a trailer gets a title card of ours, on the shelf and on the cinema's screen: its name under one line of light.

## In your hand
Outside, the building turns half a circle, tilts and zooms, with weight: it glides on when let go and gives a little at the ends. Side walls have
real rooms behind their windows. A neighbour standing in the way melts and comes back. Swiping the card changes the film or the cinema; the 3D is for looking.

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
The picture is the film's real trailer: its published frames everywhere, and YouTube's own player on the screen once you sit down.
House light is generous: a hall must look like a room you want to sit in, and stay readable when the film runs.
One dimmer sets the house lights, separately for choosing a seat and for sitting, and is remembered. Steps are even to the eye and it never reaches full black.
If a phone struggles, the app lowers sharpness before smoothness.

## The real neighbourhood
| Source | What it gave |
|---|---|
| [OpenStreetMap](https://www.openstreetmap.org/node/5081538522) (ODbL) | Where the mall stands, Fikre Mariam Aba Techan Street, lanes, the light rail in the median and its two Gurd Sholla stops |
| [Overture Maps](https://overturemaps.org) with Google Open Buildings and Microsoft footprints (ODbL) | The mall's own outline, 77.5 m wide, and about 4,900 neighbours |
| [Terrain tiles](https://registry.opendata.aws/terrain-tiles/) | The true skyline, Entoto included |
| Wikimedia Commons photographs | The white and green trams |

**Estimated:** open data has no heights here, so floors of the neighbours are guessed from their size and place, and the look of their fronts is invented.

## The city
580,000 roofs from Overture Maps, streets, rivers, parks and rail from OpenStreetMap, and the true shape of the land, stretched 1.7 times so the
hills read. The 28,000 largest buildings stand up in 3D. Cinemas are drawn larger than life, each facing its real street. Traffic runs on the main roads.

## Made with (all CC0)
[Poly Haven](https://polyhaven.com) scanned surfaces and leaves. [MakeHuman](http://www.makehumancommunity.org) people, dressed without logos.
