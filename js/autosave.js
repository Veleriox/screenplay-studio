export class Autosave {
  constructor(saveFn, statusCallback, delay = 700) {
    this.saveFn = saveFn;
    this.statusCallback = statusCallback;
    this.delay = delay;
    this.timer = null;
    this.pending = false;
  }

  schedule() {
    this.pending = true;
    this.statusCallback("Saving...", "saving");
    clearTimeout(this.timer);
    this.timer = setTimeout(() => this.flush(), this.delay);
  }

  async flush() {
    if (!this.pending) return;
    clearTimeout(this.timer);
    this.pending = false;
    try {
      await this.saveFn();
      this.statusCallback(navigator.onLine ? "Saved" : "Offline", navigator.onLine ? "saved" : "offline");
    } catch (error) {
      this.statusCallback("Save failed", "failed");
      this.pending = true;
      setTimeout(() => this.retry(), 4000);
    }
  }

  retry() {
    if (navigator.onLine) this.flush();
  }

  cancelPending() {
    clearTimeout(this.timer);
  }
}
