# Tehran Drive | Khodro Stories

**A 3D driving game set in central Tehran, playable offline in a desktop browser.**

[Play offline](#play-offline) · [Controls](#controls) · [Build from source](#build-from-source) · [Map and credits](#map-and-credits) · [راهنمای فارسی](README.fa.md)

![Tehran Drive cover illustration](assets/cover.webp)

*Main menu artwork. The playable city uses stylized 3D geometry.*

Uncle Reza has lent you his Saipa Pride. A café on Iranshahr Street needs its morning delivery of fresh sangak. By evening, a missing envelope and an actor running late will take you to opening night at Artists Park.

Follow the four chapters in **Career**, or choose **Free drive** to take a blue Zamyad pickup, a classic Paykan taxi, or any of the other vehicles across Karim Khan Bridge. The street network comes from OpenStreetMap. The characters, shopfronts and stories are fictional.

## Play offline

1. Download the repository with **Code → Download ZIP** and extract it. You can also open [TehranDrive.html](TehranDrive.html) on GitHub and select **Download raw file**.
2. Open `TehranDrive.html` in a recent desktop browser. The game starts in Persian. Select **EN** on the main menu to switch to English.
3. Select **Free drive** to start on Iranshahr Street. Press `M`, choose **Karim Khan Bridge**, then select **Drive** to follow the route or **Start at destination** to jump there.
4. For the story, select **Career** and choose **Early on Iranshahr**. Press `Tab` during a drive to return to the mission list.

The HTML file contains the game, map, fonts, audio and renderer. Playing requires no installation, account or map service. Progress and settings stay in the current browser. Moving the file, switching browsers or clearing site data can make a save unavailable.

## Around the neighborhood

| System | What to try |
| --- | --- |
| Vehicles | Compare the Pride 131, Peugeot 206, Logan L90, Dena Plus Turbo and Santa Fe. The 44 entries include taxis, a bus and a delivery motorcycle. |
| Missions | Deliver bread or parcels, carry a passenger, parallel park, practice reversing, run a time trial or meet someone at Artists Park. |
| Garage | Spend fictional tomans on used cars, paint, wheels, custom plate digits, repairs and performance upgrades. Sell a car to fund your next purchase. |
| City | Follow one way streets around Sanaei, Nejatollahi and Iranshahr. Change traffic density and see how rain affects braking. |
| Exploration | Find six hidden cassettes, cycle through eight camera views or frame a sunset shot in photo mode. |
| Sound | Switch between two original radio tracks or select a local audio file in Settings. Personal audio stays on your device. |

## Controls

| Keys | Action |
| --- | --- |
| `W` / `S` | Accelerate / brake. Hold S at a stop to reverse. |
| `A` / `D` · `Space` | Steer left or right · handbrake |
| `T` / `G` · `Left Shift` | Shift up or down · clutch in manual mode |
| `Q` / `E` · `X` · `H` | Indicators · hazards · horn |
| `L` / `K` · `B` | Headlights / high beams · radio |
| `M` · `Tab` · `F` | Map · missions · interact at a service point |
| `V` · `J` | Vehicle selection · garage |
| `C` · mouse drag / wheel · `Z` | Change view · rotate / zoom · slow motion |
| `P` · `U` · `Enter` | Photo mode · hide interface · save a PNG in photo mode |
| `R` · `Esc` | Recover on a nearby road · pause or go back |

Press `R` twice within two seconds to return to the starting point. Change key bindings under **Settings → Rebind controls**.

## Build from source

Use Node.js 22.12 or newer and npm. Run these commands from the repository root.

```sh
npm ci
npm test
npm run build
```

Open `dist/index.html` to play the new build. The root copy of `TehranDrive.html` is a snapshot for players. To refresh it and create a portable ZIP with the source, run the optional packaging step with Python 3.

```sh
python3 tools/package.py
```

The package is written to `dist/TehranDrive.zip`. The tests exercise both model variants for all 44 vehicles, acceleration, wet and dry stopping distances, collisions, road recovery, directed routing, bridge traversal, traffic movement, mission completion and garage transactions.

### How the game works

| Area | Entry points | Implementation |
| --- | --- | --- |
| Game loop | [main.js](src/main.js), [save.js](src/save.js) | Connects input, simulation, menus, rendering and local browser storage. |
| City | [world.js](src/world.js), [materials.js](src/materials.js) | Builds the street scene from map geometry, procedural façades and reusable meshes. |
| Navigation | [network.js](src/network.js), [traffic.js](src/traffic.js) | Uses a directed road graph for A* routing and local traffic decisions. |
| Vehicles | [catalog.js](src/catalog.js), [vehicles.js](src/vehicles.js), [physics.js](src/physics.js) | Generates detailed and lightweight models. A six speed drivetrain and tire grip model work with planar rigid body collisions from cannon-es. |
| Rendering | [renderer.js](src/renderer.js), [render.c](tools/render.c) | Uses Three.js and WebGL 2, with a software rasterizer compiled to WebAssembly for browsers without WebGL 2. |
| Progression | [missions.js](src/missions.js), [garage.js](src/garage.js) | Defines chapters, repeatable jobs, collectibles, vehicle listings and upgrades. |

The compiled software renderer is included. To rebuild it after editing the C source, install Zig 0.13, run `sh tools/wasm.sh`, then rebuild the game.

## Map and credits

The playable district measures about **1.87 × 2.36 km**. Its local coordinate system starts at 35.71521° N, 51.41893° E, with distances measured in metres east and south. The snapshot contains 764 road ways, including 478 marked as one way, 2,368 mapped building footprints and 19 park or garden polygons. A separate generator adds 4,727 fictional building footprints to fill gaps.

Map data © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright), from the [BBBike Tehran extract](https://download.bbbike.org/osm/bbbike/Tehran/). The adapted databases [tehran.json](src/tehran.json), [curbs.json](src/curbs.json) and [infill.json](src/infill.json) are provided under the [Open Database License 1.0](https://opendatacommons.org/licenses/odbl/1-0/).

<details>
<summary>Regenerate the map from a Tehran PBF extract</summary>

The processed data is already included. For a new snapshot, download `Tehran.osm.pbf` from BBBike and run the following in a Python virtual environment.

```sh
python3 -m pip install osmium "shapely>=2.1" networkx
python3 tools/prepare_map.py Tehran.osm.pbf src/tehran.json
python3 tools/streetscape.py src
npm test
npm run build
```

These steps replace the processed map. Later extracts can change road identifiers and geometry. Check the bridge, starting point and mission destinations after regenerating.

</details>

Vehicle geometry and streetscape props were created for the game. The menu illustration was generated for this project. OpenAI Sound supplied two instrumental loops and twelve sound clips. Vehicle names identify simulated models and imply no manufacturer endorsement. See [NOTICES.txt](NOTICES.txt) for the third party notices covering Three.js, cannon-es, Lucide, Vazirmatn and Barlow Condensed.

## Known limits

Road widths, building heights, businesses and some intersections are approximate. The routing graph respects mapped road directions in the connected playable area but omits some turn restrictions. Vehicles share body families, with simplified suspension and damage. Traffic can hesitate or overlap at busy intersections.

The software renderer has fewer visual effects and may run slowly. Try **Settings → Graphics → Low**, reduce draw distance or lower traffic density. Browser testing covered Chromium in software mode. GPU frame rates and gamepad compatibility remain unverified.
