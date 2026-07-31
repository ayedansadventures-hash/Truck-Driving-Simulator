const canvas = document.getElementById('game-canvas');
const ctx = canvas.getContext('2d');

// Game constants
canvas.width = 800;
canvas.height = 600;

// Off-screen canvas for permanent tire marks
const tireCanvas = document.createElement('canvas');
tireCanvas.width = canvas.width;
tireCanvas.height = canvas.height;
const tireCtx = tireCanvas.getContext('2d');
const hoverImg = new Image();
hoverImg.src = 'hover_pad_blue.png';

// Game State
let gameState = {
    state: 'startScreen', // playing, win, crash, overlay, startScreen, vehicleSelect
    startTime: 0,
    crashes: 0,
    currentTime: 0,
    isHovering: false,
    hoverTimeRemaining: 0
};

let vehicleMode = 'truck'; // 'car' or 'truck'
let pendingMode = null; // 'campaign' or 'practice' — set before vehicle select

// Area 2 and Customization State
let activePayload = 'none'; // 'none', 'coal', 'iron', 'diamonds'
let walletMoney = parseInt(localStorage.getItem('truckSimWallet') || '0');
let customCabColor = '#ff3333'; // Chosen paint swatch color
let isArea2 = false; // Flag to identify if we are in Cargo Depot mode

// Area 2 Sandbox Level Layout
const cargoDepotLevel = {
    name: "Cargo Depot",
    start: { x: 120, y: 120, angle: Math.PI }, // Spawn facing down
    goalBox: { x: 620, y: 440, w: 120, h: 100 }, // Cash out lot at bottom right
    walls: [
        // Outer boundaries
        { x: 0, y: 0, w: 800, h: 20 },
        { x: 0, y: 580, w: 800, h: 20 },
        { x: 0, y: 0, w: 20, h: 600 },
        { x: 780, y: 0, w: 20, h: 600 },
        
        // Loading bay separator
        { x: 220, y: 20, w: 20, h: 240 },
        // Mid lane guides creating a winding path
        { x: 220, y: 380, w: 240, h: 30 },
        { x: 540, y: 200, w: 40, h: 380 },
        { x: 340, y: 120, w: 200, h: 30 }
    ]
};

// Graphics Themes Config
const THEMES = {
    classic: {
        bg: '#4A5D4E', // grass green
        road: '#2B2B2B', // asphalt
        wall: '#8B4513', // wood logs brown
        wallStroke: '#3E2723',
        goalStroke: '#00FF00',
        laneColor: 'rgba(255, 255, 255, 0.08)',
        name: "Classic Yard"
    },
    rustPort: {
        bg: '#1c2833', // dark harbor water
        road: '#2c3e50', // harbor concrete
        wall: '#d35400', // rust cargo orange
        wallStroke: '#7e5109',
        goalStroke: '#2ecc71',
        laneColor: 'rgba(241, 196, 15, 0.1)',
        name: "Rust Port"
    },
    cyberDepot: {
        bg: '#050811', // deep space
        road: '#0d1117', // tech floor
        wall: '#1a0f30', // dark purple
        wallStroke: '#ff007f', // glowing hot pink
        goalStroke: '#00ffff', // neon cyan
        laneColor: 'rgba(0, 242, 255, 0.15)',
        name: "Cyber Depot",
        glow: '#ff007f'
    },
    sandstone: {
        bg: '#ebd3b4', // sand
        road: '#a0522d', // sienna clay
        wall: '#5c3d2e', // dark terracotta
        wallStroke: '#2d1b13',
        goalStroke: '#27ae60',
        laneColor: 'rgba(255, 255, 255, 0.15)',
        name: "Sandstone Outpost"
    },
    hazard: {
        bg: '#3e464c', // concrete floor
        road: '#2c3e50', // darker panel grey
        wall: '#f1c40f', // hazard stripes yellow
        wallStroke: '#1b2631',
        goalStroke: '#2ecc71',
        laneColor: 'rgba(241, 196, 15, 0.12)',
        name: "Hazard Zone",
        isHazard: true
    },
    frosty: {
        bg: '#eaedea', // snow
        road: '#34495e', // dark ice grey
        wall: '#2980b9', // frost blue
        wallStroke: '#1b4f72',
        goalStroke: '#2ecc71',
        laneColor: 'rgba(255, 255, 255, 0.25)',
        name: "Frosty Dock"
    },
    magma: {
        bg: '#160802', // dark magma crust
        road: '#3e1707', // basalt floor
        wall: '#d35400', // glowing lava red
        wallStroke: '#922b21',
        goalStroke: '#ff5733',
        laneColor: 'rgba(211, 84, 0, 0.2)',
        name: "Magma Quarry",
        glow: '#d35400'
    },
    midnight: {
        bg: '#0a0f1d', // deep blue night
        road: '#1a2238', // midnight grid
        wall: '#004c87', // dark blue barrier
        wallStroke: '#002c54',
        goalStroke: '#00ffcc',
        laneColor: 'rgba(0, 255, 204, 0.1)',
        name: "Midnight Grid"
    },
    cargoDepot: {
        bg: '#1B2631', // dock yard dark steel
        road: '#17202A', // dark asphalt
        wall: '#2E4053', // container steel blue
        wallStroke: '#1C2833',
        goalStroke: '#00ffcc',
        laneColor: 'rgba(255, 255, 255, 0.08)',
        name: "Cargo Loading Hub"
    }
};

function getCurrentTheme() {
    if (isArea2) return THEMES.cargoDepot;
    if (currentLevelIndex === -2) return THEMES.classic; // tutorial
    if (currentLevelIndex === -1) return THEMES.classic; // practice
    
    const themeKeys = ['classic', 'rustPort', 'cyberDepot', 'sandstone', 'hazard', 'frosty', 'magma', 'midnight'];
    const key = themeKeys[Math.abs(currentLevelIndex) % themeKeys.length];
    return THEMES[key] || THEMES.classic;
}

// Settings
let settings = {
    sensitivity: 1.0,
    volume: 0.8,
    deviceMode: 'auto',
    muted: false
};

/* --- Level Structure --- */
const truckPracticeLevel = {
    name: "Practice",
    start: { x: 400, y: 430, angle: 0 }, // Moved up from 450 to clear bottom wall
    goalBox: { x: 620, y: 250, w: 120, h: 120 }, // Park to start game
    walls: [
        { x: 0, y: 0, w: 800, h: 20 },
        { x: 0, y: 580, w: 800, h: 20 },
        { x: 0, y: 0, w: 20, h: 600 },
        { x: 780, y: 0, w: 20, h: 600 },
        { x: 200, y: 200, w: 40, h: 40 }, // Obstacles
        { x: 200, y: 400, w: 40, h: 40 },
        { x: 500, y: 100, w: 40, h: 40 },
        { x: 500, y: 500, w: 40, h: 40 }
    ]
};

const carPracticeLevel = {
    name: "Car Practice",
    start: { x: 400, y: 500, angle: 0 },
    goalBox: { x: 600, y: 100, w: 80, h: 80 },
    walls: [
        { x: 0, y: 0, w: 800, h: 20 },
        { x: 0, y: 580, w: 800, h: 20 },
        { x: 0, y: 0, w: 20, h: 600 },
        { x: 780, y: 0, w: 20, h: 600 },
        // Tighter slalom for practice
        { x: 150, y: 350, w: 20, h: 20 },
        { x: 250, y: 250, w: 20, h: 20 },
        { x: 350, y: 350, w: 20, h: 20 },
        { x: 450, y: 250, w: 20, h: 20 },
        { x: 550, y: 350, w: 20, h: 20 }
    ]
};

const truckLevels = [
    {
        name: "1",
        start: { x: 550, y: 250, angle: 0 },
        goalBox: { x: 240, y: 50, w: 150, h: 100 },
        walls: [
            { x: 200, y: -10, w: 40, h: 400 },
            { x: 240, y: 380, w: 160, h: 20 },
            { x: 410, y: 220, w: 30, h: 60 },
            { x: 600, y: 420, w: 40, h: 200 }
        ]
    },
    {
        name: "2",
        start: { x: 100, y: 500, angle: -Math.PI / 2 },
        goalBox: { x: 620, y: 50, w: 150, h: 100 },
        walls: [
            { x: 200, y: 150, w: 400, h: 40 },
            { x: 400, y: 190, w: 40, h: 250 },
            { x: 100, y: -10, w: 40, h: 300 },
            { x: 600, y: 350, w: 200, h: 40 }
        ]
    },
    {
        name: "3",
        // L-Shaped Corridor
        start: { x: 100, y: 400, angle: 0 },
        goalBox: { x: 600, y: 60, w: 120, h: 100 },
        walls: [
            // Outer L boundary
            { x: 30, y: 10, w: 10, h: 550 },     // Left outer wall
            { x: 30, y: 550, w: 270, h: 10 },     // Bottom wall
            { x: 290, y: 180, w: 10, h: 380 },    // Inner corner vertical
            { x: 290, y: 180, w: 470, h: 10 },    // Inner corner horizontal
            { x: 750, y: 10, w: 10, h: 180 },     // Right outer wall
            { x: 30, y: 10, w: 730, h: 10 },      // Top wall
            // Obstacle
            { x: 130, y: 250, w: 40, h: 40 }
        ]
    },
    {
        name: "4",
        // Loading Dock - Drive into a wide bay
        start: { x: 400, y: 400, angle: 0 },
        goalBox: { x: 30, y: 250, w: 150, h: 120 },
        walls: [
            // Top warehouse wall
            { x: 0, y: 0, w: 800, h: 20 },
            // Bottom edge
            { x: 0, y: 580, w: 800, h: 20 },
            // Left edge
            { x: 0, y: 0, w: 20, h: 230 },
            // Dock divider between bay 1 and bay 2
            { x: 0, y: 400, w: 20, h: 200 },
            // Right side barrier
            { x: 600, y: 150, w: 20, h: 300 },
            // Central pillar for challenge
            { x: 300, y: 250, w: 35, h: 35 },
            // Top-right obstacle
            { x: 650, y: 50, w: 40, h: 40 }
        ]
    },
    {
        name: "5: The Yard",
        // The Yard - Wide turns, tight parking
        start: { x: 180, y: 80, angle: Math.PI / 2 }, // Moved right to 180 to clear left wall for trailer
        goalBox: { x: 640, y: 440, w: 120, h: 100 },
        walls: [
            // Container stacks
            { x: 250, y: 0, w: 60, h: 200 },
            { x: 250, y: 350, w: 60, h: 250 },
            { x: 500, y: 150, w: 300, h: 60 },
            { x: 0, y: 250, w: 150, h: 60 },
            { x: 450, y: 380, w: 40, h: 220 }, // Bay entry wall
            { x: 760, y: 380, w: 40, h: 220 }, // Side barrier
            // Border
            { x: 0, y: 0, w: 800, h: 10 },
            { x: 0, y: 590, w: 800, h: 10 },
            { x: 0, y: 0, w: 10, h: 600 },
            { x: 790, y: 0, w: 10, h: 600 }
        ]
    },
    {
        name: "6",
        // Highway Exit - Simplified for better playability
        start: { x: 50, y: 300, angle: -Math.PI / 2 },
        goalBox: { x: 640, y: 430, w: 130, h: 110 },
        walls: [
            // Highway barriers (widened)
            { x: 0, y: 150, w: 550, h: 25 },
            { x: 0, y: 450, w: 350, h: 25 },
            // Exit ramp walls (shortened for wider turns)
            { x: 550, y: 150, w: 25, h: 150 },
            { x: 400, y: 450, w: 25, h: 100 },
            // Parking area walls (expanded for easier entry)
            { x: 600, y: 300, w: 180, h: 25 },
            { x: 780, y: 325, w: 20, h: 275 },
            { x: 600, y: 575, w: 200, h: 25 }
        ]
    },
    {
        name: "7",
        // The Gauntlet - Ultimate challenge!
        start: { x: 300, y: 400, angle: 0 }, // Moved to clear both bottom and internal walls
        goalBox: { x: 350, y: 20, w: 120, h: 80 },
        walls: [
            // Border
            { x: 0, y: 0, w: 800, h: 10 },
            { x: 0, y: 590, w: 800, h: 10 },
            { x: 0, y: 0, w: 10, h: 600 },
            { x: 790, y: 0, w: 10, h: 600 },
            // Scattered pillars
            { x: 150, y: 100, w: 35, h: 35 },
            { x: 600, y: 100, w: 35, h: 35 },
            { x: 100, y: 300, w: 35, h: 35 },
            { x: 350, y: 250, w: 35, h: 35 },
            { x: 650, y: 350, w: 35, h: 35 },
            { x: 200, y: 450, w: 35, h: 35 },
            { x: 550, y: 480, w: 35, h: 35 },
            // Wider garage entrance
            { x: 280, y: 10, w: 30, h: 120 },
            { x: 520, y: 10, w: 30, h: 120 },
            // Side barriers (pushed back)
            { x: 50, y: 180, w: 180, h: 25 },
            { x: 600, y: 220, w: 180, h: 25 }
        ]
    },
    {
        name: "8: Mega Gauntlet",
        // Mega Gauntlet - Wide channels, grand scale
        start: { x: 100, y: 480, angle: Math.PI / 2 },
        goalBox: { x: 650, y: 40, w: 120, h: 100 },
        walls: [
            // Two large horizontal barriers forming a smooth S-path
            { x: 0, y: 400, w: 600, h: 30 },   // Gap on the right: 200px (800-600)
            { x: 200, y: 200, w: 600, h: 30 }, // Gap on the left: 200px (200-0)
            // Simple guide at the end - ensures path to goal box is clear but requires precision
            { x: 600, y: 0, w: 25, h: 100 }
        ]
    }
];

const tutorialLevel = {
    name: "Tutorial",
    start: { x: 200, y: 500, angle: Math.PI / 2 },
    goalBox: { x: 650, y: 250, w: 120, h: 120 },
    walls: [
        { x: 0, y: 0, w: 800, h: 20 },
        { x: 0, y: 580, w: 800, h: 20 },
        { x: 0, y: 20, w: 20, h: 560 },
        { x: 780, y: 20, w: 20, h: 560 }
    ]
};

const carLevels = [
    {
        name: "C1: Mini Slalom",
        start: { x: 80, y: 500, angle: 0 },
        goalBox: { x: 680, y: 50, w: 60, h: 60 },
        walls: [
            { x: 200, y: 0, w: 20, h: 480 },
            { x: 400, y: 120, w: 20, h: 480 },
            { x: 600, y: 0, w: 20, h: 480 }
        ]
    },
    {
        name: "C2: Precision Gap",
        start: { x: 100, y: 100, angle: Math.PI },
        goalBox: { x: 365, y: 500, w: 70, h: 70 },
        walls: [
            { x: 0, y: 400, w: 350, h: 20 },
            { x: 450, y: 400, w: 350, h: 20 },
            { x: 350, y: 420, w: 20, h: 180 },
            { x: 430, y: 420, w: 20, h: 180 }
        ]
    },
    {
        name: "C3: The S-Curve",
        start: { x: 100, y: 500, angle: -Math.PI / 2 },
        goalBox: { x: 700, y: 300, w: 60, h: 60 },
        walls: [
            { x: 150, y: 100, w: 500, h: 20 },
            { x: 150, y: 300, w: 500, h: 20 },
            { x: 150, y: 500, w: 500, h: 20 },
            { x: 650, y: 100, w: 20, h: 200 },
            { x: 150, y: 320, w: 20, h: 180 }
        ]
    },
    {
        name: "C4: Pillar Maze",
        start: { x: 400, y: 300, angle: 0 },
        goalBox: { x: 40, y: 40, w: 60, h: 60 },
        walls: [
            { x: 200, y: 200, w: 20, h: 20 },
            { x: 200, y: 400, w: 20, h: 20 },
            { x: 400, y: 200, w: 20, h: 20 },
            { x: 400, y: 400, w: 20, h: 20 },
            { x: 600, y: 200, w: 20, h: 20 },
            { x: 600, y: 400, w: 20, h: 20 },
            // Added more pillars to harden
            { x: 300, y: 100, w: 20, h: 20 },
            { x: 500, y: 100, w: 20, h: 20 },
            { x: 300, y: 500, w: 20, h: 20 },
            { x: 500, y: 500, w: 20, h: 20 },
            { x: 100, y: 300, w: 20, h: 20 },
            { x: 700, y: 300, w: 20, h: 20 },
            { x: 400, y: 50, w: 20, h: 20 },
            { x: 400, y: 550, w: 20, h: 20 },
            { x: 100, y: 100, w: 600, h: 10 },
            { x: 100, y: 500, w: 600, h: 10 }
        ]
    },
    {
        name: "C5: Final Zip",
        start: { x: 400, y: 550, angle: 0 },
        goalBox: { x: 360, y: 10, w: 80, h: 60 }, // Wider goal too
        walls: [
            { x: 330, y: 0, w: 10, h: 400 },
            { x: 460, y: 0, w: 10, h: 400 },
            { x: 0, y: 400, w: 340, h: 10 },
            { x: 460, y: 400, w: 340, h: 10 }
        ]
    },
    {
        name: "C6: Corner Pocket",
        start: { x: 50, y: 50, angle: Math.PI / 2 },
        goalBox: { x: 720, y: 520, w: 50, h: 50 },
        walls: [
            { x: 0, y: 150, w: 600, h: 20 },
            { x: 100, y: 350, w: 700, h: 20 },
            { x: 700, y: 0, w: 20, h: 150 }
        ]
    },
    {
        name: "C7: The Funnel",
        start: { x: 400, y: 100, angle: Math.PI },
        goalBox: { x: 375, y: 540, w: 50, h: 40 },
        walls: [
            { x: 0, y: 300, w: 335, h: 20 },
            { x: 465, y: 300, w: 335, h: 20 },
            { x: 250, y: 450, w: 115, h: 20 },
            { x: 435, y: 450, w: 115, h: 20 }
        ]
    },
    {
        name: "C8: Precision 8",
        start: { x: 400, y: 300, angle: 0 },
        goalBox: { x: 375, y: 275, w: 50, h: 50 },
        walls: [
            { x: 300, y: 150, w: 200, h: 10 },
            { x: 300, y: 440, w: 200, h: 10 },
            { x: 150, y: 200, w: 10, h: 200 },
            { x: 640, y: 200, w: 10, h: 200 }
        ]
    }
];

