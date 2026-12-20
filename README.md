# Entropy III — Rave Simulator

Explore a 3D reconstruction of the Embassy Ballroom in Perth, Western Australia, on 20–21 December 1997. Walk the dance floor, stand on the back wall or look out from the stage. The floating screen follows seven original camera tapes.

**Flashing lights** appear in the original footage. Simulated strobes are off by default. Use Reduce effects or hide the footage as needed.

## Run locally

From the repository root, run `python3 -m http.server 8000 --directory dist` and open [localhost:8000](http://localhost:8000). Use a WebGL-capable browser. No build step is needed. Serve `dist/` as the static web root with byte-range support for media seeking.

## Recordings

Camera tapes follow the recorded timeline, including cuts. The extended replay uses an external [Vimeo recording](https://vimeo.com/71414338) and estimates the camera position in the set. Venue dimensions, lighting, crowd movement and set changes are reconstructed.

The `dist/archive` folder contains excerpts, thumbnails and timing data. Audio is in `dist/audio`, and the silent camera segments are in `dist/camera`. The Three.js licence is in `dist/vendor/THREE-LICENSE.txt`.
