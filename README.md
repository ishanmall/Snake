# 🐍 Snake 3D

**Snake 3D** is a modern 3D interpretation of the classic Snake game, built using JavaScript and Three.js. It transforms traditional grid-based gameplay into a visually detailed experience with a realistic snake model, dynamic movement, physics-inspired animations, glowing food orbs and progressively challenging gameplay.

The game features four difficulty levels, responsive controls, a cinematic 3D arena and custom procedural sound effects.

## 🎮 Game Overview

Guide a detailed 3D viper through a structured arena, collect glowing energy orbs, grow longer and avoid colliding with the arena boundaries, your own body and environmental hazards.

As the snake grows, its movement speed increases. Higher difficulty levels introduce additional mechanics that make collecting food and navigating the arena increasingly challenging.

## ✨ Features

### 🐍 Detailed 3D Snake
- Procedurally generated continuous 3D snake body.
- Custom viper-inspired head with sculpted geometry.
- Realistic-looking reptile scale textures.
- Separate diffuse, bump and roughness texture maps.
- Amber eyes with vertical slit pupils.
- Animated forked tongue.
- Organic body proportions with a tapered tail.
- Smooth body deformation and serpentine movement.
- Animated swallowing bulges after collecting food.

### 🌐 3D Game Environment
- Three.js-powered 3D rendering.
- Dark metallic arena with a framed playfield.
- Subtle grid detailing and crimson-orange accents.
- Cinematic studio lighting with directional, hemisphere and fill lights.
- Dynamic camera movement and responsive framing.
- ACES Filmic tone mapping.
- Adaptive rendering settings for desktop and mobile layouts.

### 🔵 Energy Food System
- Glowing electric-blue food orbs.
- Animated energy pulse and rotating shell.
- Dynamic food placement based on reachable grid positions.
- Food energy depletion in higher difficulty modes.
- Repulsion mechanics that can relocate food when the snake approaches.

### ⚡ Physics-Inspired Movement
- Progressive movement speed based on snake length.
- Temporary kinetic speed bursts after collecting food.
- Damped harmonic oscillator for arena tilt.
- Turning-based torque and acceleration effects.
- Coriolis-inspired camera sway.
- Smooth interpolation between grid positions.
- Serpenoid-inspired lateral body movement.

### 🌀 Environmental Hazards
- Gravitational singularity hazards in higher difficulty modes.
- Timed hazard lifecycle.
- Hazard placement restrictions near the snake's head.
- Food energy decay and replacement mechanics.
- Increasing environmental pressure as difficulty rises.

### 🏆 Scoring System
- Score increases when food is collected.
- Score calculation considers movement speed and food energy.
- Best score saved locally using browser localStorage.
- Live score and best-score display.
- Final game summary showing score, snake length and peak G-force.
- Win condition when the snake fills the available arena.

### 🎚️ Difficulty Modes

| Mode | Gameplay |
|---|---|
| Easy | Lower speed with no gravitational hazards or food-decay mechanics |
| Medium | Food repulsion and limited environmental hazards |
| Hard | Higher speed, stronger repulsion and more hazards |
| Extreme | Maximum speed profile, stronger physics effects and increased hazard pressure |

Each mode has its own movement, acceleration, physics and environmental parameters.

### 🔊 Audio System
- Procedurally generated sound effects using Web Audio API.
- Different sound effects for movement, food collection, turns, hazards and game completion.
- Dynamically generated oscillator-based audio.

### 📱 Responsive Controls
- Keyboard support for desktop.
- On-screen directional controls.
- Touch swipe support for mobile devices.
- Responsive camera framing for portrait and landscape layouts.
- Automatic pause when switching browser tabs.

## 🕹️ Controls

| Action | Control |
|---|---|
| Move Up | Arrow Up / W |
| Move Down | Arrow Down / S |
| Move Left | Arrow Left / A |
| Move Right | Arrow Right / D |
| Pause / Resume | Space |
| Restart | R |
| Mobile Movement | Swipe or on-screen D-pad |
| Pause | Pause button |
| Restart | Restart button |

## 🛠️ Technologies Used

- **HTML5** – Game structure and interface.
- **CSS3** – Responsive layout and visual styling.
- **JavaScript** – Gameplay logic, physics calculations and interactions.
- **Three.js (r128)** – 3D rendering, geometry, materials, lighting and camera.
- **WebGL** – Hardware-accelerated graphics.
- **Web Audio API** – Procedural sound generation.
- **Canvas API** – Procedural texture generation.
- **LocalStorage** – Persistent best-score tracking.

## 🚀 Run Locally

### Requirements
- Modern web browser with WebGL support.
- Internet connection for loading the Three.js CDN dependency.

### Installation

Clone the repository:

```bash
git clone https://github.com/ishanmall/Snake.git
```

Navigate into the project:

```bash
cd Snake
```

Start a local static server:

```bash
npx serve public
```

Open the local URL displayed by the server.

## 📂 Project Structure

```text
Snake/
├── public/
│   ├── index.html
│   ├── script.js
│   └── style.css
├── firebase.json
├── .firebaserc
├── .gitignore
└── README.md
```

## 🧠 Technical Highlights

Some of the more interesting engineering aspects of this project include:

- **Procedural 3D geometry:** The snake body is generated as a continuous dynamically updated tube mesh rather than a collection of separate body segments.
- **Texture generation:** Canvas-generated diffuse, bump and roughness maps provide detailed reptile-like surface appearance.
- **Movement interpolation:** The snake's grid-based movement is interpolated into smooth continuous 3D motion.
- **Physics-inspired animation:** Turning torque, damped oscillation and camera sway create dynamic feedback during movement.
- **Reachability-based spawning:** Breadth-first search identifies reachable grid cells for food placement.
- **Difficulty-dependent mechanics:** Different parameter profiles control speed, food behaviour, environmental hazards and physics effects.

## 👨‍💻 Developer

**Developed by Ishan Mall**

GitHub: https://github.com/ishanmall

Repository: https://github.com/ishanmall/Snake

---

*Snake 3D — A classic arcade experience reimagined with procedural 3D modelling, dynamic movement and physics-inspired gameplay.*
