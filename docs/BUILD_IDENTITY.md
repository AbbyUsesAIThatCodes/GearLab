# Build Identity

0.1.0 Tooth Tinker is a development milestone. No save-format or compatibility guarantees yet. This private review uses the explicit review scope, not an invented PR number.

- Source: `build.py` generates one manifest from the committed Git revision, version, fixed UTC build time and review attempt number.
- Counter: `.build-ordinal` is serialized and retained in this checkout; keep it between review attempts. A PR allocation and a shared multi-checkout allocator are not implemented.
- Console: build identity printed before and after output generation.
- Web: `dist/identity.mjs` feeds the visible footer. `dist/build-manifest.json` is the authoritative build record; `dist/BUILD.txt` carries the same ID.
- Distribution: review archives use the canonical ID as the filename. Hosting preserves `index.html` and the stable deployment URL.
- No CI, IDE, or PR pipeline yet.

Tooth Tower 0.2.0 is the 3D review milestone. The `three/` entry point has its own footer, manifest, and report. The hosting artifact preserves the already-built Tooth Tinker 2D files at root and adds the 3D review under `three/`; the unchanged 2D build retains its original identity. `build-3d.py` reuses the original build as its baseline.
