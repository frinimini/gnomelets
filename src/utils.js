export const UPDATE_INTERVAL_MS = 50; // Update loop runs every 50ms (~20 FPS)
export const GRAVITY = 2;             // Vertical acceleration per frame
export const WALK_SPEED = 3;          // Horizontal pixels per frame

export const State = {
    FALLING: 'FALLING',
    WALKING: 'WALKING',
    RUNNING: 'RUNNING',
    IDLE: 'IDLE',
    JUMPING: 'JUMPING',
    DRAGGING: 'DRAGGING',
    SLEEP: 'SLEEP',
    CHASING: 'CHASING',
    FLEEING: 'FLEEING',
    INTERACTING: 'INTERACTING',
    // Extended poses used by the Claude pet (never produced by plain gnomelets)
    SIT: 'SIT',
    CLIMB: 'CLIMB',
    TYPING: 'TYPING',
    THINKING: 'THINKING',
    HAPPY: 'HAPPY',
    SLEEPING: 'SLEEPING',
    ERROR: 'ERROR',
    // Doom pack states (from carlosbrito92/doomelets), only used by the Doom characters
    FLOATING: 'FLOATING',      // Cacodemon: sine movement without gravity
    THROWING: 'THROWING',      // Imp: throwing a fireball
    SHOOTING: 'SHOOTING',      // Doom Slayer and Cacodemon: firing
    GLORY_KILL: 'GLORY_KILL',  // Doom Slayer: melee execution
    PETTING: 'PETTING',        // Doom Slayer: petting a regular character
    STUNNED: 'STUNNED',        // Hit: pause before dying or recovering
    DYING: 'DYING',            // Death animation
    SPAWNING: 'SPAWNING'       // Fade-in on entry
};

// --- Doom pack (from carlosbrito92/doomelets) ---
// Doom folders in images/ only take part when the "Doom Pack" setting is on.
export const SLAYER_TYPES = ['Thimble', 'Thimble Dusk']; // only one is ever on screen
export const DOOM_TYPES = [...SLAYER_TYPES, 'Thornling', 'Puffweed', 'Nimbus', 'Glim', 'Truffle', 'Dot'];
export const SMOOTH_SNAP_PX = 48;           // jumps bigger than this (px/tick) are not smoothed
export const CURIOSITY_RANGE = 220;         // px: how far away a character notices the pointer
export const CURIOSITY_NOTICE_TICKS = 6;    // ticks near the pointer before turning to it (~0.3 s)
export const CURIOSITY_STARE_TICKS = 60;    // ticks until it stares and plays its special reaction (~3 s)
export const CACO_FOLLOW_RANGE = 700;       // px: the Cacodemon follows the pointer within this range
export const CACO_FOLLOW_STOP = 150;        // px: but keeps this horizontal distance (shy)
export const CACO_FOLLOW_SPEED = 2.4;       // px/tick
export const CACO_FOLLOW_ACCEL = 0.12;      // px/tick^2: smooth turning
export const IDLE_VARIANT_MIN_TICKS = 20;   // shorter pauses are combat waits and play no idle variation
export const NOTICE_RANGE = 700;            // px: who is this near notices a window opening or closing
export const NOTICE_PAUSE_TICKS = 30;       // ticks standing and looking (~1.5 s)
export const PORTAL_DEMON_TTL = 2400;       // ticks a portal demon stays (~2 min) before leaving
export const GUARD_AFTER_TICKS = 600;       // ticks of a still pointer until the Slayer comes to guard it (~30 s)
export const IMP_WALK_SPEED = 4;            // px/tick
export const IMP_CHASE_SPEED = 6;           // px/tick
export const SLAYER_CHASE_SPEED = 7;        // px/tick
export const FLOAT_AMPLITUDE = 30;          // px: vertical sway of floating characters
export const THROW_FRICTION = 0.92;         // speed kept each tick by a thrown floating character
export const THROW_END_SPEED = 1.2;         // px/tick: below this a thrown floater goes back to floating
export const FLOAT_FREQUENCY = 0.05;        // rad/tick

export const CLAUDE_MAX_PETS = 5;
export const CLAUDE_STATE_FILE = '/tmp/gnomelets-claude-state.json';

// Chase interactions (rules from ki11e6/gnomelets): which species chase which.
// Keys and values are character folder names. Every cat (and the fox, Marlow) chases
// the chick, the lamb and the frog; the Puppy chases all of them too, and Pocket
// the raccoon chases the frog.
const CATS = ['Kitten', 'Siamese Kitten', 'Marlow'];
export const CHASE_MATRIX = {
    ...Object.fromEntries(CATS.map(cat => [cat, ['Pip', 'Clover', 'Ripple']])),
    'Puppy': [...CATS, 'Clover', 'Ripple'],
    'Pocket': ['Ripple']
};

export const CHASE_SPEED_MULTIPLIER = 1.5;   // chaser speed relative to walking
export const FLEE_SPEED_MULTIPLIER = 2.0;    // prey speed relative to walking
export const CHASE_TRIGGER_DISTANCE = 150;   // px between centres to possibly start a chase
export const CHASE_END_DISTANCE = 400;       // px between centres at which a chase is given up
export const CHASE_MAX_DURATION_TICKS = 100; // 5 seconds at 20 ticks per second

// Social behaviors (from arunpravinnn/gnomelets): two characters meet and act
// something out for a few seconds. The initiator is the first name of a rule.
//   fight   both face each other and shake
//   gift    the giver bobs, the receiver bounces happily
//   steal   the thief creeps up on the victim, who shakes in surprise
//   present the presenter stands tall, the receiver bows
const SOCIAL_CATS = ['Kitten', 'Siamese Kitten', 'Marlow'];
export const SOCIAL_RULES = [
    ...SOCIAL_CATS.map(cat => ({ initiator: cat, receiver: 'Puppy', behaviour: 'fight' })),
    { initiator: 'Pocket', receiver: 'Santa', behaviour: 'steal' },
    ...[...SOCIAL_CATS, 'Puppy', 'Hoot', 'Clover', 'Dumpling'].map(t => ({ initiator: 'Santa', receiver: t, behaviour: 'gift' })),
    ...['Pip', 'Pocket', 'Dumpling'].map(t => ({ initiator: 'Hoot', receiver: t, behaviour: 'present' })),
];
export const SOCIAL_TRIGGER_DISTANCE = 80;   // px between centres, side to side
export const SOCIAL_DURATION_TICKS = 120;    // 6 seconds
export const SOCIAL_COOLDOWN_TICKS = 180;    // 9 seconds before a character can take part again

/**
 * Utility to check if a window is maximized or full-screen
 */
export function isWindowMaximized(window) {
    if (!window) return false;
    const isMax = window.maximized_horizontally && window.maximized_vertically;
    const isFull = typeof window.is_fullscreen === 'function' ? window.is_fullscreen() : false;
    return isMax || isFull;
}
