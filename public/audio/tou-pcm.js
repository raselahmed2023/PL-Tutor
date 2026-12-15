// Capture raw, mono signed little-endian PCM in ~50 ms chunks without blocking the UI.
class TouPcm extends AudioWorkletProcessor {
  constructor() {
    super();
    this.buffer = new ArrayBuffer(2 * Math.round(sampleRate / 20));
    this.view = new DataView(this.buffer);
    this.offset = 0;
  }
  process(inputs) {
    const samples = inputs[0]?.[0];
    if (!samples) return true;
    for (const value of samples) {
      this.view.setInt16(this.offset, Math.round(Math.max(-1, Math.min(1, value)) * 32767), true);
      this.offset += 2;
      if (this.offset === this.buffer.byteLength) {
        this.port.postMessage(this.buffer);
        this.offset = 0;
      }
    }
    return true;
  }
}

registerProcessor("tou-pcm", TouPcm);
