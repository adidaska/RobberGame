# RobberGame

A 1950s cops and robbers driving game for desktop browsers and Meta Quest, built with Three.js. This is step 1, the look: a neon night city, the patrol car, the vigilante car and robbers on foot.

## Run it

There is no build step. Serve this folder and open it in a browser:

    npx http-server .

Three.js and the fonts load from the web, so you need to be online. On a Quest, VR needs the page to be served over HTTPS.

## Controls

- Arrow keys or WASD to drive, Space to brake
- 1 to 4 to switch between look around, driver, chase and overhead
- In VR: right trigger is gas, left trigger is brake and reverse, thumbstick steers

## Files

- `js/main.js` sets up the scene, driving, cameras and VR
- `js/render.js` has the wet street, sky, volumetric light, bloom and color grading
- `js/city.js` generates the city
- `js/vehicles.js` and `js/people.js` have the cars and robbers
- `js/textures.js`, `js/lit.js` and `js/geo.js` have the textures, shared lighting and modelling helpers
