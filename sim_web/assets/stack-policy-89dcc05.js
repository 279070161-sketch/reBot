// Source: https://github.com/Yang-Ci/reBot_RS_Sim/tree/89dcc05/web_mujoco/src
// Entry points: grasp-demo.js and simulation-clock.js.
/* The MIT License

Copyright © 2010-2024 three.js authors

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in
all copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN
THE SOFTWARE. */

// ../rebotarm_mujoco_rs/rebotarm_mujoco_rs/control_config.json
var control_config_default = {
  schemaVersion: 1,
  units: { length: "m", angle: "rad", time: "s", torque: "N*m", force: "N" },
  jointLimits: [[-2.8, 2.8], [0, 3.14], [0, 3.14], [-1.57, 1.57], [-1.57, 1.57], [-3.14, 3.14]],
  arm: { kp: [80, 100, 100, 35, 25, 18], kd: [8, 10, 10, 4, 3, 2.5], tauLimit: [36, 36, 36, 14, 14, 14] },
  gripperProfiles: {
    web: { kp: 300, kd: 40, tauLimit: 150 },
    ros: { kp: 1800, kd: 18, tauLimit: 64 },
    cooperation: { kp: 1800, kd: 18, tauLimit: 12, closingRate: 0.04, openingRate: 0.08, preload: 2, maxPreload: 4, preloadRampSeconds: 0.5, preloadWidth: 6e-3 }
  },
  gripper: { simulationOpen: 0.05, rosVisualOpen: 0.05, motorOpenRad: 5 },
  cooperation: { maxVelocity: 0.8, maxAcceleration: 2, pathSampleRadians: 0.025 }
};

// src/control-config.js
var CONTROL_CONFIG = control_config_default;

// src/kinematics.js
var ARM_JOINTS = [
  { name: "joint1", label: "J1", min: -2.8, max: 2.8, home: 0, unit: "rad", color: "#5ee0ff", column: "left" },
  { name: "joint2", label: "J2", min: 0, max: 3.14, home: 0, unit: "rad", color: "#8fd7c1", column: "left" },
  { name: "joint3", label: "J3", min: 0, max: 3.14, home: 0, unit: "rad", color: "#f5d76e", column: "left" },
  { name: "joint4", label: "J4", min: -1.57, max: 1.57, home: 0, unit: "rad", color: "#ff9f5a", column: "right" },
  { name: "joint5", label: "J5", min: -1.57, max: 1.57, home: 0, unit: "rad", color: "#ff7ab6", column: "right" },
  { name: "joint6", label: "J6", min: -3.14, max: 3.14, home: 0, unit: "rad", color: "#7aa2ff", column: "right" }
].map((joint, index) => ({ ...joint, min: CONTROL_CONFIG.jointLimits[index][0], max: CONTROL_CONFIG.jointLimits[index][1] }));
function homePose(joints) {
  const pose = {};
  joints.all.forEach((joint) => {
    pose[joint.name] = joint.home;
  });
  return pose;
}

// node_modules/three/src/math/MathUtils.js
var DEG2RAD = Math.PI / 180;
var RAD2DEG = 180 / Math.PI;
function clamp(value, min, max) {
  return Math.max(min, Math.min(max, value));
}