function getCurrentLevels() {
    return vehicleMode === 'car' ? carLevels : truckLevels;
}

function getCurrentPracticeLevel() {
    return vehicleMode === 'car' ? carPracticeLevel : truckPracticeLevel;
}

let currentLevelIndex = 0;
let particles = []; // Array to hold smoke exhaust particles
let crashAnim = {
    active: false,
    windshieldCracked: false,
    particles: []
};

let tutorialState = {
    step: 0,
    moved: false,
    steered: false,
    shifted: false,
    reversed: false
};

const tutorialSteps = [
    "Welcome! Hold **W** or **Up Arrow** to move forward.",
    "Great! Now use **A/D** or **Left/Right** to steer your truck.",
    "Speed up! Press **J** to shift up to Gear 2.",
    "Reverse is handled in Gear 1. Hold **S** or **Down Arrow** to back up.",
    "Now, park the trailer perfectly in the **GREEN BOX**."
];

let level1State = {
    step: 0
};

const level1Steps = [
    "Welcome Captain! Hold **W** or **Up Arrow** to drive forward, and steer left around the wall.",
    "Corridor cleared! Align your truck with the parking slot ahead.",
    "Now reverse and park the trailer inside the **GREEN GOAL BOX**!"
];

function updateLevel1TutorialUI() {
    let overlay = document.getElementById('level1-tutorial-overlay');
    if (currentLevelIndex !== 0 || vehicleMode !== 'truck') {
        if (overlay) overlay.remove();
        return;
    }
    
    if (!overlay) {
        overlay = document.createElement('div');
        overlay.id = 'level1-tutorial-overlay';
        document.getElementById('game-container').appendChild(overlay);
    }
    
    overlay.innerHTML = level1Steps[level1State.step].replace(/\*\*(.*?)\*\*/g, '<span style="color: #ff8c1a; font-weight: bold;">$1</span>');
}

function updateTutorialUI() {
    let overlay = document.getElementById('tutorial-overlay');
    if (currentLevelIndex !== -2) {
        if (overlay) overlay.remove();
        return;
    }
    
    if (!overlay) {
        overlay = document.createElement('div');
        overlay.id = 'tutorial-overlay';
        document.getElementById('game-container').appendChild(overlay);
    }
    
    // Replace markdown-style bold with HTML
    overlay.innerHTML = tutorialSteps[tutorialState.step].replace(/\*\*(.*?)\*\*/g, '<span style="color: #ff8c1a;">$1</span>');
}

function isTruckCampaignComplete() {
    for (let i = 0; i < truckLevels.length; i++) {
        const key = `truck-sim-highscore-truck-${i}`;
        const highScore = localStorage.getItem(key);
        if (!highScore || parseInt(highScore) <= 0) return false;
    }
    return true;
}

// Player (Truck Cab)
const truck = {
    x: 0,
    y: 0,
    vx: 0, // velocity X
    vy: 0, // velocity Y
    width: 38,   // Cab width
    height: 44,  // Cab height
    angle: 0,
    steeringAngle: 0,
    maxSteering: 0.6,
    speed: 0,
    gear: 1,     // Current gear (1 to 4)
    maxSpeed: 6.0,
    acceleration: 0.2,
    friction: 0.08,
    turnSpeed: 0.06,
    hitchOffset: 20 // Distance from cab center to attachment point
};

// Viewport Camera System
const camera = {
    x: 400,
    y: 300,
    zoom: 1.0,
    targetZoom: 1.0,
    shake: 0
};

// Blinking indicators system
const indicators = {
    left: false,
    right: false,
    timer: 0,
    state: false
};

const gears = {
    1: { speed: 3.5, accel: 0.10 }, // Slowest and most controlled
    2: { speed: 5.5, accel: 0.12 },
    3: { speed: 8.0, accel: 0.16 },
    4: { speed: 11.0, accel: 0.20 }  // Fastest and most powerful
};

// Trailer
const trailer = {
    x: 0,
    y: 0,
    width: 44,
    height: 100,
    angle: 0,
    followDistance: 64 // Distance from hitch to trailer center
};

// Input Handling
const keys = { ArrowUp: false, ArrowDown: false, ArrowLeft: false, ArrowRight: false, w: false, a: false, s: false, d: false };

// --- Audio Engine ---
let audioCtx = null;
let engineOsc = null;
let engineGain;
let engineFilter;
let engineOsc2 = null;
let turboOsc = null;
let noiseBuffer = null;
let noiseSource = null;
let airBrakeGain = null;
let airBrakeFilter = null;
let skidGain = null;
let skidFilter = null;
let backupGain = null;
let backupOsc = null;

// --- Achievements Data ---
const achievements = {
    "first_park": { name: "First Park", desc: "Completed your first level!", icon: "🔰", unlocked: false },
    "safe_driver": { name: "Safe Driver", desc: "Completed a level with 0 crashes.", icon: "🛡️", unlocked: false },
    "speed_demon": { name: "Speed Demon", desc: "Completed a level in under 15 seconds.", icon: "⚡", unlocked: false },
    "yard_master": { name: "Master of the Yard", desc: "Completed Truck Level 5.", icon: "🏗️", unlocked: false },
    "car_pro": { name: "Car Professional", desc: "Completed all Car levels.", icon: "🏎️", unlocked: false },
    "drift_king": { name: "Drift King", desc: "Complete a level with sensitivity > 1.8.", icon: "🔥", unlocked: false },
    "persistence": { name: "Persistence", desc: "Complete a level after 10+ crashes.", icon: "🦾", unlocked: false },
    "trucking_pro": { name: "Trucking Professional", desc: "Complete all Truck levels.", icon: "🚛", unlocked: false }
};

function loadAchievements() {
    const saved = localStorage.getItem('truckSimAchievements');
    if (saved) {
        const parsed = JSON.parse(saved);
        for (let key in parsed) {
            if (achievements[key]) achievements[key].unlocked = parsed[key];
        }
    }
}

function saveAchievements() {
    const toSave = {};
    for (let key in achievements) {
        toSave[key] = achievements[key].unlocked;
    }
    localStorage.setItem('truckSimAchievements', JSON.stringify(toSave));
}

function saveSettings() {
    localStorage.setItem('truckSimSettings', JSON.stringify(settings));
}

function loadSettings() {
    try {
        const saved = localStorage.getItem('truckSimSettings');
        if (saved) {
            const parsed = JSON.parse(saved);
            // Protect against old or corrupted settings
            if (parsed && typeof parsed === 'object') {
                Object.assign(settings, parsed);
            }
        }
    } catch (e) {
        console.warn("Could not load settings from localStorage:", e);
    }
    
    // Sync UI elements (safely)
    const sensSlider = document.getElementById('sensitivity-slider');
    if (sensSlider) {
        sensSlider.value = settings.sensitivity;
        document.getElementById('sensitivity-value').innerText = settings.sensitivity.toFixed(1);
    }
    
    const volSlider = document.getElementById('volume-slider');
    if (volSlider) {
        volSlider.value = settings.volume;
        document.getElementById('volume-value').innerText = Math.round(settings.volume * 100) + "%";
    }
    
    const muteToggle = document.getElementById('mute-toggle');
    if (muteToggle) {
        muteToggle.checked = settings.muted;
    }
    
    updateDeviceUI();
    updateMuteUI();
}


function unlockAchievement(id) {
    if (achievements[id] && !achievements[id].unlocked) {
        achievements[id].unlocked = true;
        saveAchievements();
        showAchievementPopup(achievements[id]);
    }
}

function showAchievementPopup(achievement) {
    const popup = document.createElement('div');
    popup.style.cssText = `
        position: fixed; bottom: 20px; right: 20px;
        background: rgba(0,0,0,0.85); color: white;
        padding: 15px 25px; border-radius: 12px;
        border-left: 5px solid #ffd700; z-index: 1000;
        display: flex; align-items: center; gap: 15px;
        animation: slideInAchievement 0.5s ease-out;
        font-family: sans-serif; box-shadow: 0 4px 15px rgba(0,0,0,0.5);
    `;
    popup.innerHTML = `
        <span style="font-size: 30px;">${achievement.icon}</span>
        <div>
            <div style="font-weight: bold; color: #ffd700;">Achievement Unlocked!</div>
            <div style="font-size: 14px;">${achievement.name}</div>
        </div>
    `;
    document.body.appendChild(popup);

    // Add animation style if not exists
    if (!document.getElementById('achievement-anim')) {
        const style = document.createElement('style');
        style.id = 'achievement-anim';
        style.innerHTML = `
            @keyframes slideInAchievement {
                from { transform: translateX(120%); opacity: 0; }
                to { transform: translateX(0); opacity: 1; }
            }
        `;
        document.head.appendChild(style);
    }

    setTimeout(() => {
        popup.style.animation = 'slideInAchievement 0.5s ease-in reverse forwards';
        setTimeout(() => popup.remove(), 500);
    }, 4000);
}

function updateAchievementsUI() {
    const list = document.getElementById('achievements-list');
    list.innerHTML = '';
    for (let key in achievements) {
        const ach = achievements[key];
        const item = document.createElement('div');
        item.className = `achievement-item ${ach.unlocked ? 'unlocked' : ''}`;
        item.innerHTML = `
            <div class="achievement-icon">${ach.icon}</div>
            <div class="achievement-info">
                <div class="achievement-name">${ach.name}</div>
                <div class="achievement-desc">${ach.desc}</div>
            </div>
        `;
        list.appendChild(item);
    }
}

function updateLevelSelectUI() {
    const grid = document.getElementById('level-grid');
    grid.innerHTML = '';
    const levels = getCurrentLevels();

    levels.forEach((level, index) => {
        const tile = document.createElement('div');
        tile.className = 'level-tile';

        const key = `truck-sim-highscore-${vehicleMode}-${index}`;
        const highScore = localStorage.getItem(key) || 0;

        tile.innerHTML = `
            <div class="level-name">${level.name}</div>
            <div class="level-score">Best: ${highScore}</div>
        `;

        tile.onclick = () => {
            initAudio();
            document.getElementById('level-select-overlay').style.display = 'none';
            loadLevel(index);
        };

        grid.appendChild(tile);
    });
}
// --- End Achievements & Level Select ---

function createNoiseBuffer() {
    if (!audioCtx) return null;
    let bufferSize = 2 * audioCtx.sampleRate,
        buffer = audioCtx.createBuffer(1, bufferSize, audioCtx.sampleRate),
        output = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
        output[i] = Math.random() * 2 - 1;
    }
    return buffer;
}

function initAudio() {
    if (audioCtx) return; // already initialized

    audioCtx = new (window.AudioContext || window.webkitAudioContext)();

    // 1. Diesel engine (Oscillator 1 - Sawtooth)
    engineOsc = audioCtx.createOscillator();
    engineOsc.type = 'sawtooth';
    engineOsc.frequency.value = 30;

    // 2. Diesel cylinders (Oscillator 2 - Square wave at half frequency for engine chugs)
    engineOsc2 = audioCtx.createOscillator();
    engineOsc2.type = 'square';
    engineOsc2.frequency.value = 15;

    // Filter for engine rumble
    engineFilter = audioCtx.createBiquadFilter();
    engineFilter.type = 'lowpass';
    engineFilter.frequency.value = 85;

    engineGain = audioCtx.createGain();
    engineGain.gain.value = 0;

    engineOsc.connect(engineFilter);
    engineOsc2.connect(engineFilter);
    engineFilter.connect(engineGain);
    engineGain.connect(audioCtx.destination);

    engineOsc.start();
    engineOsc2.start();

    // 3. Turbocharger Whistle
    turboOsc = audioCtx.createOscillator();
    turboOsc.type = 'sine';
    turboOsc.frequency.value = 1000;
    
    let turboFilter = audioCtx.createBiquadFilter();
    turboFilter.type = 'bandpass';
    turboFilter.frequency.value = 1500;
    turboFilter.Q.value = 3.0;

    let turboGain = audioCtx.createGain();
    turboGain.gain.value = 0; // Starts silent

    turboOsc.connect(turboFilter);
    turboFilter.connect(turboGain);
    turboGain.connect(audioCtx.destination);
    turboOsc.start();
    
    window.turboGainNode = turboGain;
    window.turboOscNode = turboOsc;

    // 4. White Noise Engine (Air Brakes & Tyre Screech)
    noiseBuffer = createNoiseBuffer();
    noiseSource = audioCtx.createBufferSource();
    noiseSource.buffer = noiseBuffer;
    noiseSource.loop = true;

    // Air Brake Filter & Gain
    airBrakeFilter = audioCtx.createBiquadFilter();
    airBrakeFilter.type = 'bandpass';
    airBrakeFilter.frequency.value = 1000;
    airBrakeFilter.Q.value = 1.5;

    airBrakeGain = audioCtx.createGain();
    airBrakeGain.gain.value = 0;

    // Skid Filter & Gain
    skidFilter = audioCtx.createBiquadFilter();
    skidFilter.type = 'bandpass';
    skidFilter.frequency.value = 800;
    skidFilter.Q.value = 2.0;

    skidGain = audioCtx.createGain();
    skidGain.gain.value = 0;

    // Connect noise to air brakes and skids
    noiseSource.connect(airBrakeFilter);
    airBrakeFilter.connect(airBrakeGain);
    airBrakeGain.connect(audioCtx.destination);

    noiseSource.connect(skidFilter);
    skidFilter.connect(skidGain);
    skidGain.connect(audioCtx.destination);

    noiseSource.start();

    // 5. Backup gain node
    backupGain = audioCtx.createGain();
    backupGain.gain.value = 0;
    backupGain.connect(audioCtx.destination);
}

function playCrashSound() {
    if (!audioCtx || settings.muted) return;
    
    // Bass thump impact
    let thumpOsc = audioCtx.createOscillator();
    let thumpGain = audioCtx.createGain();
    thumpOsc.type = 'sine';
    thumpOsc.frequency.setValueAtTime(80, audioCtx.currentTime);
    thumpOsc.frequency.exponentialRampToValueAtTime(10, audioCtx.currentTime + 0.35);
    thumpGain.gain.setValueAtTime(0.6 * settings.volume, audioCtx.currentTime);
    thumpGain.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + 0.35);
    thumpOsc.connect(thumpGain);
    thumpGain.connect(audioCtx.destination);
    thumpOsc.start();
    thumpOsc.stop(audioCtx.currentTime + 0.35);

    // Metal crunch (noise burst)
    let crunchSource = audioCtx.createBufferSource();
    crunchSource.buffer = noiseBuffer || createNoiseBuffer();
    
    let crunchFilter = audioCtx.createBiquadFilter();
    crunchFilter.type = 'bandpass';
    crunchFilter.frequency.setValueAtTime(1500, audioCtx.currentTime);
    crunchFilter.Q.value = 2.0;

    let crunchGain = audioCtx.createGain();
    crunchGain.gain.setValueAtTime(0.4 * settings.volume, audioCtx.currentTime);
    crunchGain.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + 0.35);

    crunchSource.connect(crunchFilter);
    crunchFilter.connect(crunchGain);
    crunchGain.connect(audioCtx.destination);
    crunchSource.start();
    crunchSource.stop(audioCtx.currentTime + 0.35);
}

function triggerTireSmokeParticles() {
    if (Math.random() > 0.45) return;
    
    // Tire smoke particle color depends on theme!
    const theme = getCurrentTheme();
    let smokeColor = 'rgba(230, 230, 230, '; // default white tire smoke
    
    if (theme && theme.bg) {
        if (theme.bg === '#ebd3b4') { // Sandstone sand dust
            smokeColor = 'rgba(200, 175, 140, ';
        } else if (theme.bg === '#4A5D4E') { // Grass green debris
            smokeColor = 'rgba(100, 135, 100, ';
        }
    }
    
    // Spawn from wheels
    let wX1 = truck.x - Math.cos(truck.angle) * 15;
    let wY1 = truck.y - Math.sin(truck.angle) * 15;
    let wX2 = truck.x + Math.cos(truck.angle) * 15;
    let wY2 = truck.y + Math.sin(truck.angle) * 15;
    
    let spawnX = (Math.random() < 0.5) ? wX1 : wX2;
    let spawnY = (Math.random() < 0.5) ? wY1 : wY2;

    particles.push({
        x: spawnX,
        y: spawnY,
        vx: (Math.random() - 0.5) * 1.0 - (truck.vx * 0.15),
        vy: (Math.random() - 0.5) * 1.0 - (truck.vy * 0.15),
        life: 0.55,
        size: 3.5 + Math.random() * 4,
        colorTemplate: smokeColor
    });
}

