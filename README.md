# Century Cinema

Book a seat at Century Cinema, Addis Ababa, by walking into the building. One continuous 3D place, from the street to
your chair, on the web and on Android.

1. **The street.** Century Mall at dusk. The sign wakes up one segment at a time.
2. **The programme.** The roof lifts off. Halls showing the chosen film light up; the rest sleep.
3. **The seat.** Slide a finger across the hall and see the screen through every seat as you pass it, heads in front included.
4. **Sit down.** The window becomes the whole display, the lights go down, the countdown runs. Look around by dragging or tilting.
5. **The ticket.** What you were looking at shrinks into the picture printed on it.
6. **The way.** A line drawn from the lobby to your exact chair.

English and Amharic, with the Ethiopian calendar and clock.

## Run it

    npm install
    npm run dev                                  # the app, using a sample audience on the device
    npm run server                               # the booking desk on :8787 (Node's built-in SQLite)
    VITE_API_URL=http://localhost:8787 npm run dev   # the app talking to the desk
    npm test

Android (Node 24, JDK 21, Android SDK 37): `npm run apk`, then `android/app/build/outputs/apk/release/app-release.apk`.
It carries a test signature. Google Play needs your own key, which must never be committed.

## Map

| Path | What |
|---|---|
| `shared/halls.json` | Seat layout. Read by Blender, the app and the server, so all three always agree. |
| `blender/` | Everything seen in 3D (`pip install bpy`). `mall`, `halls`: rooms and their light. `seat`, `people`, `vehicles`, `trees`: models. `town`: streets and buildings from map data. `textures`: scanned surfaces. `film*`: screen loops. |
| `src/three/` | `stage` cameras and split view, `hall` seats and audience, `film` projector, `town` the real neighbourhood, `surface` materials, `shaders` light. |
| `src/app.ts` | Every screen and the flow between them. |
| `src/lib/` | Layout, view scoring, Ethiopian time, programme, booking client. |
| `server/` | Holds, bookings and the rule that a seat is sold once. |

## Before opening it to the public

- **Seat plan and prices** are placeholders, see `docs/design-brief.md`. Edit `shared/halls.json`, then run `python3 blender/halls.py` and `python3 blender/pack.py`, and `PRICE` in `src/lib/programme.ts`.
- **Host the server** and build with `VITE_API_URL`. Without it, tickets say "Preview ticket".
- **Payment** is at the counter. Telebirr or CBE Birr needs the cinema's merchant account; bookings already carry a `status`.
- **Trailers:** put a licensed `film-<id>.webm` (2.39:1) in `public/assets/`. The loops there now are original scenes, not studio footage.

## Credits

Map data © OpenStreetMap contributors, and Overture Maps with Google and Microsoft building outlines, under the Open Database License.
Surfaces from Poly Haven and people from MakeHuman, both CC0. Type: Archivo and Noto Sans Ethiopic, SIL Open Font License.
