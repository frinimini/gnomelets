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
    // Extended poses used by the Claude pet (never produced by plain gnomelets)
    SIT: 'SIT',
    CLIMB: 'CLIMB',
    TYPING: 'TYPING',
    THINKING: 'THINKING',
    HAPPY: 'HAPPY',
    SLEEPING: 'SLEEPING',
    ERROR: 'ERROR'
};

export const CLAUDE_MAX_PETS = 5;
export const CLAUDE_STATE_FILE = '/tmp/gnomelets-claude-state.json';

// Chase interactions (rules from ki11e6/gnomelets): which species chase which.
// Keys and values are character folder names. Every cat behaves like Kitten
// and chases the Bunny too; the Puppy chases all cats, the Squirrel and the Bunny.
const CATS = ['Kitten', 'Black Kitten', 'Siamese Kitten', 'Tuxedo Cat'];
export const CHASE_MATRIX = {
    ...Object.fromEntries(CATS.map(cat => [cat, ['Mouse', 'Squirrel', 'Bunny']])),
    'Puppy': [...CATS, 'Squirrel', 'Bunny'],
    'Squirrel': ['Mouse']
};

export const CHASE_SPEED_MULTIPLIER = 1.5;   // chaser speed relative to walking
export const FLEE_SPEED_MULTIPLIER = 2.0;    // prey speed relative to walking
export const CHASE_TRIGGER_DISTANCE = 150;   // px between centres to possibly start a chase
export const CHASE_END_DISTANCE = 400;       // px between centres at which a chase is given up
export const CHASE_MAX_DURATION_TICKS = 100; // 5 seconds at 20 ticks per second

/**
 * Utility to check if a window is maximized or full-screen
 */
export function isWindowMaximized(window) {
    if (!window) return false;
    const isMax = window.maximized_horizontally && window.maximized_vertically;
    const isFull = typeof window.is_fullscreen === 'function' ? window.is_fullscreen() : false;
    return isMax || isFull;
}