function playHonkSound() {
    // Background truck horn
    playAirHorn();
}

function playAirHorn() {
    if (!audioCtx || settings.muted) return;
    let osc1 = audioCtx.createOscillator();
    let osc2 = audioCtx.createOscillator();
    let gainNode = audioCtx.createGain();
    
    osc1.type = 'sawtooth';
    osc2.type = 'sawtooth';
    
    // Dual-tone diesel air horn chord
    osc1.frequency.value = 160;
    osc2.frequency.value = 196;
    
    let filterNode = audioCtx.createBiquadFilter();
    filterNode.type = 'lowpass';
    filterNode.frequency.value = 800; // brassy lowpass filter
    
    gainNode.gain.setValueAtTime(0, audioCtx.currentTime);
    gainNode.gain.linearRampToValueAtTime(0.35 * settings.volume, audioCtx.currentTime + 0.04);
    gainNode.gain.setValueAtTime(0.35 * settings.volume, audioCtx.currentTime + 0.32);
    gainNode.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + 0.42);
    
    osc1.connect(filterNode);
    osc2.connect(filterNode);
    filterNode.connect(gainNode);
    gainNode.connect(audioCtx.destination);
    
    osc1.start();
    osc2.start();
    osc1.stop(audioCtx.currentTime + 0.42);
    osc2.stop(audioCtx.currentTime + 0.42);
}

function playAirBrakeSound() {
    if (!audioCtx || settings.muted || !airBrakeGain) return;
    let now = audioCtx.currentTime;
    airBrakeGain.gain.cancelScheduledValues(now);
    airBrakeGain.gain.setValueAtTime(0, now);
    airBrakeGain.gain.linearRampToValueAtTime(0.20 * settings.volume, now + 0.04);
    airBrakeGain.gain.exponentialRampToValueAtTime(0.001, now + 0.45);
}

function playBackupBeep() {
    if (!audioCtx || settings.muted) return;
    let osc = audioCtx.createOscillator();
    let gainNode = audioCtx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(1000, audioCtx.currentTime); // Standard 1000Hz beeper
    gainNode.gain.setValueAtTime(0, audioCtx.currentTime);
    gainNode.gain.linearRampToValueAtTime(0.12 * settings.volume, audioCtx.currentTime + 0.05);
    gainNode.gain.setValueAtTime(0.12 * settings.volume, audioCtx.currentTime + 0.25);
    gainNode.gain.linearRampToValueAtTime(0, audioCtx.currentTime + 0.3);
    osc.connect(gainNode);
    gainNode.connect(audioCtx.destination);
    osc.start();
    osc.stop(audioCtx.currentTime + 0.3);
}

function playIndicatorSound(isTick) {
    if (!audioCtx || settings.muted) return;
    let osc = audioCtx.createOscillator();
    let gainNode = audioCtx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(isTick ? 800 : 550, audioCtx.currentTime);
    gainNode.gain.setValueAtTime(0.06 * settings.volume, audioCtx.currentTime);
    gainNode.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + 0.035);
    osc.connect(gainNode);
    gainNode.connect(audioCtx.destination);
    osc.start();
    osc.stop(audioCtx.currentTime + 0.04);
}

function updateScreech(intensity) {
    if (!audioCtx || settings.muted || !skidGain || !skidFilter) return;
    let targetGain = intensity * 0.12 * settings.volume;
    skidGain.gain.setTargetAtTime(targetGain, audioCtx.currentTime, 0.05);
    skidFilter.frequency.setTargetAtTime(800 + intensity * 600, audioCtx.currentTime, 0.05);
}

let lastWTime = 0;
let lastSTime = 0;
const DOUBLE_TAP_MS = 250;

window.addEventListener('keydown', (e) => {
    if (keys.hasOwnProperty(e.key)) {
        keys[e.key] = true;
    }
    // Gear shifting with J (upshift) and K (downshift)
    if (e.key === 'j' || e.key === 'J') {
        if (truck.gear < 4) {
            truck.gear++;
            playAirBrakeSound();
        }
        document.getElementById('gear-display').innerText = truck.gear;
    } else if (e.key === 'k' || e.key === 'K') {
        if (truck.gear > 1) {
            truck.gear--;
            playAirBrakeSound();
        }
        document.getElementById('gear-display').innerText = truck.gear;
    }
    
    // Air horn trigger
    if (e.key === 'h' || e.key === 'H') {
        playAirHorn();
    }
    
    // Quick Mute toggle with M key
    if (e.key === 'm' || e.key === 'M') {
        settings.muted = !settings.muted;
        document.getElementById('mute-toggle').checked = settings.muted;
        updateMuteUI();
        saveSettings();
    }
});

window.addEventListener('keyup', (e) => {
    if (keys.hasOwnProperty(e.key)) keys[e.key] = false;
});

// --- Procedural Hover Pad Generation ---
let currentHoverPads = [];
const HOVER_PAD_SIZE = 50;

function rectsOverlap(a, b) {
    return a.x < b.x + b.w && a.x + a.w > b.x &&
           a.y < b.y + b.h && a.y + a.h > b.y;
}

function generateHoverPads(level) {
    currentHoverPads = [];
    const padCount = 1 + Math.floor(Math.random() * 2); // 1-2 pads
    const margin = 40; // Stay away from canvas edges

    for (let i = 0; i < padCount; i++) {
        let placed = false;
        for (let attempt = 0; attempt < 50; attempt++) {
            const pad = {
                x: margin + Math.random() * (canvas.width - HOVER_PAD_SIZE - margin * 2),
                y: margin + Math.random() * (canvas.height - HOVER_PAD_SIZE - margin * 2),
                w: HOVER_PAD_SIZE,
                h: HOVER_PAD_SIZE
            };

            // Check against walls (with padding)
            let overlaps = false;
            for (let wall of level.walls) {
                const bufferedWall = { x: wall.x - 15, y: wall.y - 15, w: wall.w + 30, h: wall.h + 30 };
                if (rectsOverlap(pad, bufferedWall)) { overlaps = true; break; }
            }
            if (overlaps) continue;

            // Check against goal box
            if (rectsOverlap(pad, level.goalBox)) continue;

            // Check against start position
            const startRect = { x: level.start.x - 40, y: level.start.y - 40, w: 80, h: 80 };
            if (rectsOverlap(pad, startRect)) continue;

            // Check against already placed pads
            let tooClose = false;
            for (let existing of currentHoverPads) {
                if (rectsOverlap(pad, { x: existing.x - 20, y: existing.y - 20, w: existing.w + 40, h: existing.h + 40 })) {
                    tooClose = true; break;
                }
            }
            if (tooClose) continue;

            currentHoverPads.push(pad);
            placed = true;
            break;
        }
        if (!placed) console.warn('Could not place hover pad', i);
    }
    console.log(`Generated ${currentHoverPads.length} hover pads`);
}

// Load a specific level
// Load a specific level
function loadLevel(index, resetStats = true) {
    if (index === 'depot') {
        isArea2 = true;
        currentLevelIndex = 'depot';
    } else {
        isArea2 = false;
        const levelsSet = getCurrentLevels();
        if (index >= levelsSet.length) {
            alert("🎉 INCREDIBLE! YOU BEAT ALL THE LEVELS! YOU ARE A MASTER DRIVER! 🎉");
            currentLevelIndex = 0; // Restart
        } else {
            currentLevelIndex = index;
        }
    }

    // Toggle HUD boxes based on Area 2 mode
    if (isArea2) {
        document.getElementById('wallet-box').style.display = 'flex';
        document.getElementById('cargo-box').style.display = 'flex';
        document.getElementById('level-box').style.display = 'none';
        document.getElementById('cargo-display').innerText = activePayload.toUpperCase();
        updateWalletUI();
    } else {
        document.getElementById('wallet-box').style.display = 'none';
        document.getElementById('cargo-box').style.display = 'none';
        document.getElementById('level-box').style.display = 'flex';
    }

    const level = (index === 'depot') ? cargoDepotLevel :
                  (currentLevelIndex === -1) ? getCurrentPracticeLevel() : 
                  (currentLevelIndex === -2) ? tutorialLevel : getCurrentLevels()[currentLevelIndex];

    document.getElementById('level-number').innerText = level.name;
    
    // Reset tutorial state if starting tutorial
    if (currentLevelIndex === -2) {
        tutorialState = { step: 0, moved: false, steered: false, shifted: false, reversed: false };
        updateTutorialUI();
    } else {
        const overlay = document.getElementById('tutorial-overlay');
        if (overlay) overlay.remove();
    }

    if (currentLevelIndex === 0 && vehicleMode === 'truck') {
        level1State = { step: 0 };
        updateLevel1TutorialUI();
    } else {
        const overlay = document.getElementById('level1-tutorial-overlay');
        if (overlay) overlay.remove();
    }

    // Tuning for Car vs Truck mode
    if (vehicleMode === 'car') {
        truck.width = 38;  // Same as truck cab (requested by user)
        truck.height = 44; // Same as truck cab (requested by user)
        truck.turnSpeed = 0.08; // Reset to a more standard sensitive steering
        truck.hitchOffset = 0; // No trailer hitch needed
    } else {
        truck.width = 38;
        truck.height = 44;
        truck.turnSpeed = 0.06;
        truck.hitchOffset = 20;
    }

    // Reset truck physics
    truck.x = level.start.x;
    truck.y = level.start.y;
    truck.vx = 0;
    truck.vy = 0;
    truck.angle = level.start.angle;
    truck.steeringAngle = 0;
    truck.speed = 0;
    truck.gear = 1;
    document.getElementById('gear-display').innerText = truck.gear;

    // Reset camera focus
    camera.x = truck.x;
    camera.y = truck.y;
    camera.zoom = 1.0;
    camera.targetZoom = 1.0;
    camera.shake = 0;

    // Reset crash animation states
    crashAnim.active = false;
    crashAnim.windshieldCracked = false;
    crashAnim.particles = [];

    // Reset indicators
    indicators.left = false;
    indicators.right = false;
    indicators.timer = 0;
    indicators.state = false;

    // Reset trailer physics behind truck
    trailer.angle = truck.angle;
    const hitchX = truck.x - Math.sin(truck.angle) * truck.hitchOffset;
    const hitchY = truck.y + Math.cos(truck.angle) * truck.hitchOffset;
    trailer.x = hitchX - Math.sin(trailer.angle) * trailer.followDistance;
    trailer.y = hitchY + Math.cos(trailer.angle) * trailer.followDistance;

    // Clear keyboard input so they don't immediately drive
    for (let k in keys) keys[k] = false;

    // Reset Stats
    if (resetStats) {
        gameState.startTime = Date.now();
        gameState.crashes = 0;
        gameState.currentTime = 0;
        document.getElementById('timer-display').innerText = "0.0";
        document.getElementById('crash-display').innerText = "0";
    }

    // Hide overlays
    document.getElementById('level-complete-overlay').style.display = 'none';
    document.getElementById('depot-overlay').style.display = 'none';
    document.getElementById('cashout-overlay').style.display = 'none';

    particles = []; // Clear smoke from previous level
    tireCtx.clearRect(0, 0, tireCanvas.width, tireCanvas.height); // Clear tire tracks

    gameState.state = 'playing';
    gameState.isHovering = false;
    gameState.hoverTimeRemaining = 0;

    // Generate random hover pads for this level
    generateHoverPads(level);
}

// Stats Helpers
function calculateScore(timeInSeconds, crashes) {
    const baseScore = 10000;
    const timePenalty = timeInSeconds * 100; // Lose 100 points per second
    const crashPenalty = crashes * 500;      // Lose 500 points per crash

    let score = Math.floor(baseScore - timePenalty - crashPenalty);
    return Math.max(0, score); // lowest score is 0
}

function saveHighScore(levelIndex, score) {
    const key = `truck-sim-highscore-${vehicleMode}-${levelIndex}`;
    const saved = localStorage.getItem(key);
    if (!saved || score > parseInt(saved)) {
        localStorage.setItem(key, score);
        return true; // Is a new high score!
    }
    return false;
}

function updateWalletUI() {
    document.getElementById('wallet-display').innerText = `$${walletMoney}`;
    localStorage.setItem('truckSimWallet', walletMoney.toString());
}

function playCashOutSound() {
    if (!audioCtx) return;
    try {
        const osc1 = audioCtx.createOscillator();
        const osc2 = audioCtx.createOscillator();
        const gain = audioCtx.createGain();
        
        osc1.type = 'sine';
        osc1.frequency.setValueAtTime(587.33, audioCtx.currentTime); // D5
        osc1.frequency.setValueAtTime(880, audioCtx.currentTime + 0.1); // A5
        
        osc2.type = 'triangle';
        osc2.frequency.setValueAtTime(1174.66, audioCtx.currentTime); // D6
        osc2.frequency.setValueAtTime(1760, audioCtx.currentTime + 0.1); // A6
        
        gain.gain.setValueAtTime(0.15 * settings.volume, audioCtx.currentTime);
        gain.gain.exponentialRampToValueAtTime(0.01, audioCtx.currentTime + 0.5);
        
        osc1.connect(gain);
        osc2.connect(gain);
        gain.connect(audioCtx.destination);
        
        osc1.start();
        osc2.start();
        osc1.stop(audioCtx.currentTime + 0.5);
        osc2.stop(audioCtx.currentTime + 0.5);
    } catch (e) {
        console.error(e);
    }
}

function triggerCashOut() {
    let basePayout = 0;
    if (activePayload === 'coal') basePayout = 150;
    else if (activePayload === 'iron') basePayout = 450;
    else if (activePayload === 'diamonds') basePayout = 1500;

    let crashPenalty = gameState.crashes * 15;
    let netProfit = Math.max(0, basePayout - crashPenalty);
    
    walletMoney += netProfit;
    updateWalletUI();
    playCashOutSound();

    document.getElementById('cashout-cargo-name').innerText = activePayload.toUpperCase();
    document.getElementById('cashout-payout').innerText = `+$${basePayout}`;
    document.getElementById('cashout-penalty').innerText = `-$${crashPenalty}`;
    document.getElementById('cashout-profit').innerText = `$${netProfit}`;
    document.getElementById('cashout-wallet').innerText = `$${walletMoney}`;

    document.getElementById('cashout-overlay').style.display = 'flex';
}

// Initial load
loadAchievements();
// Deferred logic moved to the bottom for DOM read// Collision Helper Functions
function getCorners(obj) {
    const w2 = obj.width / 2;
    const h2 = obj.height / 2;
    const sinA = Math.sin(obj.angle);
    const cosA = Math.cos(obj.angle);

    // Counter-clockwise or clockwise order to prevent self-crossing edges
    const offsets = [
        { x: -w2, y: -h2 }, // Top Left
        { x: w2, y: -h2 },  // Top Right
        { x: w2, y: h2 },   // Bottom Right
        { x: -w2, y: h2 }   // Bottom Left
    ];

    return offsets.map(off => {
        return {
            x: obj.x + (off.x * cosA - off.y * sinA),
            y: obj.y + (off.x * sinA + off.y * cosA)
        };
    });
}

function polygonsIntersect(polyA, polyB) {
    const polygons = [polyA, polyB];
    for (let i = 0; i < polygons.length; i++) {
        const polygon = polygons[i];
        for (let j = 0; j < polygon.length; j++) {
            // Get edge
            const p1 = polygon[j];
            const p2 = polygon[(j + 1) % polygon.length];
            // Get perpendicular axis (normal)
            const axis = { x: -(p2.y - p1.y), y: p2.x - p1.x };
            // Normalize axis
            const len = Math.hypot(axis.x, axis.y);
            if (len === 0) continue;
            axis.x /= len;
            axis.y /= len;
            
            // Project polyA onto axis
            let minA = Infinity, maxA = -Infinity;
            for (let k = 0; k < polyA.length; k++) {
                const proj = polyA[k].x * axis.x + polyA[k].y * axis.y;
                if (proj < minA) minA = proj;
                if (proj > maxA) maxA = proj;
            }
            
            // Project polyB onto axis
            let minB = Infinity, maxB = -Infinity;
            for (let k = 0; k < polyB.length; k++) {
                const proj = polyB[k].x * axis.x + polyB[k].y * axis.y;
                if (proj < minB) minB = proj;
                if (proj > maxB) maxB = proj;
            }
            
            // Check overlap
            if (maxA < minB || maxB < minA) {
                return false; // Separating axis found!
            }
        }
    }
    return true; // Intersection on all axes
}

function pointInRect(p, rect) {
    return p.x >= rect.x && p.x <= rect.x + rect.w &&
        p.y >= rect.y && p.y <= rect.y + rect.h;
}

