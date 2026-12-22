/** Minimal event emitter shared by the game and the input manager. */
export class Emitter {
  #listeners = new Map();

  on(event, listener) {
    if (!this.#listeners.has(event)) this.#listeners.set(event, []);
    this.#listeners.get(event).push(listener);
    return this;
  }

  emit(event, data) {
    for (const listener of this.#listeners.get(event) ?? []) listener(data);
  }
}
