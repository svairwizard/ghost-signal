const { test } = require('node:test');
const assert = require('node:assert/strict');
const { buildShape, pointStride } = require('./geometry');

const [torus, sphere, wave] = [0, 1, 2].map(buildShape);
const near = (a, b) => assert.ok(Math.abs(a - b) < 1e-5, `${a} != ${b}`);

test('all shapes have matching buffers and unit normals', () => {
  for (const shape of [torus, sphere, wave]) {
    assert.equal(shape.length, 144 * 88 * pointStride);
    for (let i = 0; i < shape.length; i += pointStride) {
      near(Math.hypot(shape[i + 3], shape[i + 4], shape[i + 5]), 1);
    }
  }
});

test('torus points lie on the tube', () => {
  for (let i = 0; i < torus.length; i += pointStride) {
    const radius = Math.hypot(torus[i], torus[i + 1]);
    near(Math.hypot(radius - 1.21, torus[i + 2]), 0.52);
  }
});

test('sphere normals point outwards', () => {
  for (let i = 0; i < sphere.length; i += pointStride) {
    for (let axis = 0; axis < 3; axis++) {
      near(sphere[i + axis], 1.43 * sphere[i + axis + 3]);
    }
  }
});

test('wave starts as a flat grid facing the camera', () => {
  for (let i = 0; i < wave.length; i += pointStride) {
    assert.equal(wave[i + 2], 0);
    assert.equal(wave[i + 5], 1);
  }
});