function checkCollisions() {
    const levelsSet = getCurrentLevels();
    const level = (currentLevelIndex === 'depot') ? cargoDepotLevel :
                  (currentLevelIndex === -1) ? getCurrentPracticeLevel() : 
                  (currentLevelIndex === -2) ? tutorialLevel : levelsSet[currentLevelIndex];

    // Scale goal box for car mode (harder!)
    let effectiveGoal = { ...level.goalBox };
    if (vehicleMode === 'car') {
        effectiveGoal.w *= 0.8;
        effectiveGoal.h *= 0.8;
        effectiveGoal.x += (level.goalBox.w - effectiveGoal.w) / 2;
        effectiveGoal.y += (level.goalBox.h - effectiveGoal.h) / 2;
    }

    const cabCorners = getCorners(truck);
    const trailerCorners = (vehicleMode === 'truck') ? getCorners(trailer) : null;

    // Toggle Hover if hitting a pad
    if (currentHoverPads.length > 0) {
        for (let pad of currentHoverPads) {
            const padPoly = [
                { x: pad.x, y: pad.y },
                { x: pad.x + pad.w, y: pad.y },
                { x: pad.x + pad.w, y: pad.y + pad.h },
                { x: pad.x, y: pad.y + pad.h }
            ];
            const cabHits = polygonsIntersect(cabCorners, padPoly);
            const trailerHits = (vehicleMode === 'truck') ? polygonsIntersect(trailerCorners, padPoly) : false;

            if (cabHits || trailerHits) {
                if (!gameState.isHovering) {
                    gameState.isHovering = true;
                    gameState.hoverTimeRemaining = 2.0; // 2 seconds
                    console.log("Hovering activated!");
                }
            }
        }
    }

    if (!gameState.isHovering) {
        for (let wall of level.walls) {
            const wallPoly = [
                { x: wall.x, y: wall.y },
                { x: wall.x + wall.w, y: wall.y },
                { x: wall.x + wall.w, y: wall.y + wall.h },
                { x: wall.x, y: wall.y + wall.h }
            ];

            if (polygonsIntersect(cabCorners, wallPoly)) return 'crash';
            if (vehicleMode === 'truck' && polygonsIntersect(trailerCorners, wallPoly)) return 'crash';
        }

        // Screen boundary checking
        const boundaryMargin = 10;
        if (truck.x < boundaryMargin || truck.x > canvas.width - boundaryMargin || truck.y < boundaryMargin || truck.y > canvas.height - boundaryMargin) return 'crash';
        if (vehicleMode === 'truck') {
            if (trailer.x < boundaryMargin || trailer.x > canvas.width - boundaryMargin || trailer.y < boundaryMargin || trailer.y > canvas.height - boundaryMargin) return 'crash';
        }
    }

    // Win condition: Parked (moving very slowly) and the right vehicle part is in the target area
    if (Math.abs(truck.speed) < 0.1) {
        if (vehicleMode === 'truck') {
            if (pointInRect({ x: trailer.x, y: trailer.y }, effectiveGoal)) return 'win';
        } else {
            if (pointInRect({ x: truck.x, y: truck.y }, effectiveGoal)) return 'win';
        }
    }
    return 'playing';
}

function update() {
    let collisionResult = 'playing';

    if (gameState.state === 'playing') {
        gameState.currentTime = (Date.now() - gameState.startTime) / 1000;
        document.getElementById('timer-display').innerText = gameState.currentTime.toFixed(1);
        document.getElementById('crash-display').innerText = gameState.crashes;

        // Dynamic Engine & Turbo Audio Synthesizer modulation
        if (audioCtx && engineOsc && engineOsc2 && engineGain) {
            let rpmRatio = Math.abs(truck.speed) / gears[truck.gear].speed;
            if (truck.speed < 0) rpmRatio = Math.abs(truck.speed) / gears[1].speed;
            if (isNaN(rpmRatio)) rpmRatio = 0;
            rpmRatio = Math.max(0, Math.min(1.2, rpmRatio));

            let targetGain = (settings.muted) ? 0 : (vehicleMode === 'truck' ? 0.45 : 0.35) * settings.volume;
            let baseFreq = vehicleMode === 'truck' ? 22 : 32; // Truck engine is deep, car is higher pitched
            let targetFreq1 = baseFreq + (rpmRatio * 28);
            let targetFreq2 = (baseFreq / 2) + (rpmRatio * 14);

            engineGain.gain.setTargetAtTime(targetGain, audioCtx.currentTime, 0.15);
            engineOsc.frequency.setTargetAtTime(targetFreq1, audioCtx.currentTime, 0.1);
            engineOsc2.frequency.setTargetAtTime(targetFreq2, audioCtx.currentTime, 0.1);
            
            // Lowpass engine filter matches RPM
            engineFilter.frequency.setTargetAtTime(baseFreq * 3 + (rpmRatio * 120), audioCtx.currentTime, 0.1);

            // Turbocharger whistle volume and pitch
            if (window.turboGainNode && window.turboOscNode) {
                let throttle = (keys.ArrowUp || keys.w) ? 1.0 : 0.1;
                let turboVolume = (settings.muted || vehicleMode !== 'truck') ? 0 : (0.015 + throttle * 0.04 * rpmRatio) * settings.volume;
                let turboFreq = 1200 + (rpmRatio * 800) + (throttle * 200);
                window.turboGainNode.gain.setTargetAtTime(turboVolume, audioCtx.currentTime, 0.15);
                window.turboOscNode.frequency.setTargetAtTime(turboFreq, audioCtx.currentTime, 0.1);
            }
        }

        // Indicator blinking system
        if (keys.ArrowLeft || keys.a) {
            indicators.left = true;
            indicators.right = false;
        } else if (keys.ArrowRight || keys.d) {
            indicators.right = true;
            indicators.left = false;
        } else if (Math.abs(truck.steeringAngle) < 0.05) {
            indicators.left = false;
            indicators.right = false;
        }

        if (indicators.left || indicators.right) {
            indicators.timer += 0.016;
            if (indicators.timer > 0.35) { // Blink every 350ms
                indicators.timer = 0;
                indicators.state = !indicators.state;
                playIndicatorSound(indicators.state);
            }
        } else {
            indicators.state = false;
            indicators.timer = 0;
        }

        // Backup beeper alarm triggers when backing up
        if (vehicleMode === 'truck' && truck.gear === 1 && truck.speed < -0.1) {
            if (!window.lastBackupBeepTime || Date.now() - window.lastBackupBeepTime > 600) {
                window.lastBackupBeepTime = Date.now();
                playBackupBeep();
            }
        }
        
        // --- Tutorial Logic ---
        if (currentLevelIndex === -2) {
            if (tutorialState.step === 0 && Math.abs(truck.speed) > 0.5) {
                tutorialState.moved = true;
                tutorialState.step = 1;
                updateTutorialUI();
            } else if (tutorialState.step === 1 && Math.abs(truck.steeringAngle) > 0.2) {
                tutorialState.steered = true;
                tutorialState.step = 2;
                updateTutorialUI();
            } else if (tutorialState.step === 2 && truck.gear >= 2) {
                tutorialState.shifted = true;
                tutorialState.step = 3;
                updateTutorialUI();
            } else if (tutorialState.step === 3 && truck.speed < -0.5) {
                tutorialState.reversed = true;
                tutorialState.step = 4;
                updateTutorialUI();
            }
        } else if (currentLevelIndex === 0 && vehicleMode === 'truck') {
            if (level1State.step === 0 && truck.x < 450) {
                level1State.step = 1;
                updateLevel1TutorialUI();
            } else if (level1State.step === 1 && truck.y < 165) {
                level1State.step = 2;
                updateLevel1TutorialUI();
            }
        }

    } else {
        // Stop engine gain if not playing
        if (audioCtx && engineOsc && engineOsc2 && engineGain) {
            engineGain.gain.setTargetAtTime(0, audioCtx.currentTime, 0.3);
            engineOsc.frequency.setTargetAtTime(30, audioCtx.currentTime, 0.1);
            engineOsc2.frequency.setTargetAtTime(15, audioCtx.currentTime, 0.1);
            engineFilter.frequency.setTargetAtTime(85, audioCtx.currentTime, 0.1);
            if (window.turboGainNode) window.turboGainNode.gain.setTargetAtTime(0, audioCtx.currentTime, 0.3);
        }
        updateScreech(0);

        // Update crash particles during loading screen
        if (crashAnim.active) {
            crashAnim.particles.forEach(p => {
                p.x += p.vx;
                p.y += p.vy;
                p.vy += 0.22; // gravity effect
                p.life -= p.decay;
                p.rotation += p.rotSpeed;
            });
            crashAnim.particles = crashAnim.particles.filter(p => p.life > 0);
            if (crashAnim.particles.length === 0) {
                crashAnim.active = false;
            }
        }

        return; // Pause ALL physics and logic if not playing
    }

    // Determine gear physics
    const currentGearObj = gears[truck.gear];
    let maxFwdSpeed = currentGearObj.speed;
    let accel = currentGearObj.accel;

    // Apply cargo weight speed limiters in Area 2
    let speedMult = 1.0;
    let accelMult = 1.0;
    if (isArea2) {
        if (activePayload === 'iron') {
            speedMult = 0.75;
            accelMult = 0.7;
        } else if (activePayload === 'diamonds') {
            speedMult = 0.50;
            accelMult = 0.45;
        }
    }
    maxFwdSpeed *= speedMult;
    accel *= accelMult;

    // 1. Heavy momentum / gas / brake logic
    let prevSpeed = truck.speed;
    if (keys.ArrowUp || keys.w) {
        // Truck starts accelerating slowly (heavy mass simulation)
        truck.speed += accel * (vehicleMode === 'truck' ? 0.35 : 0.9);
    } else if (keys.ArrowDown || keys.s) {
        // Brake force is stronger than accel but still simulated
        truck.speed -= accel * (vehicleMode === 'truck' ? 0.65 : 1.3);
    } else {
        // Heavy vehicle rolling drag / engine braking
        if (truck.speed > 0) truck.speed -= truck.friction * (vehicleMode === 'truck' ? 0.45 : 0.8);
        if (truck.speed < 0) truck.speed += truck.friction * (vehicleMode === 'truck' ? 0.45 : 0.8);
        if (Math.abs(truck.speed) < truck.friction) truck.speed = 0;
    }

    if (truck.speed > maxFwdSpeed) {
        truck.speed -= truck.friction; 
        if (truck.speed < maxFwdSpeed) truck.speed = maxFwdSpeed;
    }

    const reverseMaxSpeed = -gears[1].speed * speedMult;
    if (truck.speed < reverseMaxSpeed) truck.speed = reverseMaxSpeed;

    // Play air brake pneumatic release when coming to a halt
    if (prevSpeed !== 0 && truck.speed === 0 && vehicleMode === 'truck') {
        playAirBrakeSound();
    }

    // 2. Steering (Turning the wheels) independently of body rotation
    const effectiveTurnSpeed = truck.turnSpeed * settings.sensitivity;

    if (keys.ArrowLeft || keys.a) {
        truck.steeringAngle -= effectiveTurnSpeed;
    } else if (keys.ArrowRight || keys.d) {
        truck.steeringAngle += effectiveTurnSpeed;
    } else {
        // Auto center steering wheel smoothly
        if (truck.steeringAngle > 0) truck.steeringAngle -= effectiveTurnSpeed / 2;
        if (truck.steeringAngle < 0) truck.steeringAngle += effectiveTurnSpeed / 2;
        if (Math.abs(truck.steeringAngle) < effectiveTurnSpeed / 2) truck.steeringAngle = 0;
    }

    // Clamp max steering angle
    if (truck.steeringAngle > truck.maxSteering) truck.steeringAngle = truck.maxSteering;
    if (truck.steeringAngle < -truck.maxSteering) truck.steeringAngle = -truck.maxSteering;

    // 3. Ackermann Kinematic Steering (Rotates based on speed and wheel angle)
    if (truck.speed !== 0) {
        if (Math.abs(truck.steeringAngle) > 0.01) {
            let turnRadius = truck.height / Math.tan(truck.steeringAngle);
            let angularVelocity = truck.speed / turnRadius;
            truck.angle += angularVelocity;
        }
    }

    // 3.5 Sports Car Lateral Side-Slip (Drifting) & Truck Slides
    let targetVx = Math.sin(truck.angle) * truck.speed;
    let targetVy = -Math.cos(truck.angle) * truck.speed;

    // Mass alignment factor (lower = slips more)
    let driftFactor = (vehicleMode === 'car') ? 0.88 : 0.97;
    
    // Handbrake slip when braking at speed
    if (vehicleMode === 'car' && (keys.ArrowDown || keys.s) && Math.abs(truck.speed) > 2) {
        driftFactor = 0.74; // Lock rear wheels, drift!
    }

    truck.vx = truck.vx * driftFactor + targetVx * (1 - driftFactor);
    truck.vy = truck.vy * driftFactor + targetVy * (1 - driftFactor);

    truck.x += truck.vx;
    truck.y += truck.vy;

    // Calculate slip angle for screeches and tire particles
    let slip = 0;
    let velSize = Math.hypot(truck.vx, truck.vy);
    if (velSize > 1) {
        let headingX = Math.sin(truck.angle);
        let headingY = -Math.cos(truck.angle);
        let dot = (truck.vx * headingX + truck.vy * headingY) / velSize;
        slip = 1.0 - Math.abs(dot);
    }

    // Trigger skid sound / tire particles
    if (slip > 0.18 && velSize > 1.8) {
        updateScreech(slip * (velSize / 5.0));
        triggerTireSmokeParticles();
    } else {
        updateScreech(0);
    }

    // 4. Towing Trailer Physics (only in truck mode)
    if (vehicleMode === 'truck') {
        const hitchX = truck.x - Math.sin(truck.angle) * truck.hitchOffset;
        const hitchY = truck.y + Math.cos(truck.angle) * truck.hitchOffset;

        const dx = hitchX - trailer.x;
        const dy = hitchY - trailer.y;
        let targetTrailerAngle = Math.atan2(dx, -dy);

        // Prevent Jackknifing (overlapping when going in reverse)
        let angleDiff = targetTrailerAngle - truck.angle;
        while (angleDiff > Math.PI) angleDiff -= Math.PI * 2;
        while (angleDiff < -Math.PI) angleDiff += Math.PI * 2;

        const maxJackknife = Math.PI * 0.65; // wider limit
        if (angleDiff > maxJackknife) {
            targetTrailerAngle = truck.angle + maxJackknife;
        } else if (angleDiff < -maxJackknife) {
            targetTrailerAngle = truck.angle - maxJackknife;
        }

        trailer.angle = targetTrailerAngle;
        trailer.x = hitchX - Math.sin(trailer.angle) * trailer.followDistance;
        trailer.y = hitchY + Math.cos(trailer.angle) * trailer.followDistance;
    }

    // 5. Exhaust Smoke Animation Logic
    if (gameState.state === 'playing') {
        let spawnChance = 0.15;
        if (Math.abs(truck.speed) < 0.1) spawnChance = 0.55; // More visible at idle
        
        let smokeColor = 'rgba(100, 100, 100, ';
        let sizeMult = 1.0;
        
        if (isArea2) {
            if (activePayload === 'iron') {
                spawnChance += 0.2;
                smokeColor = 'rgba(60, 60, 60, ';
                sizeMult = 1.4;
            } else if (activePayload === 'diamonds') {
                spawnChance += 0.4;
                smokeColor = 'rgba(30, 30, 30, ';
                sizeMult = 1.8;
            }
        }

        if (Math.random() < spawnChance) {
            let exXR = truck.x + Math.cos(truck.angle) * 16 - Math.sin(truck.angle) * 15;
            let exYR = truck.y + Math.sin(truck.angle) * 16 + Math.cos(truck.angle) * 15;
            let exXL = truck.x - Math.cos(truck.angle) * 16 - Math.sin(truck.angle) * 15;
            let exYL = truck.y - Math.sin(truck.angle) * 16 + Math.cos(truck.angle) * 15;

            let spawnX = (Math.random() < 0.5) ? exXR : exXL;
            let spawnY = (Math.random() < 0.5) ? exYR : exYL;

            particles.push({ 
                x: spawnX, 
                y: spawnY, 
                vx: (Math.random() - 0.5) * 1.5, 
                vy: -0.5 - Math.random() * 1.5, 
                life: 1.0, 
                size: (5 + Math.random() * 5) * sizeMult,
                colorTemplate: smokeColor
            });
        }
    }

    // Update existing smoke particles
    for (let i = particles.length - 1; i >= 0; i--) {
        let p = particles[i];
        p.x += p.vx;
        p.y += p.vy;
        p.size += 0.2; // Smoke expands much faster
        p.life -= 0.015; // Smoke fades
        if (p.life <= 0) particles.splice(i, 1);
    }

    // --- Tire Tracks Logic ---
    if (Math.abs(truck.speed) > 0.2 && gameState.state === 'playing') {
        const drawMark = (obj, x, y, angle, w, h) => {
            tireCtx.save();
            tireCtx.translate(obj.x, obj.y);
            tireCtx.rotate(obj.angle);
            if (angle) {
                tireCtx.translate(x, y);
                tireCtx.rotate(angle);
                tireCtx.fillStyle = 'rgba(30, 30, 30, 0.04)';
                tireCtx.fillRect(-w / 2, -h / 2, w, h);
            } else {
                tireCtx.fillStyle = 'rgba(30, 30, 30, 0.04)';
                tireCtx.fillRect(x - w / 2, y - h / 2, w, h);
            }
            tireCtx.restore();
        };

        // Cab Back Wheels
        drawMark(truck, -20, 13, 0, 6, 12);
        drawMark(truck, 20, 13, 0, 6, 12);
        // Cab Front Wheels (Turning)
        drawMark(truck, -20, -12, truck.steeringAngle, 6, 12);
        drawMark(truck, 20, -12, truck.steeringAngle, 6, 12);

        // Trailer Wheels (only in truck mode)
        if (vehicleMode === 'truck') {
            drawMark(trailer, -24, 34, 0, 4, 18);
            drawMark(trailer, 24, 34, 0, 4, 18);
            drawMark(trailer, -24, 14, 0, 4, 18);
            drawMark(trailer, 24, 14, 0, 4, 18);
        }
    }

    // 6. Check for Collisions
    let collision = checkCollisions();
    if (collision === 'playing' && collisionResult === 'jackknife_crash') {
        collision = 'crash';
    }

    // Hover Timer
    if (gameState.isHovering) {
        gameState.hoverTimeRemaining -= 0.016; 
        if (gameState.hoverTimeRemaining <= 0) {
            gameState.isHovering = false;
            gameState.hoverTimeRemaining = 0;
        }
    }

    // Apply collision result to game state
    gameState.state = collision;
    if (collision === 'crash') {
        gameState.isHovering = false;
        gameState.hoverTimeRemaining = 0;
    }

    // Camera follow lerp coordinates
    if (gameState.state === 'playing') {
        camera.x += (truck.x - camera.x) * 0.08;
        camera.y += (truck.y - camera.y) * 0.08;
        
        let speedRatio = Math.abs(truck.speed) / gears[4].speed;
        camera.targetZoom = 1.35 - (speedRatio * 0.45); // zoom out at speed
        camera.zoom += (camera.targetZoom - camera.zoom) * 0.05;
        
        // Map viewport clamps to map boundary (800x600)
        if (camera.zoom > 1.0) {
            let halfW = (canvas.width / camera.zoom) / 2;
            let halfH = (canvas.height / camera.zoom) / 2;
            camera.x = Math.max(halfW, Math.min(canvas.width - halfW, camera.x));
            camera.y = Math.max(halfH, Math.min(canvas.height - halfH, camera.y));
        } else {
            camera.x = canvas.width / 2;
            camera.y = canvas.height / 2;
        }
    }

    if (gameState.state === 'crash') {
        playCrashSound();
        camera.shake = 22; // Stronger screen shake
        gameState.crashes += 1;
        document.getElementById('crash-display').innerText = gameState.crashes;

        // Activate crash animation states
        crashAnim.active = true;
        crashAnim.windshieldCracked = true;
        crashAnim.particles = [];

        // Spawn visual metal fragments, sparks, and glass shards
        for (let i = 0; i < 30; i++) {
            let isSpark = Math.random() < 0.4;
            crashAnim.particles.push({
                x: truck.x + Math.sin(truck.angle) * (vehicleMode === 'car' ? 0 : 20) + (Math.random() - 0.5) * 15,
                y: truck.y - Math.cos(truck.angle) * (vehicleMode === 'car' ? 0 : 20) + (Math.random() - 0.5) * 15,
                vx: (Math.random() - 0.5) * 6 - Math.sin(truck.angle) * truck.speed * 0.4,
                vy: (Math.random() - 0.5) * 6 + Math.cos(truck.angle) * truck.speed * 0.4 - 2,
                size: 2 + Math.random() * 3.5,
                color: isSpark ? '#ffcc00' : (Math.random() < 0.5 ? '#e0ffff' : customCabColor),
                life: 1.0,
                decay: 0.012 + Math.random() * 0.015,
                rotation: Math.random() * Math.PI,
                rotSpeed: (Math.random() - 0.5) * 0.3,
                isSpark: isSpark
            });
        }

        gameState.state = 'loading'; // Pause updates temporarily
        setTimeout(() => loadLevel(currentLevelIndex, false), 1200); // 1.2s delay to show animations

    } else if (gameState.state === 'win') {
        gameState.state = 'overlay'; // Pause updates and show overlay
        if (isArea2) {
            triggerCashOut();
            return;
        }

        let finalTime = gameState.currentTime;
        let finalScore = calculateScore(finalTime, gameState.crashes);

        if (currentLevelIndex === -1) {
            document.getElementById('overlay-title').innerText = "PRACTICE COMPLETE!";
            document.getElementById('high-score-alert').style.display = 'none';
        } else if (currentLevelIndex === -2) {
            document.getElementById('overlay-title').innerText = "TUTORIAL COMPLETE!";
            document.getElementById('high-score-alert').style.display = 'none';
        } else {
            document.getElementById('overlay-title').innerText = "LEVEL COMPLETE!";
            let isHighScore = saveHighScore(currentLevelIndex, finalScore);
            document.getElementById('high-score-alert').style.display = isHighScore ? 'block' : 'none';
        }

        // Populate Overlay UI
        document.getElementById('overlay-time').innerText = finalTime.toFixed(1) + "s";
        document.getElementById('overlay-crashes').innerText = gameState.crashes;
        document.getElementById('overlay-score').innerText = finalScore;

        document.getElementById('level-complete-overlay').style.display = 'flex';

        // Update button text for tutorial
        const nextBtn = document.getElementById('next-level-btn');
        if (currentLevelIndex === -2) {
            nextBtn.innerText = "Back to Menu";
        } else {
            nextBtn.innerText = "Next Level";
        }
        // Check Level Complete Achievements
        unlockAchievement("first_park");
        if (gameState.crashes === 0) unlockAchievement("safe_driver");
        if (finalTime < 15) unlockAchievement("speed_demon");

        if (vehicleMode === 'truck' && currentLevelIndex === 4) {
            unlockAchievement("yard_master");
        }

        if (vehicleMode === 'car' && (currentLevelIndex + 1) === carLevels.length) {
            unlockAchievement("car_pro");
        }

        if (vehicleMode === 'truck' && (currentLevelIndex + 1) === truckLevels.length) {
            unlockAchievement("trucking_pro");
        }

        if (settings.sensitivity > 1.8) {
            unlockAchievement("drift_king");
        }

        if (gameState.crashes >= 10) {
            unlockAchievement("persistence");
        }
    }
}