// node_modules/three/src/math/Quaternion.js
var Quaternion = class {
  constructor(x = 0, y = 0, z = 0, w = 1) {
    this.isQuaternion = true;
    this._x = x;
    this._y = y;
    this._z = z;
    this._w = w;
  }
  static slerpFlat(dst, dstOffset, src0, srcOffset0, src1, srcOffset1, t) {
    let x0 = src0[srcOffset0 + 0], y0 = src0[srcOffset0 + 1], z0 = src0[srcOffset0 + 2], w0 = src0[srcOffset0 + 3];
    const x1 = src1[srcOffset1 + 0], y1 = src1[srcOffset1 + 1], z1 = src1[srcOffset1 + 2], w1 = src1[srcOffset1 + 3];
    if (t === 0) {
      dst[dstOffset + 0] = x0;
      dst[dstOffset + 1] = y0;
      dst[dstOffset + 2] = z0;
      dst[dstOffset + 3] = w0;
      return;
    }
    if (t === 1) {
      dst[dstOffset + 0] = x1;
      dst[dstOffset + 1] = y1;
      dst[dstOffset + 2] = z1;
      dst[dstOffset + 3] = w1;
      return;
    }
    if (w0 !== w1 || x0 !== x1 || y0 !== y1 || z0 !== z1) {
      let s = 1 - t;
      const cos = x0 * x1 + y0 * y1 + z0 * z1 + w0 * w1, dir = cos >= 0 ? 1 : -1, sqrSin = 1 - cos * cos;
      if (sqrSin > Number.EPSILON) {
        const sin = Math.sqrt(sqrSin), len = Math.atan2(sin, cos * dir);
        s = Math.sin(s * len) / sin;
        t = Math.sin(t * len) / sin;
      }
      const tDir = t * dir;
      x0 = x0 * s + x1 * tDir;
      y0 = y0 * s + y1 * tDir;
      z0 = z0 * s + z1 * tDir;
      w0 = w0 * s + w1 * tDir;
      if (s === 1 - t) {
        const f = 1 / Math.sqrt(x0 * x0 + y0 * y0 + z0 * z0 + w0 * w0);
        x0 *= f;
        y0 *= f;
        z0 *= f;
        w0 *= f;
      }
    }
    dst[dstOffset] = x0;
    dst[dstOffset + 1] = y0;
    dst[dstOffset + 2] = z0;
    dst[dstOffset + 3] = w0;
  }
  static multiplyQuaternionsFlat(dst, dstOffset, src0, srcOffset0, src1, srcOffset1) {
    const x0 = src0[srcOffset0];
    const y0 = src0[srcOffset0 + 1];
    const z0 = src0[srcOffset0 + 2];
    const w0 = src0[srcOffset0 + 3];
    const x1 = src1[srcOffset1];
    const y1 = src1[srcOffset1 + 1];
    const z1 = src1[srcOffset1 + 2];
    const w1 = src1[srcOffset1 + 3];
    dst[dstOffset] = x0 * w1 + w0 * x1 + y0 * z1 - z0 * y1;
    dst[dstOffset + 1] = y0 * w1 + w0 * y1 + z0 * x1 - x0 * z1;
    dst[dstOffset + 2] = z0 * w1 + w0 * z1 + x0 * y1 - y0 * x1;
    dst[dstOffset + 3] = w0 * w1 - x0 * x1 - y0 * y1 - z0 * z1;
    return dst;
  }
  get x() {
    return this._x;
  }
  set x(value) {
    this._x = value;
    this._onChangeCallback();
  }
  get y() {
    return this._y;
  }
  set y(value) {
    this._y = value;
    this._onChangeCallback();
  }
  get z() {
    return this._z;
  }
  set z(value) {
    this._z = value;
    this._onChangeCallback();
  }
  get w() {
    return this._w;
  }
  set w(value) {
    this._w = value;
    this._onChangeCallback();
  }
  set(x, y, z, w) {
    this._x = x;
    this._y = y;
    this._z = z;
    this._w = w;
    this._onChangeCallback();
    return this;
  }
  clone() {
    return new this.constructor(this._x, this._y, this._z, this._w);
  }
  copy(quaternion) {
    this._x = quaternion.x;
    this._y = quaternion.y;
    this._z = quaternion.z;
    this._w = quaternion.w;
    this._onChangeCallback();
    return this;
  }
  setFromEuler(euler, update = true) {
    const x = euler._x, y = euler._y, z = euler._z, order = euler._order;
    const cos = Math.cos;
    const sin = Math.sin;
    const c1 = cos(x / 2);
    const c2 = cos(y / 2);
    const c3 = cos(z / 2);
    const s1 = sin(x / 2);
    const s2 = sin(y / 2);
    const s3 = sin(z / 2);
    switch (order) {
      case "XYZ":
        this._x = s1 * c2 * c3 + c1 * s2 * s3;
        this._y = c1 * s2 * c3 - s1 * c2 * s3;
        this._z = c1 * c2 * s3 + s1 * s2 * c3;
        this._w = c1 * c2 * c3 - s1 * s2 * s3;
        break;
      case "YXZ":
        this._x = s1 * c2 * c3 + c1 * s2 * s3;
        this._y = c1 * s2 * c3 - s1 * c2 * s3;
        this._z = c1 * c2 * s3 - s1 * s2 * c3;
        this._w = c1 * c2 * c3 + s1 * s2 * s3;
        break;
      case "ZXY":
        this._x = s1 * c2 * c3 - c1 * s2 * s3;
        this._y = c1 * s2 * c3 + s1 * c2 * s3;
        this._z = c1 * c2 * s3 + s1 * s2 * c3;
        this._w = c1 * c2 * c3 - s1 * s2 * s3;
        break;
      case "ZYX":
        this._x = s1 * c2 * c3 - c1 * s2 * s3;
        this._y = c1 * s2 * c3 + s1 * c2 * s3;
        this._z = c1 * c2 * s3 - s1 * s2 * c3;
        this._w = c1 * c2 * c3 + s1 * s2 * s3;
        break;
      case "YZX":
        this._x = s1 * c2 * c3 + c1 * s2 * s3;
        this._y = c1 * s2 * c3 + s1 * c2 * s3;
        this._z = c1 * c2 * s3 - s1 * s2 * c3;
        this._w = c1 * c2 * c3 - s1 * s2 * s3;
        break;
      case "XZY":
        this._x = s1 * c2 * c3 - c1 * s2 * s3;
        this._y = c1 * s2 * c3 - s1 * c2 * s3;
        this._z = c1 * c2 * s3 + s1 * s2 * c3;
        this._w = c1 * c2 * c3 + s1 * s2 * s3;
        break;
      default:
        console.warn("THREE.Quaternion: .setFromEuler() encountered an unknown order: " + order);
    }
    if (update === true) this._onChangeCallback();
    return this;
  }
  setFromAxisAngle(axis, angle) {
    const halfAngle = angle / 2, s = Math.sin(halfAngle);
    this._x = axis.x * s;
    this._y = axis.y * s;
    this._z = axis.z * s;
    this._w = Math.cos(halfAngle);
    this._onChangeCallback();
    return this;
  }
  setFromRotationMatrix(m) {
    const te = m.elements, m11 = te[0], m12 = te[4], m13 = te[8], m21 = te[1], m22 = te[5], m23 = te[9], m31 = te[2], m32 = te[6], m33 = te[10], trace = m11 + m22 + m33;
    if (trace > 0) {
      const s = 0.5 / Math.sqrt(trace + 1);
      this._w = 0.25 / s;
      this._x = (m32 - m23) * s;
      this._y = (m13 - m31) * s;
      this._z = (m21 - m12) * s;
    } else if (m11 > m22 && m11 > m33) {
      const s = 2 * Math.sqrt(1 + m11 - m22 - m33);
      this._w = (m32 - m23) / s;
      this._x = 0.25 * s;
      this._y = (m12 + m21) / s;
      this._z = (m13 + m31) / s;
    } else if (m22 > m33) {
      const s = 2 * Math.sqrt(1 + m22 - m11 - m33);
      this._w = (m13 - m31) / s;
      this._x = (m12 + m21) / s;
      this._y = 0.25 * s;
      this._z = (m23 + m32) / s;
    } else {
      const s = 2 * Math.sqrt(1 + m33 - m11 - m22);
      this._w = (m21 - m12) / s;
      this._x = (m13 + m31) / s;
      this._y = (m23 + m32) / s;
      this._z = 0.25 * s;
    }
    this._onChangeCallback();
    return this;
  }
  setFromUnitVectors(vFrom, vTo) {
    let r = vFrom.dot(vTo) + 1;
    if (r < Number.EPSILON) {
      r = 0;
      if (Math.abs(vFrom.x) > Math.abs(vFrom.z)) {
        this._x = -vFrom.y;
        this._y = vFrom.x;
        this._z = 0;
        this._w = r;
      } else {
        this._x = 0;
        this._y = -vFrom.z;
        this._z = vFrom.y;
        this._w = r;
      }
    } else {
      this._x = vFrom.y * vTo.z - vFrom.z * vTo.y;
      this._y = vFrom.z * vTo.x - vFrom.x * vTo.z;
      this._z = vFrom.x * vTo.y - vFrom.y * vTo.x;
      this._w = r;
    }
    return this.normalize();
  }
  angleTo(q) {
    return 2 * Math.acos(Math.abs(clamp(this.dot(q), -1, 1)));
  }
  rotateTowards(q, step) {
    const angle = this.angleTo(q);
    if (angle === 0) return this;
    const t = Math.min(1, step / angle);
    this.slerp(q, t);
    return this;
  }
  identity() {
    return this.set(0, 0, 0, 1);
  }
  invert() {
    return this.conjugate();
  }
  conjugate() {
    this._x *= -1;
    this._y *= -1;
    this._z *= -1;
    this._onChangeCallback();
    return this;
  }
  dot(v) {
    return this._x * v._x + this._y * v._y + this._z * v._z + this._w * v._w;
  }
  lengthSq() {
    return this._x * this._x + this._y * this._y + this._z * this._z + this._w * this._w;
  }
  length() {
    return Math.sqrt(this._x * this._x + this._y * this._y + this._z * this._z + this._w * this._w);
  }
  normalize() {
    let l = this.length();
    if (l === 0) {
      this._x = 0;
      this._y = 0;
      this._z = 0;
      this._w = 1;
    } else {
      l = 1 / l;
      this._x = this._x * l;
      this._y = this._y * l;
      this._z = this._z * l;
      this._w = this._w * l;
    }
    this._onChangeCallback();
    return this;
  }
  multiply(q) {
    return this.multiplyQuaternions(this, q);
  }
  premultiply(q) {
    return this.multiplyQuaternions(q, this);
  }
  multiplyQuaternions(a, b) {
    const qax = a._x, qay = a._y, qaz = a._z, qaw = a._w;
    const qbx = b._x, qby = b._y, qbz = b._z, qbw = b._w;
    this._x = qax * qbw + qaw * qbx + qay * qbz - qaz * qby;
    this._y = qay * qbw + qaw * qby + qaz * qbx - qax * qbz;
    this._z = qaz * qbw + qaw * qbz + qax * qby - qay * qbx;
    this._w = qaw * qbw - qax * qbx - qay * qby - qaz * qbz;
    this._onChangeCallback();
    return this;
  }
  slerp(qb, t) {
    if (t === 0) return this;
    if (t === 1) return this.copy(qb);
    const x = this._x, y = this._y, z = this._z, w = this._w;
    let cosHalfTheta = w * qb._w + x * qb._x + y * qb._y + z * qb._z;
    if (cosHalfTheta < 0) {
      this._w = -qb._w;
      this._x = -qb._x;
      this._y = -qb._y;
      this._z = -qb._z;
      cosHalfTheta = -cosHalfTheta;
    } else {
      this.copy(qb);
    }
    if (cosHalfTheta >= 1) {
      this._w = w;
      this._x = x;
      this._y = y;
      this._z = z;
      return this;
    }
    const sqrSinHalfTheta = 1 - cosHalfTheta * cosHalfTheta;
    if (sqrSinHalfTheta <= Number.EPSILON) {
      const s = 1 - t;
      this._w = s * w + t * this._w;
      this._x = s * x + t * this._x;
      this._y = s * y + t * this._y;
      this._z = s * z + t * this._z;
      this.normalize();
      return this;
    }
    const sinHalfTheta = Math.sqrt(sqrSinHalfTheta);
    const halfTheta = Math.atan2(sinHalfTheta, cosHalfTheta);
    const ratioA = Math.sin((1 - t) * halfTheta) / sinHalfTheta, ratioB = Math.sin(t * halfTheta) / sinHalfTheta;
    this._w = w * ratioA + this._w * ratioB;
    this._x = x * ratioA + this._x * ratioB;
    this._y = y * ratioA + this._y * ratioB;
    this._z = z * ratioA + this._z * ratioB;
    this._onChangeCallback();
    return this;
  }
  slerpQuaternions(qa, qb, t) {
    return this.copy(qa).slerp(qb, t);
  }
  random() {
    const theta1 = 2 * Math.PI * Math.random();
    const theta2 = 2 * Math.PI * Math.random();
    const x0 = Math.random();
    const r1 = Math.sqrt(1 - x0);
    const r2 = Math.sqrt(x0);
    return this.set(
      r1 * Math.sin(theta1),
      r1 * Math.cos(theta1),
      r2 * Math.sin(theta2),
      r2 * Math.cos(theta2)
    );
  }
  equals(quaternion) {
    return quaternion._x === this._x && quaternion._y === this._y && quaternion._z === this._z && quaternion._w === this._w;
  }
  fromArray(array, offset = 0) {
    this._x = array[offset];
    this._y = array[offset + 1];
    this._z = array[offset + 2];
    this._w = array[offset + 3];
    this._onChangeCallback();
    return this;
  }
  toArray(array = [], offset = 0) {
    array[offset] = this._x;
    array[offset + 1] = this._y;
    array[offset + 2] = this._z;
    array[offset + 3] = this._w;
    return array;
  }
  fromBufferAttribute(attribute, index) {
    this._x = attribute.getX(index);
    this._y = attribute.getY(index);
    this._z = attribute.getZ(index);
    this._w = attribute.getW(index);
    this._onChangeCallback();
    return this;
  }
  toJSON() {
    return this.toArray();
  }
  _onChange(callback) {
    this._onChangeCallback = callback;
    return this;
  }
  _onChangeCallback() {
  }
  *[Symbol.iterator]() {
    yield this._x;
    yield this._y;
    yield this._z;
    yield this._w;
  }
};

