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

**The gap:** nearly every cinema app is a dark screen, a yellow button and a grid of rounded squares. So this one has none of them.

## System
- **The slab.** One flat, square-cornered panel, after the white portal. No blur, shadow, gradient or glow.
- **The house lights rule the interface.** Paper `#f3f0ea` while they are up, ink `#0d0c11` once they go down.
- **The timetable is the facade's window grid.** Lit panes are showings, dark ones have passed.
- **One action colour:** sign red `#d6301b` (white on it 4.8:1). The violet to blue ring appears only as the ring.
- **Type:** Archivo, using its width axis for hierarchy, with Noto Sans Ethiopic. Both under the SIL Open Font License.
- **Words:** as few as possible, never technical. "Right up close", not degrees.

## Signature moments
1. Sliding across the seats with the live view.
2. The view growing to fill the display as the lights go down.
3. The view shrinking into the ticket.

## Motion
Camera moves ease in and out, 1.2 to 5 s. Interface 0.3 to 0.6 s, `cubic-bezier(.16,1,.3,1)`. Seat to seat is a glide, never a cut.
With reduced motion on, cameras arrive at once and nothing drifts.

## Light
Each hall has two bakes from Blender: house lights, and a pure white screen. The app mixes them every frame and tints the second
with the film's current colours, so a green scene turns the walls green. It costs two texture reads, which is what keeps it smooth on phones.
If a phone still struggles, the app lowers sharpness before smoothness.
