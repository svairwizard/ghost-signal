'use strict';

const Geometry = (() => {
  const tau = Math.PI * 2;
  const samplesAround = 144;
  const samplesAcross = 88;
  const sampleCount = samplesAround * samplesAcross;
  const pointStride = 6; // x, y, z, nx, ny, nz

  function buildShape(mode) {
    const result = new Float32Array(sampleCount * pointStride);
    let offset = 0;
    for (let row = 0; row < samplesAcross; row++) {
      const v = row / (samplesAcross - 1);
      for (let column = 0; column < samplesAround; column++) {
        const u = column / samplesAround;
        const phi = u * tau;
        if (mode === 0) {
          const theta = row * tau / samplesAcross;
          const radius = 1.21 + .52 * Math.cos(theta);
          result[offset] = radius * Math.cos(phi);
          result[offset + 1] = radius * Math.sin(phi);
          result[offset + 2] = .52 * Math.sin(theta);
          result[offset + 3] = Math.cos(theta) * Math.cos(phi);
          result[offset + 4] = Math.cos(theta) * Math.sin(phi);
          result[offset + 5] = Math.sin(theta);
        } else if (mode === 1) {
          const theta = v * Math.PI;
          const x = Math.sin(theta) * Math.cos(phi);
          const y = Math.cos(theta);
          const z = Math.sin(theta) * Math.sin(phi);
          result[offset] = x * 1.43;
          result[offset + 1] = y * 1.43;
          result[offset + 2] = z * 1.43;
          result[offset + 3] = x;
          result[offset + 4] = y;
          result[offset + 5] = z;
        } else {
          result[offset] = (u * 2 - 1) * 1.85;
          result[offset + 1] = (v * 2 - 1) * 1.23;
          result[offset + 5] = 1;
        }
        offset += pointStride;
      }
    }
    return result;
  }

  return { tau, pointStride, buildShape };
})();

if (typeof module !== 'undefined') module.exports = Geometry;
