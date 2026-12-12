import GLib from 'gi://GLib';
import { needsSnap } from './behavior.js';
import { UPDATE_INTERVAL_MS, SMOOTH_SNAP_PX } from './utils.js';

/**
 * Moves actors between the 20 Hz logic ticks by stepping them ourselves at the chosen
 * frame rate (30, 60 or 120 per second), so the speed never changes, only the smoothness.
 * One shared timer drives every moving actor and stops when none is left.
 */
const _moving = new Map(); // actor -> { x0, y0, x1, y1, t0 }
let _fps = 60;
let _timerId = 0;

function _step() {
    const now = GLib.get_monotonic_time() / 1000;
    for (const [actor, m] of _moving) {
        const k = Math.min(1, (now - m.t0) / UPDATE_INTERVAL_MS);
        actor.set_position(Math.round(m.x0 + (m.x1 - m.x0) * k), Math.round(m.y0 + (m.y1 - m.y0) * k));
        if (k >= 1) _moving.delete(actor);
    }
    if (_moving.size > 0) return GLib.SOURCE_CONTINUE;
    _timerId = 0;
    return GLib.SOURCE_REMOVE;
}

function _startTimer() {
    if (_timerId) return;
    _timerId = GLib.timeout_add(GLib.PRIORITY_DEFAULT, Math.round(1000 / _fps), _step);
}

function _forget(actor) {
    _moving.delete(actor);
}

/**
 * Moves the actor to (x, y), gliding over one logic tick at `fps` steps a second.
 * `snap` (or a jump bigger than SMOOTH_SNAP_PX: respawn, throw, monitor change)
 * places it directly.
 */
export function placeActor(actor, x, y, snap = false, fps = 60) {
    if (!actor) return;
    if (fps !== _fps) {
        _fps = fps;
        if (_timerId) { GLib.source_remove(_timerId); _timerId = 0; if (_moving.size) _startTimer(); }
    }
    const last = actor._motionTarget;
    actor._motionTarget = { x, y };

    if (snap || !last || needsSnap(x - last.x, y - last.y, SMOOTH_SNAP_PX)) {
        _moving.delete(actor);
        actor.set_position(x, y);
        return;
    }

    if (!_moving.has(actor)) actor.connect('destroy', () => _forget(actor));
    _moving.set(actor, { x0: actor.x, y0: actor.y, x1: x, y1: y, t0: GLib.get_monotonic_time() / 1000 });
    _startTimer();
}

/** Forgets the previous target: the next placeActor call places directly. */
export function resetMotion(actor) {
    if (!actor) return;
    actor._motionTarget = null;
    _moving.delete(actor);
}