// node_modules/three/src/math/Vector3.js
var Vector3 = class _Vector3 {
  constructor(x = 0, y = 0, z = 0) {
    _Vector3.prototype.isVector3 = true;
    this.x = x;
    this.y = y;
    this.z = z;
  }
  set(x, y, z) {
    if (z === void 0) z = this.z;
    this.x = x;
    this.y = y;
    this.z = z;
    return this;
  }
  setScalar(scalar) {
    this.x = scalar;
    this.y = scalar;
    this.z = scalar;
    return this;
  }
  setX(x) {
    this.x = x;
    return this;
  }
  setY(y) {
    this.y = y;
    return this;
  }
  setZ(z) {
    this.z = z;
    return this;
  }
  setComponent(index, value) {
    switch (index) {
      case 0:
        this.x = value;
        break;
      case 1:
        this.y = value;
        break;
      case 2:
        this.z = value;
        break;
      default:
        throw new Error("index is out of range: " + index);
    }
    return this;
  }
  getComponent(index) {
    switch (index) {
      case 0:
        return this.x;
      case 1:
        return this.y;
      case 2:
        return this.z;
      default:
        throw new Error("index is out of range: " + index);
    }
  }
  clone() {
    return new this.constructor(this.x, this.y, this.z);
  }
  copy(v) {
    this.x = v.x;
    this.y = v.y;
    this.z = v.z;
    return this;
  }
  add(v) {
    this.x += v.x;
    this.y += v.y;
    this.z += v.z;
    return this;
  }
  addScalar(s) {
    this.x += s;
    this.y += s;
    this.z += s;
    return this;
  }
  addVectors(a, b) {
    this.x = a.x + b.x;
    this.y = a.y + b.y;
    this.z = a.z + b.z;
    return this;
  }
  addScaledVector(v, s) {
    this.x += v.x * s;
    this.y += v.y * s;
    this.z += v.z * s;
    return this;
  }
  sub(v) {
    this.x -= v.x;
    this.y -= v.y;
    this.z -= v.z;
    return this;
  }
  subScalar(s) {
    this.x -= s;
    this.y -= s;
    this.z -= s;
    return this;
  }
  subVectors(a, b) {
    this.x = a.x - b.x;
    this.y = a.y - b.y;
    this.z = a.z - b.z;
    return this;
  }
  multiply(v) {
    this.x *= v.x;
    this.y *= v.y;
    this.z *= v.z;
    return this;
  }
  multiplyScalar(scalar) {
    this.x *= scalar;
    this.y *= scalar;
    this.z *= scalar;
    return this;
  }
  multiplyVectors(a, b) {
    this.x = a.x * b.x;
    this.y = a.y * b.y;
    this.z = a.z * b.z;
    return this;
  }
  applyEuler(euler) {
    return this.applyQuaternion(_quaternion.setFromEuler(euler));
  }
  applyAxisAngle(axis, angle) {
    return this.applyQuaternion(_quaternion.setFromAxisAngle(axis, angle));
  }
  applyMatrix3(m) {
    const x = this.x, y = this.y, z = this.z;
    const e = m.elements;
    this.x = e[0] * x + e[3] * y + e[6] * z;
    this.y = e[1] * x + e[4] * y + e[7] * z;
    this.z = e[2] * x + e[5] * y + e[8] * z;
    return this;
  }
  applyNormalMatrix(m) {
    return this.applyMatrix3(m).normalize();
  }
  applyMatrix4(m) {
    const x = this.x, y = this.y, z = this.z;
    const e = m.elements;
    const w = 1 / (e[3] * x + e[7] * y + e[11] * z + e[15]);
    this.x = (e[0] * x + e[4] * y + e[8] * z + e[12]) * w;
    this.y = (e[1] * x + e[5] * y + e[9] * z + e[13]) * w;
    this.z = (e[2] * x + e[6] * y + e[10] * z + e[14]) * w;
    return this;
  }
  applyQuaternion(q) {
    const vx = this.x, vy = this.y, vz = this.z;
    const qx = q.x, qy = q.y, qz = q.z, qw = q.w;
    const tx = 2 * (qy * vz - qz * vy);
    const ty = 2 * (qz * vx - qx * vz);
    const tz = 2 * (qx * vy - qy * vx);
    this.x = vx + qw * tx + qy * tz - qz * ty;
    this.y = vy + qw * ty + qz * tx - qx * tz;
    this.z = vz + qw * tz + qx * ty - qy * tx;
    return this;
  }
  project(camera) {
    return this.applyMatrix4(camera.matrixWorldInverse).applyMatrix4(camera.projectionMatrix);
  }
  unproject(camera) {
    return this.applyMatrix4(camera.projectionMatrixInverse).applyMatrix4(camera.matrixWorld);
  }
  transformDirection(m) {
    const x = this.x, y = this.y, z = this.z;
    const e = m.elements;
    this.x = e[0] * x + e[4] * y + e[8] * z;
    this.y = e[1] * x + e[5] * y + e[9] * z;
    this.z = e[2] * x + e[6] * y + e[10] * z;
    return this.normalize();
  }
  divide(v) {
    this.x /= v.x;
    this.y /= v.y;
    this.z /= v.z;
    return this;
  }
  divideScalar(scalar) {
    return this.multiplyScalar(1 / scalar);
  }
  min(v) {
    this.x = Math.min(this.x, v.x);
    this.y = Math.min(this.y, v.y);
    this.z = Math.min(this.z, v.z);
    return this;
  }
  max(v) {
    this.x = Math.max(this.x, v.x);
    this.y = Math.max(this.y, v.y);
    this.z = Math.max(this.z, v.z);
    return this;
  }
  clamp(min, max) {
    this.x = Math.max(min.x, Math.min(max.x, this.x));
    this.y = Math.max(min.y, Math.min(max.y, this.y));
    this.z = Math.max(min.z, Math.min(max.z, this.z));
    return this;
  }
  clampScalar(minVal, maxVal) {
    this.x = Math.max(minVal, Math.min(maxVal, this.x));
    this.y = Math.max(minVal, Math.min(maxVal, this.y));
    this.z = Math.max(minVal, Math.min(maxVal, this.z));
    return this;
  }
  clampLength(min, max) {
    const length = this.length();
    return this.divideScalar(length || 1).multiplyScalar(Math.max(min, Math.min(max, length)));
  }
  floor() {
    this.x = Math.floor(this.x);
    this.y = Math.floor(this.y);
    this.z = Math.floor(this.z);
    return this;
  }
  ceil() {
    this.x = Math.ceil(this.x);
    this.y = Math.ceil(this.y);
    this.z = Math.ceil(this.z);
    return this;
  }
  round() {
    this.x = Math.round(this.x);
    this.y = Math.round(this.y);
    this.z = Math.round(this.z);
    return this;
  }
  roundToZero() {
    this.x = Math.trunc(this.x);
    this.y = Math.trunc(this.y);
    this.z = Math.trunc(this.z);
    return this;
  }
  negate() {
    this.x = -this.x;
    this.y = -this.y;
    this.z = -this.z;
    return this;
  }
  dot(v) {
    return this.x * v.x + this.y * v.y + this.z * v.z;
  }
  // TODO lengthSquared?
  lengthSq() {
    return this.x * this.x + this.y * this.y + this.z * this.z;
  }
  length() {
    return Math.sqrt(this.x * this.x + this.y * this.y + this.z * this.z);
  }
  manhattanLength() {
    return Math.abs(this.x) + Math.abs(this.y) + Math.abs(this.z);
  }
  normalize() {
    return this.divideScalar(this.length() || 1);
  }
  setLength(length) {
    return this.normalize().multiplyScalar(length);
  }
  lerp(v, alpha) {
    this.x += (v.x - this.x) * alpha;
    this.y += (v.y - this.y) * alpha;
    this.z += (v.z - this.z) * alpha;
    return this;
  }
  lerpVectors(v1, v2, alpha) {
    this.x = v1.x + (v2.x - v1.x) * alpha;
    this.y = v1.y + (v2.y - v1.y) * alpha;
    this.z = v1.z + (v2.z - v1.z) * alpha;
    return this;
  }
  cross(v) {
    return this.crossVectors(this, v);
  }
  crossVectors(a, b) {
    const ax = a.x, ay = a.y, az = a.z;
    const bx = b.x, by = b.y, bz = b.z;
    this.x = ay * bz - az * by;
    this.y = az * bx - ax * bz;
    this.z = ax * by - ay * bx;
    return this;
  }
  projectOnVector(v) {
    const denominator = v.lengthSq();
    if (denominator === 0) return this.set(0, 0, 0);
    const scalar = v.dot(this) / denominator;
    return this.copy(v).multiplyScalar(scalar);
  }
  projectOnPlane(planeNormal) {
    _vector.copy(this).projectOnVector(planeNormal);
    return this.sub(_vector);
  }
  reflect(normal) {
    return this.sub(_vector.copy(normal).multiplyScalar(2 * this.dot(normal)));
  }
  angleTo(v) {
    const denominator = Math.sqrt(this.lengthSq() * v.lengthSq());
    if (denominator === 0) return Math.PI / 2;
    const theta = this.dot(v) / denominator;
    return Math.acos(clamp(theta, -1, 1));
  }
  distanceTo(v) {
    return Math.sqrt(this.distanceToSquared(v));
  }
  distanceToSquared(v) {
    const dx = this.x - v.x, dy = this.y - v.y, dz = this.z - v.z;
    return dx * dx + dy * dy + dz * dz;
  }
  manhattanDistanceTo(v) {
    return Math.abs(this.x - v.x) + Math.abs(this.y - v.y) + Math.abs(this.z - v.z);
  }
  setFromSpherical(s) {
    return this.setFromSphericalCoords(s.radius, s.phi, s.theta);
  }
  setFromSphericalCoords(radius, phi, theta) {
    const sinPhiRadius = Math.sin(phi) * radius;
    this.x = sinPhiRadius * Math.sin(theta);
    this.y = Math.cos(phi) * radius;
    this.z = sinPhiRadius * Math.cos(theta);
    return this;
  }
  setFromCylindrical(c) {
    return this.setFromCylindricalCoords(c.radius, c.theta, c.y);
  }
  setFromCylindricalCoords(radius, theta, y) {
    this.x = radius * Math.sin(theta);
    this.y = y;
    this.z = radius * Math.cos(theta);
    return this;
  }
  setFromMatrixPosition(m) {
    const e = m.elements;
    this.x = e[12];
    this.y = e[13];
    this.z = e[14];
    return this;
  }
  setFromMatrixScale(m) {
    const sx = this.setFromMatrixColumn(m, 0).length();
    const sy = this.setFromMatrixColumn(m, 1).length();
    const sz = this.setFromMatrixColumn(m, 2).length();
    this.x = sx;
    this.y = sy;
    this.z = sz;
    return this;
  }
  setFromMatrixColumn(m, index) {
    return this.fromArray(m.elements, index * 4);
  }
  setFromMatrix3Column(m, index) {
    return this.fromArray(m.elements, index * 3);
  }
  setFromEuler(e) {
    this.x = e._x;
    this.y = e._y;
    this.z = e._z;
    return this;
  }
  setFromColor(c) {
    this.x = c.r;
    this.y = c.g;
    this.z = c.b;
    return this;
  }
  equals(v) {
    return v.x === this.x && v.y === this.y && v.z === this.z;
  }
  fromArray(array, offset = 0) {
    this.x = array[offset];
    this.y = array[offset + 1];
    this.z = array[offset + 2];
    return this;
  }
  toArray(array = [], offset = 0) {
    array[offset] = this.x;
    array[offset + 1] = this.y;
    array[offset + 2] = this.z;
    return array;
  }
  fromBufferAttribute(attribute, index) {
    this.x = attribute.getX(index);
    this.y = attribute.getY(index);
    this.z = attribute.getZ(index);
    return this;
  }
  random() {
    this.x = Math.random();
    this.y = Math.random();
    this.z = Math.random();
    return this;
  }
  randomDirection() {
    const theta = Math.random() * Math.PI * 2;
    const u = Math.random() * 2 - 1;
    const c = Math.sqrt(1 - u * u);
    this.x = c * Math.cos(theta);
    this.y = u;
    this.z = c * Math.sin(theta);
    return this;
  }
  *[Symbol.iterator]() {
    yield this.x;
    yield this.y;
    yield this.z;
  }
};
var _vector = /* @__PURE__ */ new Vector3();
var _quaternion = /* @__PURE__ */ new Quaternion();

