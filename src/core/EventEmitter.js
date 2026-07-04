/**
 * EventEmitter — a minimal, allocation-light pub/sub base class.
 *
 * The engine subsystems (Time, Sizes, ScrollController…) extend this so that
 * the rest of the app can subscribe to `tick`, `resize`, `scroll` etc. without
 * hard references. This keeps the modules decoupled: a chapter never reaches
 * "up" into the loop; it simply reacts to events handed to it.
 */
export default class EventEmitter {
  constructor() {
    /** @type {Map<string, Set<Function>>} */
    this._listeners = new Map();
  }

  /**
   * Subscribe to an event. Returns an unsubscribe function for ergonomic
   * cleanup (`const off = time.on('tick', fn); … off();`).
   */
  on(name, callback) {
    if (typeof callback !== 'function') return () => {};
    if (!this._listeners.has(name)) this._listeners.set(name, new Set());
    this._listeners.get(name).add(callback);
    return () => this.off(name, callback);
  }

  /** Subscribe for a single invocation. */
  once(name, callback) {
    const off = this.on(name, (...args) => {
      off();
      callback(...args);
    });
    return off;
  }

  /** Remove a specific listener, or all listeners for an event. */
  off(name, callback) {
    const set = this._listeners.get(name);
    if (!set) return this;
    if (callback) set.delete(callback);
    else set.clear();
    return this;
  }

  /** Emit an event to all listeners. Errors in one listener never break others. */
  emit(name, ...args) {
    const set = this._listeners.get(name);
    if (!set || set.size === 0) return this;
    // Copy to a temporary array so listeners can safely unsubscribe mid-emit.
    for (const cb of [...set]) {
      try {
        cb(...args);
      } catch (err) {
        // A misbehaving listener should not halt the render loop.
        console.error(`[EventEmitter] listener for "${name}" threw:`, err);
      }
    }
    return this;
  }

  /** Drop every listener — used on teardown. */
  destroy() {
    this._listeners.clear();
  }
}