// Helper to check if truck campaign is finished
// isTruckCampaignComplete already defined above near line 323

// Function to update vehicle selection UI state
function updateVehicleSelectUI() {
    const carBtn = document.getElementById('choose-car-btn');
    if (isTruckCampaignComplete()) {
        carBtn.classList.remove('locked');
        carBtn.innerHTML = '🚗 Car';
        carBtn.title = '';
    } else {
        carBtn.classList.add('locked');
        carBtn.innerHTML = '🚗 Car (Locked - Complete Truck levels 1-8)';
        carBtn.title = 'Complete all 8 Truck levels to unlock Car mode!';
    }
}

// Show vehicle selection
document.getElementById('play-campaign-btn').addEventListener('click', () => {
    initAudio();
    pendingMode = 'campaign';
    updateVehicleSelectUI();
    document.getElementById('start-screen-overlay').style.display = 'none';
    document.getElementById('vehicle-select-overlay').style.display = 'flex';
});

document.getElementById('practice-area-btn').addEventListener('click', () => {
    initAudio();
    pendingMode = 'practice';
    updateVehicleSelectUI();
    document.getElementById('start-screen-overlay').style.display = 'none';
    document.getElementById('vehicle-select-overlay').style.display = 'flex';
});

document.getElementById('level-select-btn').addEventListener('click', () => {
    updateLevelSelectUI();
    document.getElementById('start-screen-overlay').style.display = 'none';
    document.getElementById('level-select-overlay').style.display = 'flex';
});

document.getElementById('tutorial-btn').addEventListener('click', () => {
    initAudio();
    vehicleMode = 'truck'; // Tutorial is always truck first
    document.getElementById('start-screen-overlay').style.display = 'none';
    loadLevel(-2);
});

// Vehicle Selection Buttons
document.getElementById('choose-car-btn').addEventListener('click', () => {
    if (!isTruckCampaignComplete()) {
        alert("🔒 Complete all 8 Truck levels to unlock Car mode!");
        return;
    }
    vehicleMode = 'car';
    document.getElementById('vehicle-select-overlay').style.display = 'none';
    if (pendingMode === 'campaign') {
        loadLevel(0);
    } else {
        loadLevel(-1);
    }
});

document.getElementById('choose-truck-btn').addEventListener('click', () => {
    vehicleMode = 'truck';
    document.getElementById('vehicle-select-overlay').style.display = 'none';
    if (pendingMode === 'campaign') {
        loadLevel(0);
    } else {
        loadLevel(-1);
    }
});

// Event Listeners for Overlay Buttons
document.getElementById('next-level-btn').addEventListener('click', () => {
    if (currentLevelIndex === -2) {
        document.getElementById('level-complete-overlay').style.display = 'none';
        document.getElementById('start-screen-overlay').style.display = 'flex';
        gameState.state = 'startScreen';
    } else if (currentLevelIndex === -1) {
        loadLevel(0);
    } else {
        loadLevel(currentLevelIndex + 1);
    }
});

document.getElementById('retry-level-btn').addEventListener('click', () => {
    initAudio();
    loadLevel(currentLevelIndex);
});

// Main Menu Navigation
document.getElementById('main-menu-btn').addEventListener('click', () => {
    gameState.state = 'startScreen';
    isArea2 = false;
    document.getElementById('start-screen-overlay').style.display = 'flex';
    document.getElementById('level-complete-overlay').style.display = 'none';
    document.getElementById('vehicle-select-overlay').style.display = 'none';
    document.getElementById('settings-overlay').style.display = 'none';
    document.getElementById('achievements-overlay').style.display = 'none';
    document.getElementById('level-select-overlay').style.display = 'none';
    document.getElementById('depot-overlay').style.display = 'none';
    document.getElementById('cashout-overlay').style.display = 'none';
});

document.getElementById('overlay-menu-btn').addEventListener('click', () => {
    gameState.state = 'startScreen';
    document.getElementById('start-screen-overlay').style.display = 'flex';
    document.getElementById('level-complete-overlay').style.display = 'none';
});

document.getElementById('level-select-back-btn').addEventListener('click', () => {
    document.getElementById('level-select-overlay').style.display = 'none';
    document.getElementById('start-screen-overlay').style.display = 'flex';
});

// Settings Logic
document.getElementById('settings-btn').addEventListener('click', () => {
    document.getElementById('start-screen-overlay').style.display = 'none';
    document.getElementById('settings-overlay').style.display = 'flex';
});

// Achievements Button
document.getElementById('achievements-btn').addEventListener('click', () => {
    updateAchievementsUI();
    document.getElementById('start-screen-overlay').style.display = 'none';
    document.getElementById('achievements-overlay').style.display = 'flex';
});

document.getElementById('settings-back-btn').addEventListener('click', () => {
    document.getElementById('settings-overlay').style.display = 'none';
    document.getElementById('start-screen-overlay').style.display = 'flex';
});

document.getElementById('achievements-back-btn').addEventListener('click', () => {
    document.getElementById('achievements-overlay').style.display = 'none';
    document.getElementById('start-screen-overlay').style.display = 'flex';
});

document.getElementById('vehicle-select-back-btn').addEventListener('click', () => {
    document.getElementById('vehicle-select-overlay').style.display = 'none';
    document.getElementById('start-screen-overlay').style.display = 'flex';
});

// Cargo Depot (Area 2) Listeners
document.getElementById('cargo-depot-btn').addEventListener('click', () => {
    initAudio();
    
    // Check if campaign is completed
    const isTruckComplete = isTruckCampaignComplete();
    const isCarComplete = localStorage.getItem('truck-sim-highscore-car-7') !== null;
    
    if (!isTruckComplete && !isCarComplete) {
        const bypass = confirm("🔒 Cargo Depot (Area 2) is unlocked after completing all levels in the campaign.\n\nWould you like to bypass this lock for testing/previewing?");
        if (!bypass) return;
    }

    // Default vehicle Mode selection sync
    if (vehicleMode === 'car') {
        document.getElementById('depot-vehicle-car').classList.add('selected');
        document.getElementById('depot-vehicle-truck').classList.remove('selected');
    } else {
        document.getElementById('depot-vehicle-truck').classList.add('selected');
        document.getElementById('depot-vehicle-car').classList.remove('selected');
    }
    // Default payload selection sync
    activePayload = 'coal';
    document.querySelectorAll('.payload-card').forEach(c => {
        if (c.getAttribute('data-payload') === 'coal') c.classList.add('selected');
        else c.classList.remove('selected');
    });
    
    document.getElementById('start-screen-overlay').style.display = 'none';
    document.getElementById('depot-overlay').style.display = 'flex';
});

// Depot Paint Swatches Selection
const swatches = document.querySelectorAll('#color-picker-swatches .swatch');
swatches.forEach(swatch => {
    swatch.addEventListener('click', (e) => {
        swatches.forEach(s => s.classList.remove('selected'));
        e.target.classList.add('selected');
        customCabColor = e.target.getAttribute('data-color');
    });
});

// Depot Vehicle Toggle Buttons
const depotVehicleTruck = document.getElementById('depot-vehicle-truck');
const depotVehicleCar = document.getElementById('depot-vehicle-car');
depotVehicleTruck.addEventListener('click', () => {
    depotVehicleTruck.classList.add('selected');
    depotVehicleCar.classList.remove('selected');
    vehicleMode = 'truck';
});
depotVehicleCar.addEventListener('click', () => {
    depotVehicleCar.classList.add('selected');
    depotVehicleTruck.classList.remove('selected');
    vehicleMode = 'car';
});

// Depot Payload Selection Cards
const payloadCards = document.querySelectorAll('.payload-card');
payloadCards.forEach(card => {
    card.addEventListener('click', (e) => {
        const clickedCard = e.target.closest('.payload-card');
        if (!clickedCard) return;
        payloadCards.forEach(c => c.classList.remove('selected'));
        clickedCard.classList.add('selected');
        activePayload = clickedCard.getAttribute('data-payload');
    });
});

// Depot Start/Load Button
document.getElementById('depot-start-btn').addEventListener('click', () => {
    initAudio();
    loadLevel('depot');
});

// Depot Back Button
document.getElementById('depot-back-btn').addEventListener('click', () => {
    document.getElementById('depot-overlay').style.display = 'none';
    document.getElementById('start-screen-overlay').style.display = 'flex';
});

// Cash Out Buttons
document.getElementById('cashout-next-btn').addEventListener('click', () => {
    document.getElementById('cashout-overlay').style.display = 'none';
    document.getElementById('depot-overlay').style.display = 'flex';
});

document.getElementById('cashout-menu-btn').addEventListener('click', () => {
    document.getElementById('cashout-overlay').style.display = 'none';
    document.getElementById('start-screen-overlay').style.display = 'flex';
    gameState.state = 'startScreen';
    isArea2 = false;
});

// Custom Device Mode Dropdown Logic
const deviceSelectTrigger = document.getElementById('device-select-trigger');
const deviceOptions = document.getElementById('device-options');
const options = document.querySelectorAll('.custom-select .option');

if (deviceSelectTrigger) {
    deviceSelectTrigger.addEventListener('click', (e) => {
        e.stopPropagation();
        const isVisible = deviceOptions.style.display === 'flex';
        deviceOptions.style.display = isVisible ? 'none' : 'flex';
    });

    options.forEach(opt => {
        opt.addEventListener('click', (e) => {
            const val = opt.getAttribute('data-value');
            settings.deviceMode = val;
            
            // Update UI
            deviceSelectTrigger.innerText = opt.innerText;
            options.forEach(o => o.classList.remove('selected'));
            opt.classList.add('selected');
            
            deviceOptions.style.display = 'none';
            console.log(`Custom dropdown selection changed to: ${settings.deviceMode}`);
            updateDeviceUI();
            saveSettings();
        });
    });

    // Close when clicking outside
    document.addEventListener('click', () => {
        deviceOptions.style.display = 'none';
    });
}

function updateDeviceUI() {
    document.body.classList.remove('ui-mobile', 'ui-desktop');
    
    // Sync trigger text and selected class (if loading from settings)
    if (deviceSelectTrigger) {
        const currentOpt = Array.from(options).find(o => o.getAttribute('data-value') === settings.deviceMode);
        if (currentOpt) {
            deviceSelectTrigger.innerText = currentOpt.innerText;
            options.forEach(o => o.classList.remove('selected'));
            currentOpt.classList.add('selected');
        }
    }

    if (settings.deviceMode === 'mobile') {
        document.body.classList.add('ui-mobile');
        console.log("Device UI switched to: MOBILE");
    } else if (settings.deviceMode === 'desktop') {
        document.body.classList.add('ui-desktop');
        console.log("Device UI switched to: DESKTOP");
    } else {
        console.log("Device UI switched to: AUTO");
    }
}