// src/motion-safety.js
var motionBlend = (t) => t * t * t * (10 + t * (-15 + 6 * t));

// src/pose-ik.js
var ROTATION_WEIGHT = 0.13;
var clamp2 = (x, a, b) => Math.max(a, Math.min(b, x));
function rotationVector(target, actual) {
  const q = target.clone().multiply(actual.clone().invert()).normalize();
  if (q.w < 0) q.set(-q.x, -q.y, -q.z, -q.w);
  const norm = Math.hypot(q.x, q.y, q.z);
  const scale = norm < 1e-9 ? 2 : 2 * Math.atan2(norm, q.w) / norm;
  return [q.x * scale, q.y * scale, q.z * scale];
}
function solveLinear(matrix, rhs) {
  const rows = matrix.map((row, i) => [...row, rhs[i]]);
  for (let col = 0; col < rhs.length; col++) {
    let pivot = col;
    for (let row = col + 1; row < rhs.length; row++) if (Math.abs(rows[row][col]) > Math.abs(rows[pivot][col])) pivot = row;
    [rows[col], rows[pivot]] = [rows[pivot], rows[col]];
    if (Math.abs(rows[col][col]) < 1e-12) return null;
    const div = rows[col][col];
    for (let i = col; i <= rhs.length; i++) rows[col][i] /= div;
    for (let row = 0; row < rhs.length; row++) if (row !== col) {
      const factor = rows[row][col];
      for (let i = col; i <= rhs.length; i++) rows[row][i] -= factor * rows[col][i];
    }
  }
  return rows.map((row) => row[rhs.length]);
}
function createPosePlanner(mujoco, model, data, joints, bodyId) {
  const scratch = new mujoco.MjData(model);
  const jacp = new mujoco.DoubleBuffer(3 * model.nv), jacr = new mujoco.DoubleBuffer(3 * model.nv);
  const statistics = { solves: 0, iterations: 0, totalMs: 0, maxMs: 0 };
  const arm = ARM_JOINTS.map((joint) => joints.byName[joint.name]);
  function pose() {
    const i = bodyId * 3, q = bodyId * 4;
    return {
      position: new Vector3(...scratch.xpos.subarray(i, i + 3)),
      quaternion: new Quaternion(scratch.xquat[q + 1], scratch.xquat[q + 2], scratch.xquat[q + 3], scratch.xquat[q])
    };
  }
  function apply(angles) {
    for (const joint of arm) scratch.qpos[joint.qposadr] = angles[joint.name];
    mujoco.mj_kinematics(model, scratch);
    mujoco.mj_comPos(model, scratch);
  }
  function solve(position, quaternion, seed) {
    const began = performance.now();
    statistics.solves++;
    const finish = (result) => {
      const ms = performance.now() - began;
      statistics.totalMs += ms;
      statistics.maxMs = Math.max(statistics.maxMs, ms);
      return result;
    };
    scratch.qpos.set(data.qpos);
    const target = new Vector3(...position);
    const seeds = [
      seed,
      { ...seed, joint2: 0.7, joint3: 0.8, joint4: -0.4 },
      { ...seed, joint2: 1.1, joint3: 1.2, joint4: 0.8 }
    ];
    let best = null;
    for (const initial of seeds) {
      let angles = { ...initial };
      for (let iteration = 0; iteration < 180; iteration++) {
        statistics.iterations++;
        apply(angles);
        const current = pose();
        const dp = target.clone().sub(current.position).toArray();
        const dr = rotationVector(quaternion, current.quaternion);
        const positionError = Math.hypot(...dp), rotationError = Math.hypot(...dr);
        const score = positionError + ROTATION_WEIGHT * rotationError;
        if (!best || score < best.score) best = { angles: { ...angles }, positionError, rotationError, score };
        if (positionError < 6e-4 && rotationError < 0.012) return finish(best);
        const error = [...dp, ...dr.map((x) => x * ROTATION_WEIGHT)];
        mujoco.mj_jacBody(model, scratch, jacp, jacr, bodyId);
        const jp = jacp.GetView(), jr = jacr.GetView();
        const columns = arm.map((joint) => {
          const dof = model.jnt_dofadr[joint.id];
          return [
            jp[dof],
            jp[model.nv + dof],
            jp[2 * model.nv + dof],
            jr[dof] * ROTATION_WEIGHT,
            jr[model.nv + dof] * ROTATION_WEIGHT,
            jr[2 * model.nv + dof] * ROTATION_WEIGHT
          ];
        });
        const dot = (a, b) => a.reduce((sum, x, i) => sum + x * b[i], 0);
        const gram = columns.map((a, i) => columns.map((b, j) => dot(a, b) + (i === j ? 15e-6 : 0)));
        const delta = solveLinear(gram, columns.map((column) => dot(column, error)));
        if (!delta) break;
        const gain = Math.min(1, 0.15 / Math.max(...delta.map(Math.abs)));
        arm.forEach((joint, i) => {
          angles[joint.name] = clamp2(angles[joint.name] + delta[i] * gain, joint.min, joint.max);
        });
      }
    }
    return finish(best);
  }
  return { solve, statistics, dispose() {
    jacp.delete();
    jacr.delete();
    scratch.delete();
  } };
}

