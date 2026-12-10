# VEX Gear Lab

A classroom sandbox for planar external spur gears. Drag or click to place a 12-, 24-, 36-, 48-, or 60-tooth gear. Select one gear for the motor or crank, then designate an output. Drag blank space to pan; scroll to zoom. The board extends past the viewport. Use the gear selector, nudge buttons, and Enter on the board as a keyboard alternative. This is an original teaching simulation, not an official VEX or PLTW product.

The math strip shows **output speed ÷ input speed**. A simple idler cancels out of the speed magnitude but reverses the direction again. The ideal torque multiplier assumes lossless transmission to the measured output only; actual forces, loads, friction, CAD hole dimensions, compound shafts, crown gears, and rack gears are not simulated. An odd external-gear loop or overlapping gears stops an affected train. One active input per plate.

Inspired by PLTW EES 2.2.3, Pulleys and Gears. The mini lesson uses prediction and a measured input turn; the challenge checks a working same-direction 1:3 speed ratio using at least three gears. This is practice feedback, not a district assessment or official curriculum mapping.

VEX gear counts: [Gear Base Pack](https://www.vexrobotics.com/iq-gear.html) and [24 & 48 Tooth Gear Pack](https://www.vexrobotics.com/24-48-tooth-gear-pack.html). Palette/typography references: [EduGames Graphics Storage](https://github.com/AbbyUsesAIThatCodes/EdugamesGraphicsStorage/tree/b7f300a1810ed44867f1a755e54d6b203f6e7f71). Artwork is original SVG-free Canvas code in `src/app.mjs` and CSS in `src/style.css`. Comic Neue is SIL OFL-licensed; see the bundled notice.

Build from a clean commit: `node test.mjs && python3 build.py`. The static host serves `dist/`. No student accounts, personal information, telemetry, or remote game assets. [Build identity](docs/BUILD_IDENTITY.md).

## 3D Review

Open `three/` for an orbitable, full-window workbench. The original flat lab remains available at the root. Choose a gear, set its height, and click the board or add it directly on a selected vertical shaft. Place the crown face up and set its spur partner to a horizontal shaft. The crown example shows the correct arrangement; the default stack shows 12/36 × 1 × 12/60. The transparent height picker snaps axle centers to discrete levels. This is an idealized placement model with procedural VEX IQ-inspired artwork, not exact vendor CAD or a physical collision simulator. It checks interfering gears in the same plane but does not test clearances for every 3D orientation.