function updateMuteUI() {
    const indicator = document.getElementById('mute-indicator');
    if (settings.muted) {
        indicator.style.display = 'flex';
    } else {
        indicator.style.display = 'none';
    }
    
    // If audio is active, sync gain immediately
    if (engineGain) {
        let targetGain = settings.muted ? 0 : settings.volume * 0.6;
        engineGain.gain.setTargetAtTime(targetGain, audioCtx.currentTime, 0.1);
    }
}

document.getElementById('mute-toggle').addEventListener('change', (e) => {
    settings.muted = e.target.checked;
    updateMuteUI();
    saveSettings();
});

document.getElementById('sensitivity-slider').addEventListener('input', (e) => {
    settings.sensitivity = parseFloat(e.target.value);
    document.getElementById('sensitivity-value').innerText = settings.sensitivity.toFixed(1);
    saveSettings();
});

document.getElementById('volume-slider').addEventListener('input', (e) => {
    settings.volume = parseFloat(e.target.value);
    document.getElementById('volume-value').innerText = Math.round(settings.volume * 100) + "%";

    // Update active engine gain if it exists
    if (engineGain) {
        let targetGain = settings.muted ? 0 : settings.volume * 0.6;
        engineGain.gain.setTargetAtTime(targetGain, audioCtx.currentTime, 0.1);
    }
    saveSettings();
});

function drawHeadlightCone(x, y) {
    ctx.save();
    ctx.translate(x, y);
    
    // Smooth white/yellow headlight beam gradient
    let grad = ctx.createLinearGradient(0, 0, 0, -200);
    grad.addColorStop(0, 'rgba(255, 255, 230, 0.45)');
    grad.addColorStop(0.3, 'rgba(255, 255, 230, 0.20)');
    grad.addColorStop(1, 'rgba(255, 255, 230, 0.0)');
    
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(-45, -200); // 30-degree spread at 200px length
    ctx.lineTo(45, -200);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
}