// src/grasp-descent.js
var FINAL_DESCENT = 0.025;
var SAMPLE_SPACING = 8e-3;
var MAX_POSITION_ERROR = 3e-3;
var MAX_ROTATION_ERROR = 0.06;
var MAX_SAMPLE_JUMP = 0.35;
var MAX_JOINT_SPEED = 1.6;
var VISUAL_PLACEMENT_MARGIN = 8e-3;
var Z_AXIS = new Vector3(0, 0, 1);
var Y_AXIS = new Vector3(0, 1, 0);
var DOWN = new Quaternion().setFromAxisAngle(Y_AXIS, Math.PI / 2);
function graspOrientation(data, bodyId) {
  const [w, x, y, z] = data.xquat.subarray(bodyId * 4, bodyId * 4 + 4);
  return new Quaternion(x, y, z, w);
}
function interpolateAngles(from, to, fraction) {
  return Object.fromEntries(ARM_JOINTS.map(({ name }) => [
    name,
    from[name] + (to[name] - from[name]) * fraction
  ]));
}
function motion(waypoints) {
  const distances = [0];
  for (let index = 1; index < waypoints.length; index++) {
    const travel = Math.max(...ARM_JOINTS.map(({ name }) => Math.abs(waypoints[index][name] - waypoints[index - 1][name])));
    distances.push(distances[index - 1] + travel);
  }
  const total = distances.at(-1);
  const duration = Math.max(0.8, 1.875 * total / MAX_JOINT_SPEED);
  return {
    duration,
    anglesAt(elapsed) {
      if (elapsed >= duration || total === 0) return waypoints.at(-1);
      const position = motionBlend(elapsed / duration) * total;
      const end = distances.findIndex((distance2) => distance2 > position);
      if (end < 0) return waypoints.at(-1);
      const fraction = (position - distances[end - 1]) / (distances[end] - distances[end - 1]);
      return interpolateAngles(waypoints[end - 1], waypoints[end], fraction);
    }
  };
}
function solvePose(planner, position, rotation, seed) {
  const result = planner.solve(position, rotation, seed);
  return result && result.positionError <= MAX_POSITION_ERROR && result.rotationError <= MAX_ROTATION_ERROR ? result.angles : null;
}
function descentPath(planner, start, target, initialOrientation, orientation, startAngles, alignmentSeed = null) {
  const height = start.z - target.z;
  if (height <= FINAL_DESCENT) return null;
  const alignSamples = alignmentSeed ? 1 : Math.ceil((height - FINAL_DESCENT) / SAMPLE_SPACING);
  const descendSamples = Math.ceil(FINAL_DESCENT / SAMPLE_SPACING);
  const waypoints = [startAngles];
  for (let index = 1; index <= alignSamples + descendSamples; index++) {
    const alignment = Math.min(index / alignSamples, 1);
    const descent = Math.max(0, (index - alignSamples) / descendSamples);
    const position = [
      start.x + (target.x - start.x) * alignment,
      start.y + (target.y - start.y) * alignment,
      start.z - (height - FINAL_DESCENT) * alignment - FINAL_DESCENT * descent
    ];
    const rotation = initialOrientation.clone().slerp(orientation, motionBlend(alignment));
    const seed = waypoints.at(-1);
    const jointSpaceAlignment = alignmentSeed && index === 1;
    const angles = solvePose(planner, position, rotation, jointSpaceAlignment ? alignmentSeed : seed);
    if (!angles) return null;
    if (!jointSpaceAlignment && ARM_JOINTS.some(({ name }) => Math.abs(angles[name] - seed[name]) > MAX_SAMPLE_JUMP)) return null;
    waypoints.push(angles);
  }
  return {
    orientation,
    descent: motion(waypoints),
    ascent: motion(waypoints.slice(alignSamples).reverse())
  };
}
function planGraspDescent({ mujoco, model, data, joints, ik, startAngles, object, target, bearing, drop, dropBearing, observation }) {
  const start = ik.tcpPosition();
  const initialOrientation = graspOrientation(data, ik.bodyId);
  let objectYaw = observation?.yaw;
  if (objectYaw === void 0) {
    const matrix = data.xmat.subarray(object.bodyId * 9, object.bodyId * 9 + 9);
    objectYaw = Math.atan2(matrix[3], matrix[0]);
  }
  const period = object.graspYawPeriod;
  const yaw = period ? objectYaw + Math.round((bearing - objectYaw) / period) * period : bearing;
  const radialPitchAxis = new Vector3(-Math.sin(bearing), Math.cos(bearing), 0);
  const bearingChange = new Quaternion().setFromAxisAngle(Z_AXIS, dropBearing - bearing);
  const dropZ = drop.z + target.z - (observation?.position.z ?? data.xpos[object.bodyId * 3 + 2]);
  const planner = createPosePlanner(mujoco, model, data, joints, ik.bodyId);
  try {
    for (const tilt of [0, 10, 20, 25, 30, 35, 40]) {
      const orientation = new Quaternion().setFromAxisAngle(radialPitchAxis, -tilt * Math.PI / 180).multiply(new Quaternion().setFromAxisAngle(Z_AXIS, yaw)).multiply(DOWN);
      const dropOrientation = bearingChange.clone().multiply(orientation);
      const dropAngles = solvePose(planner, [drop.x, drop.y, dropZ], dropOrientation, startAngles);
      if (!dropAngles) continue;
      const dropSeed = solvePose(planner, [drop.x, drop.y, dropZ + FINAL_DESCENT], dropOrientation, dropAngles);
      if (!dropSeed) continue;
      if (observation && period) {
        const margin = VISUAL_PLACEMENT_MARGIN;
        const farther = [
          drop.x + margin * Math.cos(dropBearing),
          drop.y + margin * Math.sin(dropBearing),
          dropZ + FINAL_DESCENT + margin
        ];
        if (!solvePose(planner, farther, dropOrientation, dropSeed)) continue;
      }
      const plan = descentPath(planner, start, target, initialOrientation, orientation, startAngles);
      if (plan) return { ...plan, dropOrientation, dropSeed };
    }
    return null;
  } finally {
    planner.dispose();
  }
}
function planGraspPlacement({ mujoco, model, data, joints, ik, startAngles, object, drop, dropOrientation, dropSeed }) {
  const start = ik.tcpPosition();
  const hand = graspOrientation(data, ik.bodyId);
  const inverseHand = hand.clone().invert();
  const localOffset = new Vector3(object.position.x - start.x, object.position.y - start.y, object.position.z - start.z).applyQuaternion(inverseHand);
  const predictedUp = Z_AXIS.clone().applyQuaternion(graspOrientation(data, object.bodyId)).applyQuaternion(inverseHand).applyQuaternion(dropOrientation);
  const uprightHand = new Quaternion().setFromUnitVectors(predictedUp, Z_AXIS).multiply(dropOrientation);
  const planner = createPosePlanner(mujoco, model, data, joints, ik.bodyId);
  try {
    const nearbyHeadings = [-15, 15, -30, 30].map((degrees) => new Quaternion().setFromAxisAngle(Z_AXIS, degrees * Math.PI / 180).multiply(uprightHand));
    for (const orientation of [uprightHand, dropOrientation, ...nearbyHeadings]) {
      const offset = localOffset.clone().applyQuaternion(orientation);
      const target = { x: drop.x - offset.x, y: drop.y - offset.y, z: drop.z - offset.z };
      for (const seed of [startAngles, dropSeed]) {
        const plan = descentPath(planner, start, target, hand, orientation, startAngles, seed);
        if (plan) return { ...plan, target };
      }
    }
    return null;
  } finally {
    planner.dispose();
  }
}

// src/grasp-reobservation.js
var MAX_GRASP_REOBSERVATION_SHIFT = 0.025;
var MAX_HEIGHT_CHANGE = 6e-3;
var MAX_YAW_CHANGE = 20 * Math.PI / 180;
var MAX_GRASP_FRAME_AGE_MS = 4e3;
function validateGraspReobservation(previous, next, period, requestedAt, nowMs, simulationTime) {
  if (!next || next.source !== "yolo-rgbd" || ![
    next.position?.x,
    next.position?.y,
    next.position?.z,
    next.yaw,
    next.timestamp,
    next.capturedAtMs
  ].every(Number.isFinite) || next.timestamp < requestedAt - 0.05 || next.timestamp <= previous.timestamp || Number.isFinite(simulationTime) && next.timestamp > simulationTime + 2e-3 || nowMs < next.capturedAtMs || nowMs - next.capturedAtMs > MAX_GRASP_FRAME_AGE_MS) return "vision-unreliable";
  if (Math.hypot(next.position.x - previous.position.x, next.position.y - previous.position.y) > MAX_GRASP_REOBSERVATION_SHIFT || Math.abs(next.position.z - previous.position.z) > MAX_HEIGHT_CHANGE) return "vision-moved";
  if (period) {
    const difference = next.yaw - previous.yaw;
    const nearest = difference - Math.round(difference / period) * period;
    if (Math.abs(nearest) > MAX_YAW_CHANGE) return "vision-orientation";
  }
  return null;
}

