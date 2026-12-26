# Cinemato

Book a seat at the cinemas of Addis Ababa by walking into the building. One continuous 3D place, from the city to the
street to your chair, on the web and on Android.

Century, Gast, Garad, Alem, Addis Cinema Complex, Ambassador and Cinema Ethiopia.

0. **The city.** Addis at dusk, from real map data. Swipe from cinema to cinema, then fly down to the door. Drag the map to turn it.
1. **The street.** The real neighbourhood of that cinema, with its own front. Signs wake up, big screens show the film.
   Drag to go round the building, pinch to come closer.
2. **The programme.** The roof lifts off. Halls showing the chosen film light up; the rest sleep.
3. **The seat.** Slide a finger across the hall and see the screen through every seat as you pass it, heads in front included.
   Good seats warm up around your finger. In big halls, rest it and the hall comes closer. The star goes back to the best ones.
4. **Sit down.** The window becomes the whole display, the lights go down, the talking stops, the countdown runs, the real trailer starts. A tap skips ahead. The lights are yours to set. Look around by dragging or tilting.
5. **Come sit with me.** Send the view from your chair. The link opens inside the hall, in the chair beside yours.
6. **The ticket.** What you were looking at shrinks into the picture printed on it. Calendar, reminder and directions are one tap away.
7. **The way.** A line drawn from the lobby to your exact chair. Drag along it; at the end you drop into the seat.
8. **Your evenings.** Afterwards the stub is torn off and the view is kept. Tap it to sit there again.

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
| `shared/cinemas.json` | Every cinema: place, halls, seats, colours, price. Read by Blender, the app and the server, so all three always agree. |
| `blender/` | Everything seen in 3D (`pip install bpy`). `mall`: Century. `venue`: the other six fronts. `halls`: auditoriums. `city`: the map of Addis. `lobby`: entrance floors, posters. `detail`: fine relief of cloth, leather and metal. `seat`, `people`, `vehicles`, `trees`: models. `town`: streets and buildings from map data. `textures`: scanned surfaces. `film*`: screen loops. |
| `src/three/` | `stage` cameras, split view and moving between cinemas, `city` the map of Addis, `hall` seats and audience, `film` projector, `town` the real neighbourhood, `surface` materials, `shaders` light. |
| `src/app.ts` | Every screen and the flow between them. |
| `src/ui/` | Small parts: glass, trailer player, `settle` sitting down, `plan` and `card` the hall plan and the picture to send, `phone` sharing, calendar, map and reminder. |
| `src/lib/` | Layout, view scoring, Ethiopian time, programme, booking client, `party`, `link`, `tonight` (what your next ticket needs from you now). |
| `shared/times.json`, `films.json` | What is on, as the cinemas posted it, and the films with their official trailers. Bundled, then refreshed every hour from this repository, so new times and films need no new app. |
| `tools/times/` | Reads the cinemas' public Telegram channels into `shared/times.json`. `.github/workflows/times.yml` runs it every three hours. |
| `server/` | Holds, bookings, the rule that a seat is sold once, and limits for each address (`WRITES`, `READS` a minute; `PROXY=1` behind a proxy that names the real address). |
| `blender/mid.mjs` | Makes `light.glb`: trees with fewer faces, for down the road. Run `node blender/mid.mjs` again after exporting them. Chairs and guests carry their own lighter shapes. |

## Times

`tools/times/read.py` looks at each cinema's newest posts, finds the programme and reads it: posters with two different text readers that must agree, typed posts as they are. Then it checks opening hours, two films in one hall, dates against the day of the post, and every title. The newest post wins. Whatever is in doubt is not published: that day says "Times not posted yet", and the reason stands in the summary of the run. Nothing is ever guessed.

    python3 tools/times/test_read.py             # against what a person read off 29 real posts
    python3 tools/times/read.py --out /tmp/t.json   # read now, without touching the app's file (what it needs is in times.yml)

A new film appears by itself with its posted title. To give it a trailer, a genre or an Amharic name, add it to `shared/films.json`; everybody has it within the hour. `?fixed` on a development address gives a made-up full programme, for trying screens.

## Before opening it to the public

- **Seat plan and prices** are placeholders, see `docs/design-brief.md`. Edit `shared/cinemas.json`, then run `CINEMA=<id> python3 blender/halls.py` and `python3 blender/pack.py <id>`.
- **Ask each cinema** before using its name. Addis Cinema Complex, Ambassador and Cinema Ethiopia share [one channel](https://t.me/cinema_ethiopia), which posts photographs of a printed table. Those are not read; the app says "Times not posted yet" and opens the channel.
- **Host the server** and build with `VITE_API_URL`. Without it, tickets say "Preview ticket".
- **Links to friends** need a public web address: build with `VITE_SITE_URL=https://...`. Without it the Android app shares the picture and the words only. The web app uses its own https address.
- **Amharic** on every screen needs a native reader's eye.
- **Payment** is at the counter. Telebirr or CBE Birr needs the cinema's merchant account; bookings already carry a `status`.
- **Trailers:** each film in `shared/films.json` names its official YouTube trailer. When you sit down, YouTube's own player stands on the screen (`src/ui/trailer.ts`); everywhere else the screens show the trailer's published pictures, loaded from YouTube. Nothing is copied into the app: trailers belong to their studios. With no connection, an original picture stands in.

## Credits

Map data © OpenStreetMap contributors, and Overture Maps with Google and Microsoft building outlines, under the Open Database License.
Surfaces from Poly Haven (indoors: rough linen, hessian 380, poly wool herringbone, polar fleece, leather white) and people from MakeHuman, both CC0. Posters and snack boards are drawn in `blender/lobby.py`. Film response after AgX by B. Wrensch, MIT. Outside: painted_plaster_wall, concrete_wall_008, asphalt_02, concrete_pavement_02, concrete_pavers, marble_01, dirt_floor, worn_corrugated_iron and oak_veneer_01 from Poly Haven. Shop names, sellers and what stands on the pavements are invented; roads and houses come from the map. Type: Archivo and Noto Sans Ethiopic, SIL Open Font License.