function draw() {
    const level = (currentLevelIndex === 'depot') ? cargoDepotLevel :
                  (currentLevelIndex === -1) ? getCurrentPracticeLevel() : 
                  (currentLevelIndex === -2) ? tutorialLevel : getCurrentLevels()[currentLevelIndex];

    const theme = getCurrentTheme();

    const isLevelActive = (gameState.state === 'playing' || gameState.state === 'crash' || gameState.state === 'loading' || gameState.state === 'overlay' || gameState.state === 'win');

    if (isLevelActive) {
        ctx.save();
        // Camera shake offset
        let shakeX = (Math.random() - 0.5) * camera.shake;
        let shakeY = (Math.random() - 0.5) * camera.shake;
        camera.shake *= 0.88;
        if (camera.shake < 0.1) camera.shake = 0;

        // Apply tracking camera transform
        ctx.translate(canvas.width / 2 + shakeX, canvas.height / 2 + shakeY);
        ctx.scale(camera.zoom, camera.zoom);
        ctx.translate(-camera.x, -camera.y);
    }

    // Solid background
    ctx.fillStyle = theme.bg;
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    // Draw grid to make it feel like a detailed parking lot
    ctx.strokeStyle = theme.laneColor;
    ctx.lineWidth = 1.5;
    for (let x = 40; x < canvas.width; x += 40) {
        ctx.beginPath();
        ctx.moveTo(x, 0);
        ctx.lineTo(x, canvas.height);
        ctx.stroke();
    }
    for (let y = 40; y < canvas.height; y += 40) {
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(canvas.width, y);
        ctx.stroke();
    }

    // Draw loading dock visual zone (Warehouse background tile on top left)
    if (isArea2) {
        ctx.fillStyle = 'rgba(255, 255, 255, 0.03)';
        ctx.fillRect(20, 20, 200, 240);
        ctx.strokeStyle = 'rgba(0, 242, 255, 0.2)';
        ctx.lineWidth = 3;
        ctx.strokeRect(20, 20, 200, 240);
        ctx.fillStyle = 'rgba(0, 242, 255, 0.15)';
        ctx.font = 'bold 12px Courier New';
        ctx.textAlign = 'center';
        ctx.fillText("LOADING BAY", 120, 40);
    }

    // Draw Tire Tracks
    ctx.drawImage(tireCanvas, 0, 0);

    // Ambient night darkness mask for dark levels
    const isDarkTheme = (theme === THEMES.cyberDepot || theme === THEMES.midnight || theme === THEMES.magma);
    if (isDarkTheme) {
        ctx.fillStyle = 'rgba(5, 8, 20, 0.52)'; // dark overlay
        ctx.fillRect(0, 0, canvas.width, canvas.height);
    }

    // Goal Box
    let effectiveGoal = { ...level.goalBox };
    if (vehicleMode === 'car') {
        effectiveGoal.w *= 0.8;
        effectiveGoal.h *= 0.8;
        effectiveGoal.x += (level.goalBox.w - effectiveGoal.w) / 2;
        effectiveGoal.y += (level.goalBox.h - effectiveGoal.h) / 2;

        // Draw outer indicator
        ctx.strokeStyle = 'rgba(164, 232, 164, 0.3)';
        ctx.lineWidth = 2;
        ctx.strokeRect(level.goalBox.x, level.goalBox.y, level.goalBox.w, level.goalBox.h);
    }

    // 1. Draw Target Area
    ctx.strokeStyle = '#ff8c1a';
    ctx.lineWidth = 3;
    ctx.setLineDash([10, 5]);
    ctx.strokeRect(level.goalBox.x, level.goalBox.y, level.goalBox.w, level.goalBox.h);
    ctx.setLineDash([]);

    // 1.5 Draw Hover Pads
    if (currentHoverPads.length > 0) {
        for (let pad of currentHoverPads) {
            ctx.save();
            ctx.shadowBlur = 15;
            ctx.shadowColor = '#00aaff';
            
            // Base pad (dark metallic)
            ctx.fillStyle = '#1a2a3a';
            ctx.beginPath();
            ctx.roundRect(pad.x, pad.y, pad.w, pad.h, 8);
            ctx.fill();
            
            // Inner glow panel
            ctx.fillStyle = 'rgba(0, 170, 255, 0.3)';
            ctx.beginPath();
            ctx.roundRect(pad.x + 5, pad.y + 5, pad.w - 10, pad.h - 10, 5);
            ctx.fill();
            
            // Pulsating core
            const pulse = 0.4 + Math.sin(Date.now() / 300) * 0.2;
            ctx.fillStyle = `rgba(0, 200, 255, ${pulse})`;
            ctx.beginPath();
            ctx.roundRect(pad.x + 12, pad.y + 12, pad.w - 24, pad.h - 24, 4);
            ctx.fill();
            
            // Border
            ctx.strokeStyle = '#00ddff';
            ctx.lineWidth = 2;
            ctx.beginPath();
            ctx.roundRect(pad.x, pad.y, pad.w, pad.h, 8);
            ctx.stroke();
            
            // "AG" label
            ctx.fillStyle = '#00eeff';
            ctx.font = 'bold 14px Courier New';
            ctx.textAlign = 'center';
            ctx.fillText('AG', pad.x + pad.w / 2, pad.y + pad.h / 2 + 5);
            
            ctx.restore();
        }
    }

    ctx.strokeStyle = theme.goalStroke || '#a4e8a4';
    ctx.lineWidth = 4;
    ctx.strokeRect(effectiveGoal.x, effectiveGoal.y, effectiveGoal.w, effectiveGoal.h);

    // Pulsating PARK text when idle
    const idlePulse = (Math.abs(truck.speed) < 0.1) ? Math.sin(Date.now() / 100) * 8 : 0;
    ctx.fillStyle = isArea2 ? '#ffd700' : '#90ee90';
    ctx.font = `bold ${24 + idlePulse}px Arial`;
    ctx.textAlign = 'center';
    ctx.fillText(isArea2 ? "CASH OUT" : "PARK", effectiveGoal.x + effectiveGoal.w / 2, effectiveGoal.y + effectiveGoal.h / 2 + 8);

    // Walls - Draw themed walls
    level.walls.forEach(wall => {
        if (theme.glow) {
            ctx.save();
            ctx.shadowBlur = 10;
            ctx.shadowColor = theme.glow;
        }
        ctx.fillStyle = theme.wallStroke || '#000000';
        ctx.fillRect(wall.x - 3, wall.y - 3, wall.w + 6, wall.h + 6);
        if (theme.glow) {
            ctx.restore();
        }
    });

    level.walls.forEach(wall => {
        ctx.fillStyle = theme.wall || '#800000';
        ctx.fillRect(wall.x, wall.y, wall.w, wall.h);

        // Decorate wall based on theme
        if (theme.isHazard) {
            ctx.save();
            ctx.strokeStyle = '#000000';
            ctx.lineWidth = 4;
            ctx.beginPath();
            ctx.rect(wall.x, wall.y, wall.w, wall.h);
            ctx.clip();
            for (let offset = -wall.h; offset < wall.w; offset += 15) {
                ctx.beginPath();
                ctx.moveTo(wall.x + offset, wall.y);
                ctx.lineTo(wall.x + offset + wall.h, wall.y + wall.h);
                ctx.stroke();
            }
            ctx.restore();
        } else {
            // Shipping Container Ridges
            ctx.strokeStyle = 'rgba(0,0,0,0.18)';
            ctx.lineWidth = 1.5;
            if (wall.w > wall.h) {
                for (let rx = wall.x + 8; rx < wall.x + wall.w; rx += 8) {
                    ctx.beginPath();
                    ctx.moveTo(rx, wall.y);
                    ctx.lineTo(rx, wall.y + wall.h);
                    ctx.stroke();
                }
            } else {
                for (let ry = wall.y + 8; ry < wall.y + wall.h; ry += 8) {
                    ctx.beginPath();
                    ctx.moveTo(wall.x, ry);
                    ctx.lineTo(wall.x + wall.w, ry);
                    ctx.stroke();
                }
            }
        }
    });

    // --- Draw Smoke Particles ---
    particles.forEach(p => {
        ctx.fillStyle = `${p.colorTemplate || 'rgba(100, 100, 100, '}${p.life * 0.6})`;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
        ctx.fill();
    });

    // --- Draw Crash Damage Particles ---
    if (crashAnim.active) {
        crashAnim.particles.forEach(p => {
            ctx.save();
            ctx.fillStyle = p.color;
            ctx.globalAlpha = p.life;
            if (p.isSpark) {
                ctx.shadowBlur = 8;
                ctx.shadowColor = '#ffcc00';
            }
            ctx.translate(p.x, p.y);
            ctx.rotate(p.rotation);
            ctx.fillRect(-p.size / 2, -p.size / 2, p.size, p.size);
            ctx.restore();
        });
    }

    // --- Draw Trailer (only in truck mode) ---
    if (vehicleMode === 'truck') {
        ctx.save();
        ctx.translate(trailer.x, trailer.y);
        ctx.rotate(trailer.angle);

        // Main Trailer Box (Shipping Container look)
        ctx.fillStyle = '#ff6600';
        ctx.fillRect(-trailer.width / 2, -trailer.height / 2, trailer.width, trailer.height);

        // Container side ribbing lines (gives it 3D depth)
        ctx.strokeStyle = '#d35400';
        ctx.lineWidth = 2;
        for (let ry = -trailer.height / 2 + 8; ry < trailer.height / 2 - 8; ry += 8) {
            ctx.beginPath();
            ctx.moveTo(-trailer.width / 2 + 2, ry);
            ctx.lineTo(trailer.width / 2 - 2, ry);
            ctx.stroke();
        }

        // Safety reflective striping along sides (Red & White dashes)
        ctx.save();
        ctx.lineWidth = 2;
        ctx.setLineDash([4, 4]);
        ctx.strokeStyle = '#ffffff';
        ctx.beginPath();
        ctx.moveTo(-trailer.width / 2 + 1, -trailer.height / 2 + 10);
        ctx.lineTo(-trailer.width / 2 + 1, trailer.height / 2 - 10);
        ctx.moveTo(trailer.width / 2 - 1, -trailer.height / 2 + 10);
        ctx.lineTo(trailer.width / 2 - 1, trailer.height / 2 - 10);
        ctx.stroke();
        
        ctx.strokeStyle = '#ff3333';
        ctx.beginPath();
        ctx.moveTo(-trailer.width / 2 + 1, -trailer.height / 2 + 12);
        ctx.lineTo(-trailer.width / 2 + 1, trailer.height / 2 - 8);
        ctx.moveTo(trailer.width / 2 - 1, -trailer.height / 2 + 12);
        ctx.lineTo(trailer.width / 2 - 1, trailer.height / 2 - 8);
        ctx.stroke();
        ctx.restore();

        // Back doors hinges/lock bars
        ctx.fillStyle = '#555';
        ctx.fillRect(-trailer.width / 2 + 6, trailer.height / 2 - 2, 4, 3);
        ctx.fillRect(trailer.width / 2 - 10, trailer.height / 2 - 2, 4, 3);
        ctx.fillStyle = '#dcdcdc'; // Lock bar rods
        ctx.fillRect(-4, trailer.height / 2 - 4, 2, 4);
        ctx.fillRect(2, trailer.height / 2 - 4, 2, 4);

        // Draw brake lights, reverse lights, and blinkers on trailer rear corners
        let isBraking = (keys.ArrowDown || keys.s);
        let isReversing = (truck.speed < -0.15);
        if (isBraking) {
            ctx.fillStyle = '#ff0000';
            ctx.shadowBlur = 8;
            ctx.shadowColor = '#ff0000';
            ctx.fillRect(-trailer.width/2 + 2, trailer.height/2 - 2, 6, 3);
            ctx.fillRect(trailer.width/2 - 8, trailer.height/2 - 2, 6, 3);
            ctx.shadowBlur = 0;
        } else if (isReversing) {
            ctx.fillStyle = '#ffffff';
            ctx.shadowBlur = 8;
            ctx.shadowColor = '#ffffff';
            ctx.fillRect(-trailer.width/2 + 2, trailer.height/2 - 2, 6, 3);
            ctx.fillRect(trailer.width/2 - 8, trailer.height/2 - 2, 6, 3);
            ctx.shadowBlur = 0;
        } else {
            ctx.fillStyle = '#b30000';
            ctx.fillRect(-trailer.width/2 + 2, trailer.height/2 - 2, 6, 3);
            ctx.fillRect(trailer.width/2 - 8, trailer.height/2 - 2, 6, 3);
        }

        // Blinker indicators on trailer rear corners
        if (indicators.left && indicators.state) {
            ctx.fillStyle = '#ff9900';
            ctx.shadowBlur = 10;
            ctx.shadowColor = '#ff9900';
            ctx.beginPath(); ctx.arc(-trailer.width/2 + 4, trailer.height/2 - 1, 4, 0, Math.PI*2); ctx.fill();
            ctx.shadowBlur = 0;
        }
        if (indicators.right && indicators.state) {
            ctx.fillStyle = '#ff9900';
            ctx.shadowBlur = 10;
            ctx.shadowColor = '#ff9900';
            ctx.beginPath(); ctx.arc(trailer.width/2 - 4, trailer.height/2 - 1, 4, 0, Math.PI*2); ctx.fill();
            ctx.shadowBlur = 0;
        }

        // DRAW CARGO LOADED ON TRAILER (if Area 2)
        if (isArea2 && activePayload !== 'none') {
            drawCargoOnVehicle(0, 0, trailer.width - 8, trailer.height - 30);
        }

        // Trailer Connector Joint (Hitch receiver reaching towards cab hitch point)
        const connLen = trailer.followDistance - trailer.height / 2; // Distance from front of trailer to hitch
        ctx.fillStyle = '#333';
        ctx.fillRect(-6, -trailer.height / 2 - connLen, 12, connLen);
        ctx.beginPath();
        ctx.arc(0, -trailer.height / 2 - connLen, 6, 0, Math.PI * 2);
        ctx.fill();

        // Trailer outline
        ctx.strokeStyle = '#000';
        ctx.lineWidth = 4;
        ctx.strokeRect(-trailer.width / 2, -trailer.height / 2, trailer.width, trailer.height);

        // Wheels for trailer
        ctx.fillStyle = '#111';
        ctx.fillRect(-trailer.width / 2 - 4, trailer.height / 2 - 25, 4, 18);
        ctx.fillRect(trailer.width / 2, trailer.height / 2 - 25, 4, 18);
        ctx.fillRect(-trailer.width / 2 - 4, trailer.height / 2 - 45, 4, 18);
        ctx.fillRect(trailer.width / 2, trailer.height / 2 - 45, 4, 18);

        ctx.restore();
    } // end truck mode trailer drawing


    // --- Draw Player Vehicle ---
    ctx.save();

    // Idle engine vibration
    let vibX = 0, vibY = 0;
    if (Math.abs(truck.speed) < 0.1) {
        vibX = (Math.random() - 0.5) * 1.5;
        vibY = (Math.random() - 0.5) * 1.5;
    }
    ctx.translate(truck.x + vibX, truck.y + vibY);
    // Draw rotated body
    ctx.rotate(truck.angle);

    // Directional Arrow (Tied to steering)
    ctx.save();

    // Bouncing arrow when idle
    let arrowBounce = 0;
    if (Math.abs(truck.speed) < 0.1) {
        arrowBounce = Math.sin(Date.now() / 100) * 8;
    }

    ctx.translate(0, -truck.height / 2 - 5 - arrowBounce); // Place it in front of the truck
    ctx.rotate(truck.steeringAngle); // Arrow shows steering direction
    ctx.strokeStyle = '#000000';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(0, -18);
    ctx.lineTo(0, 0);
    ctx.moveTo(0, -18);
    ctx.lineTo(-5, -11);
    ctx.moveTo(0, -18);
    ctx.lineTo(5, -11);
    ctx.stroke();
    ctx.restore();

    if (vehicleMode === 'car') {
        // Sleek Sports Car Vector Drawing
        ctx.fillStyle = customCabColor;
        ctx.beginPath();
        ctx.moveTo(-truck.width / 2 + 4, -truck.height / 2); // front-left
        ctx.lineTo(truck.width / 2 - 4, -truck.height / 2); // front-right
        ctx.lineTo(truck.width / 2, truck.height / 2 - 8); // rear-right
        ctx.lineTo(truck.width / 2 - 2, truck.height / 2); // spoiler outer right
        ctx.lineTo(-truck.width / 2 + 2, truck.height / 2); // spoiler outer left
        ctx.lineTo(-truck.width / 2, truck.height / 2 - 8); // rear-left
        ctx.closePath();
        ctx.fill();

        // Racing stripes!
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(-5, -truck.height / 2, 3, truck.height - 12);
        ctx.fillRect(2, -truck.height / 2, 3, truck.height - 12);

        // Sleek windshield (curved front)
        ctx.fillStyle = '#b4ffff';
        ctx.beginPath();
        ctx.moveTo(-truck.width / 2 + 6, -truck.height / 2 + 10);
        ctx.lineTo(truck.width / 2 - 6, -truck.height / 2 + 10);
        ctx.lineTo(truck.width / 2 - 4, -truck.height / 2 + 20);
        ctx.lineTo(-truck.width / 2 + 4, -truck.height / 2 + 20);
        ctx.closePath();
        ctx.fill();

        // Windshield white reflection lines
        ctx.strokeStyle = '#fff';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(-truck.width / 2 + 8, -truck.height / 2 + 12);
        ctx.lineTo(-truck.width / 2 + 12, -truck.height / 2 + 18);
        ctx.stroke();

        // Cracked glass effect
        if (crashAnim.windshieldCracked) {
            ctx.strokeStyle = 'rgba(255, 255, 255, 0.9)';
            ctx.lineWidth = 1.5;
            ctx.beginPath();
            ctx.moveTo(0, -truck.height/2 + 15);
            ctx.lineTo(-10, -truck.height/2 + 12);
            ctx.moveTo(0, -truck.height/2 + 15);
            ctx.lineTo(8, -truck.height/2 + 18);
            ctx.moveTo(0, -truck.height/2 + 15);
            ctx.lineTo(-2, -truck.height/2 + 10);
            ctx.stroke();
        }

        // Rear window
        ctx.fillStyle = '#b4ffff';
        ctx.beginPath();
        ctx.moveTo(-truck.width / 2 + 5, truck.height / 2 - 18);
        ctx.lineTo(truck.width / 2 - 5, truck.height / 2 - 18);
        ctx.lineTo(truck.width / 2 - 6, truck.height / 2 - 10);
        ctx.lineTo(-truck.width / 2 + 5, truck.height / 2 - 10);
        ctx.closePath();
        ctx.fill();

        // Headlights (glowing yellow dots)
        ctx.fillStyle = '#ffff00';
        ctx.fillRect(-truck.width / 2 + 3, -truck.height / 2, 6, 3);
        ctx.fillRect(truck.width / 2 - 9, -truck.height / 2, 6, 3);

        // Volumetric headlight cones
        drawHeadlightCone(-truck.width / 2 + 6, -truck.height / 2);
        drawHeadlightCone(truck.width / 2 - 6, -truck.height / 2);

        // Brake lights at car rear
        if (keys.ArrowDown || keys.s) {
            ctx.fillStyle = '#ff0000';
            ctx.shadowBlur = 8;
            ctx.shadowColor = '#ff0000';
            ctx.beginPath();
            ctx.arc(-truck.width/2 + 5, truck.height/2 - 1, 3.5, 0, Math.PI*2);
            ctx.arc(truck.width/2 - 5, truck.height/2 - 1, 3.5, 0, Math.PI*2);
            ctx.fill();
            ctx.shadowBlur = 0;
        } else {
            ctx.fillStyle = '#ff0000';
            ctx.fillRect(-truck.width / 2 + 4, truck.height / 2 - 1, 6, 2);
            ctx.fillRect(truck.width / 2 - 10, truck.height / 2 - 1, 6, 2);
        }

        // Amber blinker turn indicators
        if (indicators.left && indicators.state) {
            ctx.fillStyle = '#ff9900';
            ctx.shadowBlur = 10;
            ctx.shadowColor = '#ff9900';
            ctx.beginPath(); ctx.arc(-truck.width/2 + 2, -truck.height/2 + 4, 3, 0, Math.PI*2); ctx.fill();
            ctx.beginPath(); ctx.arc(-truck.width/2 + 2, truck.height/2 - 4, 3, 0, Math.PI*2); ctx.fill();
            ctx.shadowBlur = 0;
        }
        if (indicators.right && indicators.state) {
            ctx.fillStyle = '#ff9900';
            ctx.shadowBlur = 10;
            ctx.shadowColor = '#ff9900';
            ctx.beginPath(); ctx.arc(truck.width/2 - 2, -truck.height/2 + 4, 3, 0, Math.PI*2); ctx.fill();
            ctx.beginPath(); ctx.arc(truck.width/2 - 2, truck.height/2 - 4, 3, 0, Math.PI*2); ctx.fill();
            ctx.shadowBlur = 0;
        }

        // Sleek spoiler wing
        ctx.fillStyle = '#111'; // Black spoiler wing
        ctx.fillRect(-truck.width / 2 - 2, truck.height / 2 - 4, truck.width + 4, 4);

        // Car outline
        ctx.strokeStyle = '#000';
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.moveTo(-truck.width / 2 + 4, -truck.height / 2);
        ctx.lineTo(truck.width / 2 - 4, -truck.height / 2);
        ctx.lineTo(truck.width / 2, truck.height / 2 - 8);
        ctx.lineTo(truck.width / 2 - 2, truck.height / 2);
        ctx.lineTo(-truck.width / 2 + 2, truck.height / 2);
        ctx.lineTo(-truck.width / 2, truck.height / 2 - 8);
        ctx.closePath();
        ctx.stroke();

        // DRAW CARGO LOADED ON CAR (if Area 2)
        if (isArea2 && activePayload !== 'none') {
            drawCargoOnVehicle(0, 8, truck.width - 12, 14);
        }

        // Wheels for car
        ctx.fillStyle = '#111';
        ctx.fillRect(-truck.width / 2 - 3, -truck.height / 2 + 8, 4, 10);
        ctx.fillRect(truck.width / 2 - 1, -truck.height / 2 + 8, 4, 10);
        ctx.fillRect(-truck.width / 2 - 3, truck.height / 2 - 18, 4, 10);
        ctx.fillRect(truck.width / 2 - 1, truck.height / 2 - 18, 4, 10);

    } else {
        // Detailed Semi Truck Cab Rendering
        ctx.fillStyle = customCabColor;
        ctx.beginPath();
        ctx.roundRect(-truck.width / 2, -truck.height / 2, truck.width, truck.height, 4);
        ctx.fill();

        // Front chrome grill / bumper
        ctx.fillStyle = '#dcdcdc'; // Silver grill
        ctx.fillRect(-truck.width / 2 + 8, -truck.height / 2, truck.width - 16, 4);
        ctx.fillStyle = '#7f8c8d'; // Bumper line
        ctx.fillRect(-truck.width / 2 + 2, -truck.height / 2 + 2, truck.width - 4, 3);

        // Hood accent stripe
        ctx.fillStyle = '#222';
        ctx.fillRect(-4, -truck.height / 2 + 5, 8, 10);

        // Windshield (glassmorphism/curved look)
        ctx.fillStyle = '#b4ffff';
        ctx.beginPath();
        ctx.roundRect(-truck.width / 2 + 4, -truck.height / 2 + 10, truck.width - 8, 10, 2);
        ctx.fill();
        // Windshield gloss highlights
        ctx.strokeStyle = '#fff';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(-truck.width / 2 + 6, -truck.height / 2 + 12);
        ctx.lineTo(-truck.width / 2 + 12, -truck.height / 2 + 18);
        ctx.stroke();

        // Cracked glass effect
        if (crashAnim.windshieldCracked) {
            ctx.strokeStyle = 'rgba(255, 255, 255, 0.9)';
            ctx.lineWidth = 1.5;
            ctx.beginPath();
            ctx.moveTo(0, -truck.height/2 + 15);
            ctx.lineTo(-10, -truck.height/2 + 12);
            ctx.moveTo(0, -truck.height/2 + 15);
            ctx.lineTo(8, -truck.height/2 + 18);
            ctx.moveTo(0, -truck.height/2 + 15);
            ctx.lineTo(-2, -truck.height/2 + 10);
            ctx.stroke();
        }

        // Windshield wipers
        ctx.strokeStyle = '#111';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(-8, -truck.height / 2 + 20); ctx.lineTo(-12, -truck.height / 2 + 16);
        ctx.moveTo(8, -truck.height / 2 + 20); ctx.lineTo(4, -truck.height / 2 + 16);
        ctx.stroke();

        // Rear view mirrors
        ctx.fillStyle = '#333';
        ctx.fillRect(-truck.width / 2 - 4, -truck.height / 2 + 12, 4, 8); // left mirror
        ctx.fillRect(truck.width / 2, -truck.height / 2 + 12, 4, 8); // right mirror
        ctx.fillStyle = '#fff'; // reflective glass
        ctx.fillRect(-truck.width / 2 - 3, -truck.height / 2 + 13, 2, 6);
        ctx.fillRect(truck.width / 2 + 1, -truck.height / 2 + 13, 2, 6);

        // Cabin roof air horns / lights
        ctx.fillStyle = '#f1c40f'; // Yellow lights
        ctx.beginPath();
        ctx.arc(-8, -truck.height / 2 + 6, 2, 0, Math.PI * 2);
        ctx.arc(8, -truck.height / 2 + 6, 2, 0, Math.PI * 2);
        ctx.fill();
        // Chrome horn
        ctx.fillStyle = '#dcdcdc';
        ctx.fillRect(-3, -truck.height / 2 + 5, 2, 4);
        ctx.fillRect(1, -truck.height / 2 + 5, 2, 4);

        // Exhaust stack pipes (on left and right sides)
        ctx.fillStyle = '#7f8c8d';
        ctx.fillRect(-truck.width / 2 + 1, truck.height / 2 - 10, 3, 8);
        ctx.fillRect(truck.width / 2 - 4, truck.height / 2 - 10, 3, 8);

        // Volumetric headlight cones
        drawHeadlightCone(-truck.width / 2 + 5, -truck.height / 2);
        drawHeadlightCone(truck.width / 2 - 5, -truck.height / 2);

        // Amber indicators blinking on cab front corners
        if (indicators.left && indicators.state) {
            ctx.fillStyle = '#ff9900';
            ctx.shadowBlur = 10;
            ctx.shadowColor = '#ff9900';
            ctx.beginPath(); ctx.arc(-truck.width/2 + 2, -truck.height/2 + 6, 3, 0, Math.PI*2); ctx.fill();
            ctx.shadowBlur = 0;
        }
        if (indicators.right && indicators.state) {
            ctx.fillStyle = '#ff9900';
            ctx.shadowBlur = 10;
            ctx.shadowColor = '#ff9900';
            ctx.beginPath(); ctx.arc(truck.width/2 - 2, -truck.height/2 + 6, 3, 0, Math.PI*2); ctx.fill();
            ctx.shadowBlur = 0;
        }

        // Hitch peg on the cab
        ctx.fillStyle = '#111';
        ctx.beginPath();
        ctx.arc(0, truck.hitchOffset, 4, 0, Math.PI * 2);
        ctx.fill();

        // Cab outline
        ctx.strokeStyle = '#000';
        ctx.lineWidth = 4;
        ctx.strokeRect(-truck.width / 2, -truck.height / 2, truck.width, truck.height);

        // Wheels for cab
        ctx.fillStyle = '#111';
        // Back wheels (fixed)
        ctx.fillRect(-truck.width / 2 - 4, truck.height / 2 - 15, 6, 12);
        ctx.fillRect(truck.width / 2 - 2, truck.height / 2 - 15, 6, 12);
        // Front wheels (turning)
        ctx.save(); ctx.translate(-truck.width / 2 - 1, -truck.height / 2 + 10); ctx.rotate(truck.steeringAngle); ctx.fillRect(-3, -6, 6, 12); ctx.restore();
        ctx.save(); ctx.translate(truck.width / 2 + 1, -truck.height / 2 + 10); ctx.rotate(truck.steeringAngle); ctx.fillRect(-3, -6, 6, 12); ctx.restore();
    }

    // Truck Glow in Hover Mode
    if (gameState.isHovering) {
        ctx.save();
        ctx.shadowBlur = 20;
        ctx.shadowColor = '#00f2ff';
        ctx.strokeStyle = '#00f2ff';
        ctx.lineWidth = 4;
        ctx.strokeRect(-truck.width/2 - 2, -truck.height/2 - 2, truck.width + 4, truck.height + 4);
        ctx.restore();
    }

    ctx.restore(); // Restore cab translation

    if (isLevelActive) {
        ctx.restore(); // Restore camera transformation
    }

    // HUD Timer & Anti-Gravity
    if (gameState.isHovering) {
        ctx.save();
        ctx.fillStyle = '#00f2ff';
        ctx.font = 'bold 24px Courier New';
        ctx.textAlign = 'right';
        ctx.shadowBlur = 10;
        ctx.shadowColor = '#000';
        ctx.fillText(`ANTI-GRAVITY: ${gameState.hoverTimeRemaining.toFixed(1)}s`, canvas.width - 30, 40);
        ctx.restore();
    }

    // --- Interactive Dashboard Speedometer Gauge ---
    if (isLevelActive) {
        ctx.save();
        ctx.translate(50, 105); // Bottom-left corner of the viewport HUD
        
        // Dark metallic dial backing
        ctx.fillStyle = 'rgba(15, 23, 42, 0.85)';
        ctx.beginPath();
        ctx.arc(0, 0, 32, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = 'rgba(255, 140, 26, 0.4)';
        ctx.lineWidth = 2;
        ctx.stroke();

        // Speedometer ticks
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.4)';
        ctx.lineWidth = 1;
        for (let a = -Math.PI * 0.75; a <= Math.PI * 0.75; a += Math.PI * 0.1875) {
            ctx.beginPath();
            ctx.moveTo(Math.sin(a) * 25, -Math.cos(a) * 25);
            ctx.lineTo(Math.sin(a) * 29, -Math.cos(a) * 29);
            ctx.stroke();
        }

        // Compute speed and needle angle
        let speed = Math.abs(truck.speed);
        let maxSpeedVal = gears[4].speed;
        let speedRatio = Math.min(1.0, speed / maxSpeedVal);
        let needleAngle = -Math.PI * 0.75 + speedRatio * Math.PI * 1.5;

        // Glowing speed arc
        ctx.strokeStyle = '#ff8c1a';
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.arc(0, 0, 27, -Math.PI * 0.75 - Math.PI/2, needleAngle - Math.PI/2);
        ctx.stroke();

        // Red Needle
        ctx.strokeStyle = '#ef4444';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(Math.sin(needleAngle) * 26, -Math.cos(needleAngle) * 26);
        ctx.stroke();

        // Center Cap
        ctx.fillStyle = '#f8fafc';
        ctx.beginPath();
        ctx.arc(0, 0, 3.5, 0, Math.PI * 2);
        ctx.fill();

        // Numeric Speed Label
        ctx.fillStyle = '#ff8c1a';
        ctx.font = 'bold 9px Courier New';
        ctx.textAlign = 'center';
        ctx.fillText(`${Math.round(speed * 12)} MPH`, 0, 18);
        ctx.restore();
    }
}