// src/grasp-demo.js
var VISION_TARGETS = [
  { id: "red", body: "red_cube", labelKey: "vision.red", color: "#ef5260", graspYawPeriod: Math.PI / 2 },
  { id: "blue", body: "blue_block", labelKey: "vision.blue", color: "#45aef2", graspYawPeriod: Math.PI },
  { id: "yellow", body: "yellow_cylinder", labelKey: "vision.yellow", color: "#e6d957", graspYawPeriod: 0 }
];
var STORAGE_ZONES = {
  red: { x: 0.49, y: -0.16, z: 0.1225 },
  blue: { x: 0.49, y: 0, z: 0.119 },
  yellow: { x: 0.49, y: 0.16, z: 0.126 }
};
var STACK_TARGETS = {
  blue: { x: 0.3, y: 0.3, z: 0.119 },
  red: { x: 0.3, y: 0.3, z: 0.1605 },
  yellow: { x: 0.3, y: 0.294, z: 0.209 }
};
var OPEN_WIDTH = 0.046;
var MOVE_TIMEOUT = 4.5;
var GRASP_ROTATION_TOLERANCE = 0.12;
var PLACE_PRESS_DEPTH = 5e-4;
var SUPPORT_SETTLE_TIME = 0.1;
var TOWER_SETTLE_TIME = 0.35;
var DROP_XY_TOLERANCE = 6e-3;
var MAX_PLACEMENT_SPEED = 0.035;
var STACK_RETREAT_CLEARANCE = 0.12;
var STACK_DEPART_OFFSET = { x: -0.05, y: -0.08 };
var STACK_READY_POSE = {
  joint1: 0,
  joint2: 0.5515,
  joint3: 0.2688,
  joint4: 0.3229,
  joint5: 0.0471,
  joint6: 0
};
var GRASP_REST_POSE = {
  joint1: 0,
  joint2: 0.65,
  joint3: 0.45,
  joint4: 0.55,
  joint5: 0,
  joint6: 0
};
var REST_JOINT_SPEED = 1.6;
var PREGRASP_PREPARE_TIMEOUT = 2.4;
var PREGRASP_ALIGN_TIMEOUT = 2.2;
var PREGRASP_JOINT_TOLERANCE = 0.055;
var CAMERA_FACING_POSE = {
  ...STACK_READY_POSE,
  joint4: 0.8
};
var REACTION_CENTER_TIMEOUT = 1.8;
var REACTION_JOINT_TOLERANCE = 0.07;
var REACTION_GRIP_TOLERANCE = 6e-3;
var STACK_CENTER_TIMEOUT = 1.4;
var HAPPY_REACTION = [
  { hold: 0.48, timeout: 1, offset: { joint6: -0.55 } },
  { hold: 0.48, timeout: 1, offset: { joint6: 0.55 } },
  { hold: 0.35, timeout: 0.85, offset: {} },
  { hold: 0.65, timeout: 1.15, offset: { joint5: 0.36 } },
  { hold: 0.4, timeout: 1, offset: {}, grip: 0 },
  { hold: 0.48, timeout: 1.1, offset: {}, grip: OPEN_WIDTH }
];
var SHY_REACTION = [
  { hold: 0.75, timeout: 1.25, offset: { joint2: -0.1, joint3: 0.06, joint5: 0.34 } },
  { hold: 0.75, timeout: 1.25, offset: { joint2: -0.14, joint3: 0.1, joint5: 0.48 } },
  { hold: 0.5, timeout: 1, offset: {} }
];
var STAGE_PROGRESS = {
  idle: 0,
  preparing: 0.025,
  aligning: 0.055,
  centering: 0.04,
  opening: 0.08,
  approach: 0.22,
  reobserving: 0.26,
  "correcting-approach": 0.3,
  descend: 0.38,
  closing: 0.5,
  lift: 0.64,
  transfer: 0.76,
  place: 0.86,
  release: 0.94,
  retreat: 0.97,
  depart: 0.985,
  settling: 0.99,
  returning: 0.995,
  "celebrate-centering": 0.992,
  celebrate: 0.996,
  "shy-centering": 0.992,
  shy: 0.996,
  complete: 1,
  failed: 1
};
function distance(a, b) {
  return Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z);
}
function createGraspDemo({
  mujoco,
  model,
  data,
  joints,
  physics,
  ik,
  workspaceOffset = { x: 0, y: 0 },
  visionTargets = VISION_TARGETS,
  storageZones = STORAGE_ZONES,
  getObserverPosition,
  reobserveGrasp,
  onChange
}) {
  const bodyType = mujoco.mjtObj.mjOBJ_BODY.value;
  const prefix = joints.prefix || "";
  const tableBodyId = mujoco.mj_name2id(model, bodyType, "task_table");
  const fingerBodies = /* @__PURE__ */ new Set([
    mujoco.mj_name2id(model, bodyType, `${prefix}gripper_left`),
    mujoco.mj_name2id(model, bodyType, `${prefix}gripper_right`)
  ]);
  const targets = visionTargets.map((target) => {
    const bodyId = mujoco.mj_name2id(model, bodyType, target.body);
    const jointAddress = model.body_jntadr[bodyId];
    return {
      ...target,
      bodyId,
      dofAddress: model.jnt_dofadr[jointAddress]
    };
  });
  if (targets.some((target) => target.bodyId < 0)) {
    throw new Error("\u6293\u53D6\u6F14\u793A\u7F3A\u5C11\u989C\u8272\u76EE\u6807 body");
  }
  let selectedId = targets[0].id;
  let running = false;
  let stage = "idle";
  let stageStartedAt = 0;
  let lastUpdateAt = 0;
  let ikAngles = {};
  let objectStart = null;
  let pickupObservation = null;
  let observationRequest = null;
  let moveTarget = null;
  let dropTarget = null;
  let mode = "put-away";
  let stackQueue = [];
  let pendingStackId = null;
  let expectedSupportBodyId = tableBodyId;
  let carryOffset = null;
  let supportContactSince = null;
  let reaction = null;
  let reactionSequence = [];
  let reactionStep = -1;
  let reactionCenterPose = null;
  let pendingFailureReason = "";
  let pregraspPose = null;
  let pregraspAlignedPose = null;
  let alignmentJoint1 = null;
  let graspPlan = null;
  let placementPlan = null;
  let returnMotion = null;
  let lastError = 0;
  let message = "";
  function selected() {
    return targets.find((target) => target.id === selectedId) || targets[0];
  }
  function bodyPosition(bodyId) {
    return {
      x: data.xpos[bodyId * 3],
      y: data.xpos[bodyId * 3 + 1],
      z: data.xpos[bodyId * 3 + 2]
    };
  }
  function workspacePoint(point) {
    return {
      ...point,
      x: point.x + (workspaceOffset.x || 0),
      y: point.y + (workspaceOffset.y || 0),
      z: point.z + (workspaceOffset.z || 0)
    };
  }
  function selectedLinearSpeed() {
    const start2 = selected().dofAddress;
    return Math.hypot(data.qvel[start2], data.qvel[start2 + 1], data.qvel[start2 + 2]);
  }
  function snapshot() {
    return {
      running,
      stage,
      progress: STAGE_PROGRESS[stage] ?? 0,
      selectedId,
      error: lastError,
      message,
      mode,
      objectPosition: bodyPosition(selected().bodyId),
      objectStart,
      carryOffset: carryOffset ? { ...carryOffset } : null,
      reaction,
      reactionStep,
      reactionCenterPose: reactionCenterPose ? { ...reactionCenterPose } : null,
      alignmentJoint1
    };
  }
  function notify() {
    onChange?.(snapshot());
  }
  function enter(next, target = null) {
    stage = next;
    stageStartedAt = data.time;
    moveTarget = target;
    lastError = target ? distance(ik.tcpPosition(), target) : 0;
    notify();
  }
  function setSelected(next) {
    if (running || !targets.some((target) => target.id === next)) return false;
    selectedId = next;
    notify();
    return true;
  }
  function currentArmPose() {
    return Object.fromEntries(
      ARM_JOINTS.map((joint) => [joint.name, data.qpos[joints.byName[joint.name].qposadr]])
    );
  }
  function closestJointAngle(desired, current, joint) {
    const candidates = [-1, 0, 1].map((turn) => desired + turn * Math.PI * 2).filter((angle) => angle >= joint.min && angle <= joint.max);
    if (candidates.length) {
      return candidates.reduce(
        (best, angle) => Math.abs(angle - current) < Math.abs(best - current) ? angle : best
      );
    }
    return Math.min(joint.max, Math.max(joint.min, desired));
  }
  function targetJoint1For(point, current) {
    const relativeX = point.x - (workspaceOffset.x || 0);
    const relativeY = point.y - (workspaceOffset.y || 0);
    const desired = -Math.atan2(relativeY, relativeX);
    return closestJointAngle(desired, current, joints.byName.joint1);
  }
  function armPoseReached(pose, tolerance = PREGRASP_JOINT_TOLERANCE) {
    return ARM_JOINTS.every((joint) => {
      const actual = data.qpos[joints.byName[joint.name].qposadr];
      return Math.abs((pose[joint.name] ?? actual) - actual) < tolerance;
    });
  }
  function begin(nextId, nextDropTarget, nextMode = "put-away", observation = null) {
    selectedId = nextId;
    pendingStackId = null;
    mode = nextMode;
    pickupObservation = observation;
    objectStart = observation ? { ...observation.position } : bodyPosition(selected().bodyId);
    dropTarget = nextDropTarget;
    expectedSupportBodyId = nextMode === "stack" && nextId === "red" ? targets.find((target) => target.id === "blue").bodyId : nextMode === "stack" && nextId === "yellow" ? targets.find((target) => target.id === "red").bodyId : tableBodyId;
    carryOffset = null;
    graspPlan = null;
    placementPlan = null;
    returnMotion = null;
    supportContactSince = null;
    reaction = null;
    reactionSequence = [];
    reactionStep = -1;
    reactionCenterPose = null;
    pendingFailureReason = "";
    ikAngles = currentArmPose();
    pregraspPose = null;
    pregraspAlignedPose = null;
    alignmentJoint1 = null;
    if (nextMode === "stack") {
      message = "";
      lastUpdateAt = data.time;
      physics.setTarget("joint7", OPEN_WIDTH);
      enter("opening");
      return;
    }
    pregraspPose = { ...ikAngles };
    alignmentJoint1 = targetJoint1For(objectStart, ikAngles.joint1);
    pregraspAlignedPose = { ...pregraspPose, joint1: alignmentJoint1 };
    message = "";
    lastUpdateAt = data.time;
    physics.setTarget("joint7", OPEN_WIDTH);
    physics.setTargets(pregraspPose);
    enter("preparing");
  }
  function start(next = selectedId, observation = null) {
    if (running || !targets.some((target) => target.id === next)) return false;
    if (observation && (observation.source !== "yolo-rgbd" || !reobserveGrasp || ![
      observation.position?.x,
      observation.position?.y,
      observation.position?.z,
      observation.yaw,
      observation.timestamp,
      observation.capturedAtMs
    ].every(Number.isFinite))) return false;
    setSelected(next);
    running = true;
    stackQueue = [];
    begin(next, workspacePoint(storageZones[next]), "put-away", observation);
    return true;
  }
  function startStack() {
    if (running) return false;
    running = true;
    stackQueue = ["red", "yellow"];
    begin("blue", workspacePoint(STACK_TARGETS.blue), "stack");
    return true;
  }
  function cancel(reason = "cancelled") {
    if (!running && stage === "idle") return false;
    running = false;
    observationRequest?.abort();
    observationRequest = null;
    stage = "idle";
    message = reason;
    lastError = 0;
    moveTarget = null;
    stackQueue = [];
    pendingStackId = null;
    mode = "put-away";
    pickupObservation = null;
    carryOffset = null;
    graspPlan = null;
    placementPlan = null;
    returnMotion = null;
    supportContactSince = null;
    reaction = null;
    reactionSequence = [];
    reactionStep = -1;
    reactionCenterPose = null;
    pendingFailureReason = "";
    pregraspPose = null;
    pregraspAlignedPose = null;
    alignmentJoint1 = null;
    notify();
    return true;
  }
  function fail(reason) {
    if (mode === "stack") {
      pendingFailureReason = reason;
      startReaction("shy");
      return;
    }
    running = false;
    observationRequest?.abort();
    observationRequest = null;
    message = reason;
    physics.setTarget("joint7", OPEN_WIDTH);
    enter("failed");
  }
  function moveStep(dt) {
    const result = ik.servoStep(moveTarget, Math.max(1e-3, Math.min(0.035, dt)), ikAngles);
    if (!result) return false;
    ikAngles = result.angles;
    physics.setTargets(ikAngles);
    lastError = distance(ik.tcpPosition(), moveTarget);
    return lastError < 6e-3;
  }
  function timedOut() {
    return data.time - stageStartedAt > MOVE_TIMEOUT;
  }
  function followGraspPath(path, elapsed) {
    ikAngles = path.anglesAt(elapsed);
    physics.setTargets(ikAngles);
    lastError = distance(ik.tcpPosition(), moveTarget);
  }
  function objectHasSupportContact() {
    const selectedBodyId = selected().bodyId;
    const contacts = data.contact;
    try {
      const count = Math.min(data.ncon, contacts.size());
      for (let index = 0; index < count; index += 1) {
        const contact = contacts.get(index);
        if (!contact) continue;
        try {
          const body1 = model.geom_bodyid[contact.geom1];
          const body2 = model.geom_bodyid[contact.geom2];
          if (body1 === selectedBodyId && body2 === expectedSupportBodyId || body2 === selectedBodyId && body1 === expectedSupportBodyId) return true;
        } finally {
          contact.delete();
        }
      }
    } finally {
      contacts.delete();
    }
    return false;
  }
  function objectHasGripContact(requireBoth = false) {
    const selectedBodyId = selected().bodyId;
    const touchingFingers = /* @__PURE__ */ new Set();
    const contacts = data.contact;
    try {
      const count = Math.min(data.ncon, contacts.size());
      for (let index = 0; index < count; index += 1) {
        const contact = contacts.get(index);
        if (!contact) continue;
        try {
          const body1 = model.geom_bodyid[contact.geom1];
          const body2 = model.geom_bodyid[contact.geom2];
          const other = body1 === selectedBodyId ? body2 : body2 === selectedBodyId ? body1 : -1;
          if (fingerBodies.has(other)) {
            if (!requireBoth) return true;
            touchingFingers.add(other);
            if (touchingFingers.size === 2) return true;
          }
        } finally {
          contact.delete();
        }
      }
    } finally {
      contacts.delete();
    }
    return false;
  }
  function objectIsAtDropTarget() {
    const object = bodyPosition(selected().bodyId);
    const horizontalError = Math.hypot(object.x - dropTarget.x, object.y - dropTarget.y);
    const verticalError = object.z - dropTarget.z;
    return horizontalError < DROP_XY_TOLERANCE && verticalError > -0.018 && verticalError < 0.03;
  }
  function rememberCarryOffset() {
    const object = bodyPosition(selected().bodyId);
    const tcp = ik.tcpPosition();
    carryOffset = {
      x: object.x - tcp.x,
      y: object.y - tcp.y,
      z: object.z - tcp.z
    };
  }
  function gripAlignedDropTarget(z) {
    const object = bodyPosition(selected().bodyId);
    const tcp = ik.tcpPosition();
    return {
      x: tcp.x + dropTarget.x - object.x,
      y: tcp.y + dropTarget.y - object.y,
      z
    };
  }
  function trackObjectOverDropTarget() {
    const object = bodyPosition(selected().bodyId);
    const tcp = ik.tcpPosition();
    moveTarget.x = tcp.x + dropTarget.x - object.x;
    moveTarget.y = tcp.y + dropTarget.y - object.y;
  }
  function verticalRetreatTarget() {
    const tcp = ik.tcpPosition();
    return {
      x: tcp.x,
      y: tcp.y,
      z: dropTarget.z + (mode === "stack" ? STACK_RETREAT_CLEARANCE : 0.11)
    };
  }
  function reactionPose(overrides = {}, relative = false) {
    const base = reactionCenterPose || homePose(joints);
    const pose = {
      ...base,
      joint7: OPEN_WIDTH,
      joint_left: OPEN_WIDTH,
      joint_right: OPEN_WIDTH
    };
    Object.entries(overrides).forEach(([name, value]) => {
      if (!relative) {
        pose[name] = value;
        return;
      }
      const joint = joints.byName[name];
      pose[name] = Math.min(joint.max, Math.max(joint.min, base[name] + value));
    });
    return pose;
  }
  function reactionStepPose(step) {
    const pose = reactionPose(step.offset, true);
    if (Number.isFinite(step.grip)) {
      pose.joint7 = step.grip;
      pose.joint_left = step.grip;
      pose.joint_right = step.grip;
    }
    return pose;
  }
  function cameraFacingPose() {
    const pose = { ...CAMERA_FACING_POSE };
    const observer = getObserverPosition?.();
    if (!Number.isFinite(observer?.x) || !Number.isFinite(observer?.y)) return pose;
    const azimuth = Math.atan2(
      observer.y - (workspaceOffset.y || 0),
      observer.x - (workspaceOffset.x || 0)
    );
    const joint = joints.byName.joint1;
    pose.joint1 = Math.min(joint.max, Math.max(joint.min, -azimuth));
    return pose;
  }
  function reactionPoseReached(pose) {
    const armReached = armPoseReached(pose, REACTION_JOINT_TOLERANCE);
    const gripReached = !Number.isFinite(pose.joint7) || Math.abs(data.qpos[joints.byName.joint7.qposadr] - pose.joint7) < REACTION_GRIP_TOLERANCE;
    return armReached && gripReached;
  }
  function startReaction(nextReaction) {
    reaction = nextReaction;
    reactionSequence = nextReaction === "happy" ? HAPPY_REACTION : SHY_REACTION;
    reactionStep = -1;
    reactionCenterPose = cameraFacingPose();
    physics.setTargets(reactionPose());
    enter(nextReaction === "happy" ? "celebrate-centering" : "shy-centering");
  }
  function startReactionStep(index) {
    reactionStep = index;
    const step = reactionSequence[index];
    physics.setTargets(reactionStepPose(step));
    enter(reaction === "happy" ? "celebrate" : "shy");
  }
  function finishReaction() {
    running = false;
    if (reaction === "happy") {
      message = "stack-complete";
      enter("complete");
    } else {
      message = pendingFailureReason || "stack-failed";
      enter("failed");
    }
  }
  function updateReaction(now, elapsed) {
    if (reactionStep < 0) {
      if (reactionPoseReached(reactionPose()) || elapsed > REACTION_CENTER_TIMEOUT) {
        startReactionStep(0);
      }
      return;
    }
    const step = reactionSequence[reactionStep];
    const targetPose = reactionStepPose(step);
    if (elapsed >= step.hold && reactionPoseReached(targetPose) || elapsed > step.timeout) {
      const next = reactionStep + 1;
      if (next < reactionSequence.length) startReactionStep(next);
      else finishReaction();
    }
  }
  function finishPlacement() {
    if (mode === "stack" && stackQueue.length > 0) {
      pendingStackId = stackQueue.shift();
      physics.setTargets({
        ...STACK_READY_POSE,
        joint7: OPEN_WIDTH,
        joint_left: OPEN_WIDTH,
        joint_right: OPEN_WIDTH
      });
      enter("centering");
    } else {
      if (mode === "stack") startReaction("happy");
      else {
        const from = currentArmPose();
        const travel = Math.max(...ARM_JOINTS.map(({ name }) => Math.abs(GRASP_REST_POSE[name] - from[name])));
        returnMotion = { from, duration: Math.max(1.2, 1.875 * travel / REST_JOINT_SPEED) };
        enter("returning");
      }
    }
  }
  function beginReobservation() {
    const request = new AbortController();
    observationRequest = request;
    const requestedAt = data.time;
    const previous = pickupObservation;
    physics.setTargets(currentArmPose());
    enter("reobserving");
    const timeout = setTimeout(() => {
      if (observationRequest === request && running) fail("vision-unreliable");
    }, 12e3);
    Promise.resolve().then(() => reobserveGrasp(selectedId, request.signal, previous.position)).then((observed) => {
      if (observationRequest !== request || !running) return;
      const reason = request.signal.aborted ? "vision-unreliable" : validateGraspReobservation(previous, observed, selected().graspYawPeriod, requestedAt, performance.now(), data.time);
      if (reason) {
        fail(reason);
        return;
      }
      observationRequest = null;
      pickupObservation = observed;
      objectStart = { ...observed.position };
      ikAngles = currentArmPose();
      enter("correcting-approach", { x: objectStart.x, y: objectStart.y, z: objectStart.z + 0.1 });
    }).catch(() => {
      if (observationRequest === request && running) fail("vision-unreliable");
    }).finally(() => clearTimeout(timeout));
  }
  function beginDescent() {
    const target = { x: objectStart.x, y: objectStart.y, z: objectStart.z + 3e-3 };
    if (selected().graspYawPeriod !== void 0) {
      const bearing = Math.atan2(target.y - (workspaceOffset.y || 0), target.x - (workspaceOffset.x || 0));
      const dropBearing = Math.atan2(dropTarget.y - (workspaceOffset.y || 0), dropTarget.x - (workspaceOffset.x || 0));
      graspPlan = planGraspDescent({
        mujoco,
        model,
        data,
        joints,
        ik,
        startAngles: currentArmPose(),
        object: selected(),
        target,
        bearing,
        drop: dropTarget,
        dropBearing,
        observation: pickupObservation
      });
      if (!graspPlan) {
        fail("grasp-pose-unreachable");
        return;
      }
    }
    enter("descend", target);
  }
  function update() {
    if (!running) return snapshot();
    const now = data.time;
    const dt = Math.max(1e-3, now - lastUpdateAt);
    lastUpdateAt = now;
    const elapsed = now - stageStartedAt;
    if (stage === "preparing") {
      if (armPoseReached(pregraspPose) || elapsed > PREGRASP_PREPARE_TIMEOUT) {
        physics.setTargets(pregraspAlignedPose);
        enter("aligning");
      }
    } else if (stage === "aligning") {
      if (armPoseReached(pregraspAlignedPose) || elapsed > PREGRASP_ALIGN_TIMEOUT) {
        ikAngles = currentArmPose();
        enter("opening");
      }
    } else if (stage === "centering") {
      if (reactionPoseReached(STACK_READY_POSE) || elapsed > STACK_CENTER_TIMEOUT) {
        begin(pendingStackId, workspacePoint(STACK_TARGETS[pendingStackId]), "stack");
      }
    } else if (stage === "opening") {
      const width = data.qpos[joints.byName.joint7.qposadr];
      if (width > OPEN_WIDTH - 6e-3 && elapsed > 0.18 || elapsed > 1.1) {
        if (pickupObservation) {
          const relativeX = objectStart.x - (workspaceOffset.x || 0);
          const relativeY = objectStart.y - (workspaceOffset.y || 0);
          const radius = Math.hypot(relativeX, relativeY);
          const offset = radius > 0 ? Math.min(0.1, radius * 0.35) / radius : 0;
          enter("approach", {
            x: objectStart.x - offset * relativeX,
            y: objectStart.y - offset * relativeY,
            z: objectStart.z + 0.13
          });
        } else enter("approach", { x: objectStart.x, y: objectStart.y, z: objectStart.z + 0.1 });
      }
    } else if (stage === "approach") {
      if (moveStep(dt)) {
        if (pickupObservation) beginReobservation();
        else beginDescent();
      } else if (timedOut()) fail("approach-timeout");
    } else if (stage === "correcting-approach") {
      if (performance.now() - pickupObservation.capturedAtMs > MAX_GRASP_FRAME_AGE_MS) fail("vision-unreliable");
      else if (moveStep(dt)) beginDescent();
      else if (timedOut()) fail("approach-timeout");
    } else if (stage === "descend") {
      let gripReady;
      if (graspPlan) {
        followGraspPath(graspPlan.descent, elapsed);
        gripReady = elapsed >= graspPlan.descent.duration && lastError < 6e-3 && graspOrientation(data, ik.bodyId).angleTo(graspPlan.orientation) < GRASP_ROTATION_TOLERANCE;
      } else {
        const hasNearContact = elapsed > 0.15 && distance(ik.tcpPosition(), moveTarget) < 0.018 && objectHasGripContact();
        gripReady = moveStep(dt) || hasNearContact;
      }
      if (gripReady) {
        physics.setTarget("joint7", 0);
        enter("closing");
      } else if (elapsed > (graspPlan?.descent.duration || 0) + MOVE_TIMEOUT) fail("descend-timeout");
    } else if (stage === "closing") {
      if (elapsed > 0.8) {
        if (graspPlan && !objectHasGripContact(true)) fail("grasp-missed");
        else enter("lift", { x: objectStart.x, y: objectStart.y, z: objectStart.z + 0.13 });
      }
    } else if (stage === "lift") {
      if (graspPlan && elapsed < graspPlan.ascent.duration) {
        followGraspPath(graspPlan.ascent, elapsed);
        notify();
        return snapshot();
      }
      if (moveStep(dt)) {
        const object = bodyPosition(selected().bodyId);
        if (object.z < objectStart.z + 0.035) fail("grasp-missed");
        else {
          rememberCarryOffset();
          enter("transfer", gripAlignedDropTarget(objectStart.z + 0.13));
        }
      } else if (timedOut()) fail("lift-timeout");
    } else if (stage === "transfer") {
      if (moveStep(dt)) {
        if (graspPlan) {
          placementPlan = planGraspPlacement({
            mujoco,
            model,
            data,
            joints,
            ik,
            startAngles: currentArmPose(),
            object: { bodyId: selected().bodyId, position: bodyPosition(selected().bodyId) },
            drop: { ...dropTarget, z: dropTarget.z - PLACE_PRESS_DEPTH },
            dropOrientation: graspPlan.dropOrientation,
            dropSeed: graspPlan.dropSeed
          });
          if (!placementPlan) {
            fail("place-pose-unreachable");
            return snapshot();
          }
          enter("place", placementPlan.target);
        } else {
          const offset = carryOffset || { z: -6e-3 };
          enter("place", gripAlignedDropTarget(dropTarget.z - offset.z - PLACE_PRESS_DEPTH));
        }
      } else if (timedOut()) fail("transfer-timeout");
    } else if (stage === "place") {
      if (placementPlan) followGraspPath(placementPlan.descent, elapsed);
      else {
        trackObjectOverDropTarget();
        moveStep(dt);
      }
      const supported = (!placementPlan || elapsed >= placementPlan.descent.duration) && objectIsAtDropTarget() && objectHasSupportContact() && selectedLinearSpeed() < MAX_PLACEMENT_SPEED;
      if (supported && supportContactSince === null) supportContactSince = now;
      else if (!supported) supportContactSince = null;
      if (supportContactSince !== null && now - supportContactSince >= SUPPORT_SETTLE_TIME) {
        physics.setTarget("joint7", OPEN_WIDTH);
        enter("release");
      } else if (elapsed > (placementPlan?.descent.duration || 0) + MOVE_TIMEOUT) fail("place-timeout");
    } else if (stage === "release") {
      const width = data.qpos[joints.byName.joint7.qposadr];
      const gripperIsClear = width > OPEN_WIDTH - 8e-3;
      if (elapsed > 0.35 && gripperIsClear || elapsed > 1.1) {
        enter("retreat", verticalRetreatTarget());
      }
    } else if (stage === "retreat") {
      if (placementPlan && elapsed < placementPlan.ascent.duration) {
        followGraspPath(placementPlan.ascent, elapsed);
        notify();
        return snapshot();
      }
      if (moveStep(dt)) {
        if (mode === "stack") {
          enter("depart", {
            x: dropTarget.x + STACK_DEPART_OFFSET.x,
            y: dropTarget.y + STACK_DEPART_OFFSET.y,
            z: moveTarget.z
          });
        } else enter("settling");
      } else if (timedOut()) fail("retreat-timeout");
    } else if (stage === "depart") {
      if (moveStep(dt)) enter("settling");
      else if (timedOut()) fail("depart-timeout");
    } else if (stage === "settling") {
      if (elapsed >= TOWER_SETTLE_TIME && selectedLinearSpeed() < MAX_PLACEMENT_SPEED * 0.5 || elapsed > 1.2) finishPlacement();
    } else if (stage === "returning") {
      const fraction = motionBlend(Math.min(1, elapsed / returnMotion.duration));
      physics.setTargets(Object.fromEntries(ARM_JOINTS.map(({ name }) => [
        name,
        returnMotion.from[name] + (GRASP_REST_POSE[name] - returnMotion.from[name]) * fraction
      ])));
      if (elapsed >= returnMotion.duration && armPoseReached(GRASP_REST_POSE)) {
        running = false;
        message = "complete";
        enter("complete");
      } else if (elapsed > returnMotion.duration + MOVE_TIMEOUT) fail("return-timeout");
    } else if (stage === "celebrate-centering" || stage === "celebrate" || stage === "shy-centering" || stage === "shy") {
      updateReaction(now, elapsed);
    }
    notify();
    return snapshot();
  }
  function reset() {
    running = false;
    observationRequest?.abort();
    observationRequest = null;
    stage = "idle";
    stageStartedAt = data.time;
    lastUpdateAt = data.time;
    objectStart = null;
    pickupObservation = null;
    moveTarget = null;
    dropTarget = null;
    pendingStackId = null;
    expectedSupportBodyId = tableBodyId;
    carryOffset = null;
    graspPlan = null;
    placementPlan = null;
    returnMotion = null;
    supportContactSince = null;
    reaction = null;
    reactionSequence = [];
    reactionStep = -1;
    reactionCenterPose = null;
    pendingFailureReason = "";
    pregraspPose = null;
    pregraspAlignedPose = null;
    alignmentJoint1 = null;
    lastError = 0;
    message = "";
    notify();
  }
  return {
    targets: targets.map(({ bodyId, ...target }) => ({ ...target })),
    setSelected,
    start,
    startStack,
    cancel,
    update,
    reset,
    state: snapshot,
    isRunning() {
      return running;
    }
  };
}