// Helper to draw cargo blocks/diamonds/metal on vehicles
function drawCargoOnVehicle(cx, cy, w, h) {
    ctx.save();
    ctx.translate(cx, cy);
    
    if (activePayload === 'coal') {
        // Draw dark, craggy lumps of coal
        ctx.fillStyle = '#1c1d21'; // very dark grey/black
        ctx.beginPath();
        ctx.roundRect(-w/2, -h/2, w, h, 4);
        ctx.fill();
        
        // Draw individual lumps inside
        ctx.fillStyle = '#2d2e33';
        ctx.strokeStyle = '#0e0f12';
        ctx.lineWidth = 1;
        const cols = Math.floor(w / 6);
        const rows = Math.floor(h / 6);
        for (let c = 0; c < cols; c++) {
            for (let r = 0; r < rows; r++) {
                let lx = -w/2 + 3 + c * 6 + (Math.random() - 0.5) * 1.5;
                let ly = -h/2 + 3 + r * 6 + (Math.random() - 0.5) * 1.5;
                ctx.beginPath();
                ctx.arc(lx, ly, 3.5, 0, Math.PI * 2);
                ctx.fill();
                ctx.stroke();
            }
        }
    } else if (activePayload === 'iron') {
        // Draw stack of silver steel bars
        ctx.fillStyle = '#95a5a6'; // Metallic silver
        ctx.strokeStyle = '#7f8c8d';
        ctx.lineWidth = 1.5;
        
        const barW = w - 4;
        const barH = 5;
        const spacing = 7;
        const count = Math.floor(h / spacing);
        for (let i = 0; i < count; i++) {
            let by = -h/2 + 3 + i * spacing;
            ctx.beginPath();
            ctx.roundRect(-barW/2, by, barW, barH, 2.5);
            ctx.fill();
            ctx.stroke();
            
            // Shine highlight line
            ctx.strokeStyle = '#fff';
            ctx.lineWidth = 0.8;
            ctx.beginPath();
            ctx.moveTo(-barW/2 + 2, by + 1.2);
            ctx.lineTo(barW/2 - 2, by + 1.2);
            ctx.stroke();
        }
    } else if (activePayload === 'diamonds') {
        // Draw sparkling blue diamonds!
        ctx.shadowBlur = 6;
        ctx.shadowColor = '#00f2ff';
        
        // Diamond shapes
        ctx.fillStyle = '#b4ffff';
        ctx.strokeStyle = '#00f2ff';
        ctx.lineWidth = 1.2;
        
        const count = Math.max(3, Math.floor(w * h / 120));
        for (let i = 0; i < count; i++) {
            let dx = -w/2 + 6 + Math.random() * (w - 12);
            let dy = -h/2 + 6 + Math.random() * (h - 12);
            let size = 4 + Math.random() * 3;
            
            ctx.beginPath();
            ctx.moveTo(dx, dy - size);
            ctx.lineTo(dx + size, dy);
            ctx.lineTo(dx, dy + size);
            ctx.lineTo(dx - size, dy);
            ctx.closePath();
            ctx.fill();
            ctx.stroke();
            
            // Highlight sparkle
            ctx.fillStyle = '#fff';
            ctx.beginPath();
            ctx.arc(dx - 0.8, dy - 0.8, 1.0, 0, Math.PI * 2);
            ctx.fill();
        }
    }
    ctx.restore();
}

function syncMobileUI() {
    if (gameState.state === 'playing') {
        document.body.classList.add('game-playing');
        if (truckCursor) truckCursor.style.display = 'none';
    } else {
        document.body.classList.remove('game-playing');
        if (truckCursor) {
            truckCursor.style.display = 'block';
        }
    }
}

function gameLoop() {
    update();
    draw();
    syncMobileUI();
    updateAndDrawCursor();
    requestAnimationFrame(gameLoop);
}

gameLoop();

// --- Realistic Mobile Control Logic ---
let isSteering = false;
let wheelStartAngle = 0;
let currentWheelRotation = 0; // Visual rotation degrees

function initRealisticControls() {
    const wheel = document.getElementById('steering-wheel');
    const wheelContainer = document.getElementById('steering-wheel-container');
    const gasPedal = document.getElementById('gas-pedal-box');
    const brakePedal = document.getElementById('brake-pedal-box');
    const shifter = document.getElementById('shifter-container');
    const shifterStick = document.getElementById('shifter-stick');

    if (!wheel || !gasPedal || !brakePedal || !shifter) return;

    // --- Steering Wheel Logic ---
    const getAngle = (x, y) => {
        const rect = wheelContainer.getBoundingClientRect();
        const centerX = rect.left + rect.width / 2;
        const centerY = rect.top + rect.height / 2;
        return Math.atan2(y - centerY, x - centerX) * (180 / Math.PI);
    };

    let lastPointerAngle = 0;

    wheelContainer.addEventListener('pointerdown', (e) => {
        isSteering = true;
        lastPointerAngle = getAngle(e.clientX, e.clientY);
        wheelContainer.setPointerCapture(e.pointerId);
    });

    wheelContainer.addEventListener('pointermove', (e) => {
        if (!isSteering) return;
        const angle = getAngle(e.clientX, e.clientY);
        
        let delta = angle - lastPointerAngle;
        if (delta > 180) delta -= 360;
        if (delta < -180) delta += 360;

        currentWheelRotation += delta;
        lastPointerAngle = angle;
        
        // Clamp rotation (max 90 degrees each side)
        currentWheelRotation = Math.max(-90, Math.min(90, currentWheelRotation));
        
        wheel.style.transform = `rotate(${currentWheelRotation}deg)`;
        
        // Map to truck steering (0.4 radians max)
        truck.steeringAngle = (currentWheelRotation / 90) * 0.4;
    });

    const stopSteering = () => {
        isSteering = false;
        // Snap back logic (smooth interpolation)
        const snap = setInterval(() => {
            if (isSteering) {
                clearInterval(snap);
                return;
            }
            currentWheelRotation *= 0.85; // Dampen towards zero
            if (Math.abs(currentWheelRotation) < 1) {
                currentWheelRotation = 0;
                clearInterval(snap);
            }
            wheel.style.transform = `rotate(${currentWheelRotation}deg)`;
            truck.steeringAngle = (currentWheelRotation / 90) * 0.4;
        }, 16);
    };

    wheelContainer.addEventListener('pointerup', stopSteering);
    wheelContainer.addEventListener('pointerleave', stopSteering);

    // --- Pedals Logic ---
    gasPedal.addEventListener('pointerdown', (e) => {
        e.preventDefault();
        keys['w'] = true;
        keys.ArrowUp = true;
    });
    const releaseGas = () => {
        keys['w'] = false;
        keys.ArrowUp = false;
    };
    gasPedal.addEventListener('pointerup', releaseGas);
    gasPedal.addEventListener('pointerleave', releaseGas);

    brakePedal.addEventListener('pointerdown', (e) => {
        e.preventDefault();
        keys['s'] = true;
        keys.ArrowDown = true;
    });
    const releaseBrake = () => {
        keys['s'] = false;
        keys.ArrowDown = false;
    };
    brakePedal.addEventListener('pointerup', releaseBrake);
    brakePedal.addEventListener('pointerleave', releaseBrake);

    // --- Shifter Logic (Tap to toggle or swipe) ---
    let shifterStartPos = 0;
    shifter.addEventListener('pointerdown', (e) => {
        shifterStartPos = e.clientY;
        shifter.setPointerCapture(e.pointerId);
    });

    shifter.addEventListener('pointerup', (e) => {
        const diff = shifterStartPos - e.clientY;
        if (diff > 20) { // Swipe UP
            if (truck.gear < 4) truck.gear++;
            shifterStick.classList.add('shifter-up');
            setTimeout(() => shifterStick.classList.remove('shifter-up'), 200);
        } else if (diff < -20) { // Swipe DOWN
            if (truck.gear > 1) truck.gear--;
            shifterStick.classList.add('shifter-down');
            setTimeout(() => shifterStick.classList.remove('shifter-down'), 200);
        } else {
            // Tap UP as default
            if (truck.gear < 4) truck.gear++;
            else truck.gear = 1;
        }
        document.getElementById('gear-display').innerText = truck.gear;
        saveSettings();
    });
}

// Final Startup Sequence
window.addEventListener('DOMContentLoaded', () => {
    loadSettings();
    loadLevel(0);
    initRealisticControls();
    gameState.state = 'startScreen';
    console.log("Game fully initialized with device mode:", settings.deviceMode);

    // Fullscreen Button Logic
    const fullscreenBtn = document.getElementById('fullscreen-btn');
    if (fullscreenBtn) {
        fullscreenBtn.addEventListener('click', toggleFullScreen);
    }
    const hudFullscreenBtn = document.getElementById('hud-fullscreen-btn');
    if (hudFullscreenBtn) {
        hudFullscreenBtn.addEventListener('click', toggleFullScreen);
    }
});

function toggleFullScreen() {
    const doc = window.document;
    const docEl = doc.documentElement;

    // Comprehensive prefix support
    const requestFullScreen = docEl.requestFullscreen || 
                            docEl.mozRequestFullScreen || 
                            docEl.webkitRequestFullscreen || 
                            docEl.webkitRequestFullScreen || 
                            docEl.msRequestFullscreen;
                            
    const cancelFullScreen = doc.exitFullscreen || 
                           doc.mozCancelFullScreen || 
                           doc.webkitExitFullscreen || 
                           doc.webkitCancelFullScreen || 
                           doc.msExitFullscreen;

    // Check current state using all prefixes
    const isFullScreen = doc.fullscreenElement || 
                       doc.mozFullScreenElement || 
                       doc.webkitFullscreenElement || 
                       doc.msFullscreenElement ||
                       doc.webkitIsFullScreen;

    try {
        if (!isFullScreen) {
            if (requestFullScreen) {
                requestFullScreen.call(docEl);
            }
        } else {
            if (cancelFullScreen) {
                cancelFullScreen.call(doc);
            }
        }
    } catch (err) {
        console.error("Fullscreen error:", err);
    }
}

// --- Custom Cursor Logic ---
var truckCursor = document.getElementById('truck-cursor');
var cursorCtx = truckCursor ? truckCursor.getContext('2d') : null;

var cursorTarget = { x: window.innerWidth / 2, y: window.innerHeight / 2 };
var cursorCab = { x: cursorTarget.x, y: cursorTarget.y, angle: -Math.PI/2, width: 24, height: 36, hitchOffset: 12 };
var cursorTrailer = { x: cursorTarget.x, y: cursorTarget.y + 45, angle: -Math.PI/2, width: 26, height: 80, followDistance: 45 };

document.addEventListener('mousemove', (e) => {
    cursorTarget.x = e.clientX;
    cursorTarget.y = e.clientY;
});

document.addEventListener('mousedown', () => {
    if (truckCursor && truckCursor.style.display !== 'none') {
        truckCursor.style.transform = 'translate(-50%, -50%) scale(1.3)';
        truckCursor.style.filter = 'brightness(1.5) drop-shadow(0 0 10px yellow)';
        if (typeof audioCtx !== 'undefined' && audioCtx === null) {
            initAudio(); // Initialize audio if it hasn't been yet, as clicking is a user interaction
        }
        if (typeof playHonkSound === 'function') {
            playHonkSound();
        }
    }
});

document.addEventListener('mouseup', () => {
    if (truckCursor) {
        truckCursor.style.transform = 'translate(-50%, -50%) scale(1)';
        truckCursor.style.filter = 'none';
    }
});

function updateAndDrawCursor() {
    if (!truckCursor || truckCursor.style.display === 'none' || !cursorCtx) return;

    // 1. Move Cab towards Target smoothly
    let dx = cursorTarget.x - cursorCab.x;
    let dy = cursorTarget.y - cursorCab.y;
    let dist = Math.hypot(dx, dy);
    
    if (dist > 1) {
        let speed = Math.min(dist * 0.3, 25);
        cursorCab.x += (dx / dist) * speed;
        cursorCab.y += (dy / dist) * speed;
        if (dist > 3) {
            let targetAngle = Math.atan2(dy, dx) + Math.PI / 2; // Offset because truck faces up naturally
            // Gently lerp angle
            let angleDiff = targetAngle - cursorCab.angle;
            while(angleDiff > Math.PI) angleDiff -= Math.PI*2;
            while(angleDiff < -Math.PI) angleDiff += Math.PI*2;
            cursorCab.angle += angleDiff * 0.2;
        }
    }

    // 2. Update Trailer Position
    if (vehicleMode === 'truck') {
        const hitchX = cursorCab.x - Math.cos(cursorCab.angle - Math.PI/2) * cursorCab.hitchOffset;
        const hitchY = cursorCab.y - Math.sin(cursorCab.angle - Math.PI/2) * cursorCab.hitchOffset;

        const dxTrailer = hitchX - cursorTrailer.x;
        const dyTrailer = hitchY - cursorTrailer.y;
        const distTrailer = Math.hypot(dxTrailer, dyTrailer);

        if (distTrailer > cursorTrailer.followDistance) {
            cursorTrailer.x = hitchX - (dxTrailer / distTrailer) * cursorTrailer.followDistance;
            cursorTrailer.y = hitchY - (dyTrailer / distTrailer) * cursorTrailer.followDistance;
        }
        cursorTrailer.angle = Math.atan2(dyTrailer, dxTrailer) + Math.PI / 2;
    }

    // 3. Move Canvas to Cab Position
    truckCursor.style.left = cursorCab.x + 'px';
    truckCursor.style.top = cursorCab.y + 'px';

    // 4. Draw
    cursorCtx.clearRect(0, 0, truckCursor.width, truckCursor.height);
    cursorCtx.save();
    
    // Center of canvas
    cursorCtx.translate(100, 100); 
    cursorCtx.scale(0.85, 0.85); // medium version

    // Draw Trailer (if truck)
    if (vehicleMode === 'truck') {
        cursorCtx.save();
        let relTx = cursorTrailer.x - cursorCab.x;
        let relTy = cursorTrailer.y - cursorCab.y;
        cursorCtx.translate(relTx, relTy);
        cursorCtx.rotate(cursorTrailer.angle);
        
        cursorCtx.fillStyle = '#ff6600';
        cursorCtx.fillRect(-cursorTrailer.width / 2, -cursorTrailer.height / 2, cursorTrailer.width, cursorTrailer.height);
        cursorCtx.strokeStyle = '#000';
        cursorCtx.lineWidth = 4;
        cursorCtx.strokeRect(-cursorTrailer.width / 2, -cursorTrailer.height / 2, cursorTrailer.width, cursorTrailer.height);
        
        const connLen = cursorTrailer.followDistance - cursorTrailer.height / 2;
        cursorCtx.fillStyle = '#333';
        cursorCtx.fillRect(-6, -cursorTrailer.height / 2 - connLen, 12, connLen);
        cursorCtx.beginPath();
        cursorCtx.arc(0, -cursorTrailer.height / 2 - connLen, 6, 0, Math.PI * 2);
        cursorCtx.fill();

        cursorCtx.fillStyle = '#111';
        cursorCtx.fillRect(-cursorTrailer.width / 2 - 4, cursorTrailer.height / 2 - 25, 4, 18);
        cursorCtx.fillRect(cursorTrailer.width / 2, cursorTrailer.height / 2 - 25, 4, 18);
        cursorCtx.fillRect(-cursorTrailer.width / 2 - 4, cursorTrailer.height / 2 - 45, 4, 18);
        cursorCtx.fillRect(cursorTrailer.width / 2, cursorTrailer.height / 2 - 45, 4, 18);

        cursorCtx.restore();
    }

    // Draw Cab
    cursorCtx.save();
    cursorCtx.rotate(cursorCab.angle);

    if (vehicleMode === 'car') {
        cursorCtx.fillStyle = '#00ccff';
        cursorCtx.fillRect(-16, -24, 32, 48); // body
        cursorCtx.fillStyle = '#111';
        cursorCtx.fillRect(-20, -18, 4, 12); cursorCtx.fillRect(16, -18, 4, 12);
        cursorCtx.fillRect(-20, 10, 4, 12); cursorCtx.fillRect(16, 10, 4, 12);
        cursorCtx.fillStyle = '#b4ffff';
        cursorCtx.fillRect(-12, -12, 24, 10);
    } else {
        cursorCtx.fillStyle = '#ff0000';
        cursorCtx.fillRect(-cursorCab.width / 2, -cursorCab.height / 2, cursorCab.width, cursorCab.height);
        cursorCtx.fillStyle = '#b4ffff';
        cursorCtx.fillRect(-cursorCab.width / 2 + 4, -cursorCab.height / 2 + 8, cursorCab.width - 8, 12);
        cursorCtx.fillStyle = '#ffff00';
        cursorCtx.fillRect(-cursorCab.width / 2 + 2, -cursorCab.height / 2 + 2, 8, 4);
        cursorCtx.fillRect(cursorCab.width / 2 - 10, -cursorCab.height / 2 + 2, 8, 4);
        cursorCtx.fillStyle = '#111';
        cursorCtx.beginPath();
        cursorCtx.arc(0, cursorCab.hitchOffset, 4, 0, Math.PI * 2);
        cursorCtx.fill();
        cursorCtx.strokeStyle = '#000';
        cursorCtx.lineWidth = 4;
        cursorCtx.strokeRect(-cursorCab.width / 2, -cursorCab.height / 2, cursorCab.width, cursorCab.height);
        cursorCtx.fillStyle = '#111';
        cursorCtx.fillRect(-cursorCab.width / 2 - 4, cursorCab.height / 2 - 15, 6, 12);
        cursorCtx.fillRect(cursorCab.width / 2 - 2, cursorCab.height / 2 - 15, 6, 12);
        cursorCtx.fillRect(-cursorCab.width / 2 - 4, -cursorCab.height / 2 + 4, 6, 12);
        cursorCtx.fillRect(cursorCab.width / 2 - 2, -cursorCab.height / 2 + 4, 6, 12);
    }
    
    cursorCtx.restore();
    cursorCtx.restore();
}