// src/simulation-clock.js
function createSimulationClock(timestep, { maxFrameSeconds = 0.25 } = {}) {
  if (!(timestep > 0) || !Number.isFinite(timestep)) throw new RangeError("Invalid physics timestep");
  if (!(maxFrameSeconds >= timestep) || !Number.isFinite(maxFrameSeconds)) throw new RangeError("Invalid catch-up limit");
  let previous = null;
  let remainder = 0;
  function reset(now = null) {
    previous = Number.isFinite(now) ? now : null;
    remainder = 0;
  }
  function steps(now, { speed = 1, paused = false } = {}) {
    if (!(speed > 0) || !Number.isFinite(speed)) throw new RangeError("Invalid simulation speed");
    if (!Number.isFinite(now)) return 0;
    if (paused) {
      reset(now);
      return 0;
    }
    if (previous === null) {
      previous = now;
      return 0;
    }
    const elapsed = Math.min(maxFrameSeconds, Math.max(0, (now - previous) / 1e3));
    previous = now;
    remainder += elapsed * speed;
    const count = Math.floor((remainder + timestep * 1e-9) / timestep);
    remainder = Math.max(0, remainder - count * timestep);
    return count;
  }
  return { steps, reset };
}
function advanceSimulation(physics, steps, updateControls) {
  for (let remaining = steps; remaining > 0; ) {
    updateControls();
    const count = Math.min(12, remaining);
    physics.step(count);
    remaining -= count;
  }
}
export {
  advanceSimulation,
  createGraspDemo,
  createSimulationClock
};
