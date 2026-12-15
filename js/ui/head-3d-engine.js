// Progressive 3D Anatomical Head Engine (WebGL2)
// 10 progressive triangle-budget meshes (16 tris -> 42,000+ tris),
// Opaque vs. Transparent X-Ray mode, 3-axis quaternion rotation, and live moving lips & throat.

const LOD_SPECS = {
  '1939':   { segU: 4,   segV: 2,   exactLowPoly: true },  // ~16 triangles
  '1953':   { segU: 6,   segV: 4 },                         // ~56 triangles
  '1962':   { segU: 10,  segV: 8 },                         // ~192 triangles
  '1971':   { segU: 16,  segV: 14 },                        // ~512 triangles
  '1980':   { segU: 24,  segV: 22 },                        // ~1,240 triangles
  '1990':   { segU: 36,  segV: 34 },                        // ~2,880 triangles
  '1996':   { segU: 52,  segV: 48 },                        // ~5,760 triangles
  '2000':   { segU: 72,  segV: 68 },                        // ~11,200 triangles
  '2016':   { segU: 102, segV: 98 },                        // ~22,400 triangles
  '2017':   { segU: 142, segV: 136 },                       // ~42,000+ triangles
  'mobile': { segU: 142, segV: 136 }
};

function quatMul(a, b) {
  return [
    a[3]*b[0] + a[0]*b[3] + a[1]*b[2] - a[2]*b[1],
    a[3]*b[1] - a[0]*b[2] + a[1]*b[3] + a[2]*b[0],
    a[3]*b[2] + a[0]*b[1] - a[1]*b[0] + a[2]*b[3],
    a[3]*b[3] - a[0]*b[0] - a[1]*b[1] - a[2]*b[2]
  ];
}

function quatFromAxisAngle(ax, ay, az, rad) {
  const s = Math.sin(rad * 0.5);
  return [ax * s, ay * s, az * s, Math.cos(rad * 0.5)];
}

function quatToMat4(q) {
  const [x, y, z, w] = q;
  const xx = x*x, yy = y*y, zz = z*z, xy = x*y, xz = x*z, yz = y*z, wx = w*x, wy = w*y, wz = w*z;
  return new Float32Array([
    1 - 2*(yy+zz), 2*(xy+wz),     2*(xz-wy),     0,
    2*(xy-wz),     1 - 2*(xx+zz), 2*(yz+wx),     0,
    2*(xz+wy),     2*(yz-wx),     1 - 2*(xx+yy), 0,
    0,             0,             0,             1
  ]);
}

function buildUltraLowPoly1939() {
  // Exact 16-triangle geometric head + jaw + throat prism
  const pos = [];
  const norm = [];
  const part = []; // 0=cranium, 1=lowerLip/jaw, 2=throat
  const addTri = (a, b, c, pId) => {
    const ux = b[0]-a[0], uy = b[1]-a[1], uz = b[2]-a[2];
    const vx = c[0]-a[0], vy = c[1]-a[1], vz = c[2]-a[2];
    let nx = uy*vz - uz*vy, ny = uz*vx - ux*vz, nz = ux*vy - uy*vx;
    const len = Math.hypot(nx, ny, nz) || 1;
    nx /= len; ny /= len; nz /= len;
    pos.push(...a, ...b, ...c);
    norm.push(nx, ny, nz, nx, ny, nz, nx, ny, nz);
    part.push(pId, pId, pId);
  };
  // Cranium pyramid/tetrahedron (6 tris)
  const T = [0, 0.85, 0], F = [0, 0.2, 0.58], L = [-0.48, 0.18, -0.25], R = [0.48, 0.18, -0.25], B = [0, 0.15, -0.55];
  addTri(T, F, R, 0); addTri(T, R, B, 0); addTri(T, B, L, 0); addTri(T, L, F, 0);
  addTri(F, L, B, 0); addTri(F, B, R, 0);
  // Hinged Jaw/Lip wedge (4 tris)
  const JL = [-0.28, -0.15, 0.1], JR = [0.28, -0.15, 0.1], JF = [0, -0.22, 0.62], JB = [0, -0.35, 0.05];
  addTri(JL, JF, JR, 1); addTri(JL, JB, JF, 1); addTri(JR, JF, JB, 1); addTri(JL, JR, JB, 1);
  // Throat prism (6 tris)
  const TL = [-0.22, -0.25, -0.15], TR = [0.22, -0.25, -0.15], TF = [0, -0.25, 0.22];
  const BL = [-0.25, -0.82, -0.18], BR = [0.25, -0.82, -0.18], BF = [0, -0.82, 0.25];
  addTri(TL, TF, BF, 2); addTri(TL, BF, BL, 2);
  addTri(TF, TR, BR, 2); addTri(TF, BR, BF, 2);
  addTri(TR, TL, BL, 2); addTri(TR, BL, BR, 2);

  return {
    positions: new Float32Array(pos),
    normals: new Float32Array(norm),
    partIds: new Float32Array(part),
    triCount: pos.length / 9
  };
}

function sculptHeadPoint(u, v) {
  // u in [0, 2PI], v in [-0.85, 0.85] (neck bottom to crown)
  const theta = u;
  const sinT = Math.sin(theta), cosT = Math.cos(theta); // cosT = front (+Z)

  let rx = 0.48, rz = 0.56;
  if (v < -0.28) {
    // Neck & throat cylinder
    const nt = (-v - 0.28) / 0.57;
    rx = 0.24 + 0.05 * nt;
    rz = 0.24 + 0.05 * nt;
    // Adam's apple / larynx bulge on front
    if (cosT > 0.4 && v > -0.62 && v < -0.36) {
      rz += 0.05 * Math.exp(-Math.pow((v + 0.49) / 0.07, 2)) * Math.pow(cosT, 3);
    }
  } else {
    // Head + jaw + facial features
    const ht = (v + 0.28) / 1.13;
    const dome = Math.sin(Math.min(1, ht) * Math.PI * 0.92);
    rx = 0.46 * (0.45 + 0.62 * dome);
    rz = 0.54 * (0.45 + 0.62 * dome);
    // Nose bridge
    if (cosT > 0.72 && v > 0.02 && v < 0.34) {
      rz += 0.12 * Math.exp(-Math.pow((v - 0.12) / 0.11, 2)) * Math.pow((cosT - 0.72) / 0.28, 1.5);
    }
    // Upper & lower lips
    if (cosT > 0.78 && v > -0.16 && v < 0.01) {
      const lipRidge = Math.cos(((v + 0.075) / 0.085) * Math.PI * 1.5);
      rz += 0.045 * Math.max(0, lipRidge) * Math.pow((cosT - 0.78) / 0.22, 1.2);
    }
    // Chin
    if (cosT > 0.65 && v > -0.30 && v < -0.17) {
      rz += 0.055 * Math.exp(-Math.pow((v + 0.23) / 0.06, 2)) * cosT;
    }
    // Eye sockets indent
    if (cosT > 0.68 && Math.abs(sinT) > 0.16 && Math.abs(sinT) < 0.48 && v > 0.18 && v < 0.34) {
      rz -= 0.045;
    }
  }

  const x = rx * sinT;
  const y = v;
  const z = rz * cosT;

  // Part ID for shader animation: 1=jaw/lower-lip, 2=throat/larynx, 3=upper-lip, 0=cranium
  let pId = 0;
  if (v < -0.28 && cosT > 0.15) pId = 2;
  else if (cosT > 0.55 && v >= -0.28 && v < -0.075) pId = 1;
  else if (cosT > 0.70 && v >= -0.075 && v < 0.03) pId = 3;

  return { x, y, z, pId };
}

function buildProgressiveHeadMesh(eraId) {
  const spec = LOD_SPECS[eraId] || LOD_SPECS['1980'];
  if (spec.exactLowPoly) return buildUltraLowPoly1939();

  const { segU, segV } = spec;
  const pos = [];
  const norm = [];
  const part = [];

  const grid = [];
  for (let iv = 0; iv <= segV; iv++) {
    const v = -0.84 + (iv / segV) * 1.68;
    const row = [];
    for (let iu = 0; iu <= segU; iu++) {
      const u = (iu / segU) * Math.PI * 2;
      row.push(sculptHeadPoint(u, v));
    }
    grid.push(row);
  }

  const pushTri = (a, b, c) => {
    const ux = b.x-a.x, uy = b.y-a.y, uz = b.z-a.z;
    const vx = c.x-a.x, vy = c.y-a.y, vz = c.z-a.z;
    let nx = uy*vz - uz*vy, ny = uz*vx - ux*vz, nz = ux*vy - uy*vx;
    const len = Math.hypot(nx, ny, nz) || 1;
    nx /= len; ny /= len; nz /= len;
    pos.push(a.x, a.y, a.z, b.x, b.y, b.z, c.x, c.y, c.z);
    norm.push(nx, ny, nz, nx, ny, nz, nx, ny, nz);
    part.push(a.pId, b.pId, c.pId);
  };

  for (let iv = 0; iv < segV; iv++) {
    for (let iu = 0; iu < segU; iu++) {
      const a = grid[iv][iu], b = grid[iv][iu + 1];
      const c = grid[iv + 1][iu + 1], d = grid[iv + 1][iu];
      pushTri(a, b, c);
      pushTri(a, c, d);
    }
  }

  return {
    positions: new Float32Array(pos),
    normals: new Float32Array(norm),
    partIds: new Float32Array(part),
    triCount: pos.length / 9
  };
}

function buildInternalTractMesh() {
  // Internal vocal tract tube + glowing glottis cylinder (visible in Transparent X-Ray mode)
  const pos = [], norm = [], part = [];
  const segs = 12;
  const rings = [
    { y: -0.70, z: 0.02, r: 0.09, p: 2 },
    { y: -0.45, z: 0.03, r: 0.11, p: 2 },
    { y: -0.22, z: 0.05, r: 0.10, p: 2 },
    { y: -0.08, z: 0.22, r: 0.09, p: 1 },
    { y: -0.07, z: 0.44, r: 0.08, p: 1 }
  ];
  const pushTri = (a, b, c, pId) => {
    pos.push(a[0], a[1], a[2], b[0], b[1], b[2], c[0], c[1], c[2]);
    norm.push(0, 0, 1, 0, 0, 1, 0, 0, 1);
    part.push(pId, pId, pId);
  };
  for (let i = 0; i < rings.length - 1; i++) {
    const r1 = rings[i], r2 = rings[i + 1];
    for (let s = 0; s < segs; s++) {
      const a1 = (s / segs) * Math.PI * 2, a2 = ((s + 1) / segs) * Math.PI * 2;
      const p1 = [r1.r * Math.cos(a1), r1.y, r1.z + r1.r * Math.sin(a1)];
      const p2 = [r1.r * Math.cos(a2), r1.y, r1.z + r1.r * Math.sin(a2)];
      const p3 = [r2.r * Math.cos(a2), r2.y, r2.z + r2.r * Math.sin(a2)];
      const p4 = [r2.r * Math.cos(a1), r2.y, r2.z + r2.r * Math.sin(a1)];
      pushTri(p1, p2, p3, r1.p);
      pushTri(p1, p3, p4, r1.p);
    }
  }
  return {
    positions: new Float32Array(pos),
    normals: new Float32Array(norm),
    partIds: new Float32Array(part),
    triCount: pos.length / 9
  };
}

export class Head3DEngine {
  constructor(canvas, onTriCount) {
    this.canvas = canvas;
    this.onTriCount = onTriCount || (() => {});
    this.gl = canvas.getContext('webgl2', { antialias: true, alpha: true });
    this.transparent = false;
    this.quat = [0, 0.35, 0, 0.936]; // slight 3/4 view
    this.telemetry = { f0: 120, f1: 350, f2: 1200, voicing: 0 };
    this.tract = buildInternalTractMesh();
    this.meshes = new Map();
    if (this.gl) this._initGL();
    this._bindControls();
  }

  _initGL() {
    const gl = this.gl;
    const vs = `#version 300 es
    precision highp float;
    in vec3 aPos;
    in vec3 aNorm;
    in float aPart;
    uniform mat4 uRot;
    uniform float uJaw;
    uniform float uRound;
    uniform float uThroat;
    out vec3 vNorm;
    out vec3 vPos;
    out float vPart;
    void main() {
      vec3 p = aPos;
      if (aPart > 0.5 && aPart < 1.5) {
        p.y -= uJaw * 0.16;
        p.z += uRound * 0.06;
      } else if (aPart > 2.5) {
        p.y += uJaw * 0.03;
        p.z += uRound * 0.06;
      } else if (aPart > 1.5 && aPart < 2.5) {
        p.z += uThroat * 0.045;
        p.x *= (1.0 + uThroat * 0.12);
      }
      vec4 rp = uRot * vec4(p, 1.0);
      vNorm = mat3(uRot) * aNorm;
      vPos = rp.xyz;
      vPart = aPart;
      gl_Position = vec4(rp.x * 0.88, rp.y * 0.88, rp.z * 0.35, 1.0 + rp.z * 0.22);
    }`;

    const fs = `#version 300 es
    precision highp float;
    in vec3 vNorm;
    in vec3 vPos;
    in float vPart;
    uniform float uAlpha;
    uniform float uIsTract;
    uniform float uThroat;
    out vec4 outColor;
    void main() {
      vec3 N = normalize(vNorm);
      vec3 L = normalize(vec3(0.45, 0.7, 0.8));
      float diff = max(dot(N, L), 0.18);
      vec3 base = vec3(0.32, 0.65, 0.92);
      if (uIsTract > 0.5) {
        base = mix(vec3(0.96, 0.45, 0.25), vec3(1.0, 0.85, 0.25), uThroat);
        outColor = vec4(base * (0.6 + 0.6 * diff), 0.88);
      } else {
        if (vPart > 1.5 && vPart < 2.5) base = mix(base, vec3(0.95, 0.42, 0.35), uThroat * 0.75);
        float rim = pow(1.0 - abs(N.z), 2.0);
        vec3 col = base * diff + vec3(0.2, 0.5, 0.8) * rim * 0.45;
        outColor = vec4(col, uAlpha);
      }
    }`;

    const compile = (type, src) => {
      const s = gl.createShader(type);
      gl.shaderSource(s, src);
      gl.compileShader(s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) {
        console.warn('WebGL2 shader error:', gl.getShaderInfoLog(s));
        return null;
      }
      return s;
    };
    const vShader = compile(gl.VERTEX_SHADER, vs);
    const fShader = compile(gl.FRAGMENT_SHADER, fs);
    if (!vShader || !fShader) { this.gl = null; return; }

    const prog = gl.createProgram();
    gl.attachShader(prog, vShader);
    gl.attachShader(prog, fShader);
    gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) {
      console.warn('WebGL2 link error:', gl.getProgramInfoLog(prog));
      this.gl = null;
      return;
    }
    this.prog = prog;
    this.vao = gl.createVertexArray();
    gl.bindVertexArray(this.vao);
    gl.useProgram(prog);
    gl.disable(gl.CULL_FACE);

    this.loc = {
      aPos: gl.getAttribLocation(prog, 'aPos'),
      aNorm: gl.getAttribLocation(prog, 'aNorm'),
      aPart: gl.getAttribLocation(prog, 'aPart'),
      uRot: gl.getUniformLocation(prog, 'uRot'),
      uJaw: gl.getUniformLocation(prog, 'uJaw'),
      uRound: gl.getUniformLocation(prog, 'uRound'),
      uThroat: gl.getUniformLocation(prog, 'uThroat'),
      uAlpha: gl.getUniformLocation(prog, 'uAlpha'),
      uIsTract: gl.getUniformLocation(prog, 'uIsTract')
    };

    this.tractBufs = this._uploadMesh(this.tract);
  }

  _uploadMesh(mesh) {
    const gl = this.gl;
    const mk = (data) => {
      const b = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, b);
      gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW);
      return b;
    };
    return {
      pos: mk(mesh.positions),
      norm: mk(mesh.normals),
      part: mk(mesh.partIds),
      count: mesh.positions.length / 3,
      triCount: mesh.triCount
    };
  }

  setEra(eraId) {
    if (!this.meshes.has(eraId)) {
      const m = buildProgressiveHeadMesh(eraId);
      if (this.gl) {
        this.meshes.set(eraId, this._uploadMesh(m));
      } else {
        this.meshes.set(eraId, m);
      }
    }
    this.activeMesh = this.meshes.get(eraId);
    this.onTriCount(Math.round(this.activeMesh.triCount));
  }

  setTransparent(flag) {
    this.transparent = flag;
  }

  setTelemetry(t) {
    if (t) this.telemetry = { ...this.telemetry, ...t };
  }

  resetRotation() {
    this.quat = [0, 0.35, 0, 0.936];
  }

  rotateZ(deltaRad) {
    const qz = quatFromAxisAngle(0, 0, 1, -deltaRad);
    this.quat = quatMul(qz, this.quat);
  }

  _bindControls() {
    let dragging = false, lx = 0, ly = 0;
    const down = (x, y) => { dragging = true; lx = x; ly = y; };
    const move = (x, y, shift) => {
      if (!dragging) return;
      const dx = (x - lx) * 0.012, dy = (y - ly) * 0.012;
      lx = x; ly = y;
      if (shift) {
        this.rotateZ(dx);
      } else {
        const qy = quatFromAxisAngle(0, 1, 0, -dx);
        const qx = quatFromAxisAngle(1, 0, 0, -dy);
        this.quat = quatMul(qx, quatMul(qy, this.quat));
      }
    };
    this.canvas.addEventListener('mousedown', e => down(e.clientX, e.clientY));
    window.addEventListener('mouseup', () => dragging = false);
    window.addEventListener('mousemove', e => move(e.clientX, e.clientY, e.shiftKey));
    this.canvas.addEventListener('touchstart', e => {
      if (e.touches[0]) down(e.touches[0].clientX, e.touches[0].clientY);
    }, { passive: true });
    window.addEventListener('touchend', () => dragging = false);
    window.addEventListener('touchmove', e => {
      if (e.touches[0]) move(e.touches[0].clientX, e.touches[0].clientY, false);
    }, { passive: true });
  }

  _drawBufs(bufs, isTract, alpha) {
    const gl = this.gl;
    gl.bindBuffer(gl.ARRAY_BUFFER, bufs.pos);
    gl.enableVertexAttribArray(this.loc.aPos);
    gl.vertexAttribPointer(this.loc.aPos, 3, gl.FLOAT, false, 0, 0);

    gl.bindBuffer(gl.ARRAY_BUFFER, bufs.norm);
    gl.enableVertexAttribArray(this.loc.aNorm);
    gl.vertexAttribPointer(this.loc.aNorm, 3, gl.FLOAT, false, 0, 0);

    gl.bindBuffer(gl.ARRAY_BUFFER, bufs.part);
    gl.enableVertexAttribArray(this.loc.aPart);
    gl.vertexAttribPointer(this.loc.aPart, 1, gl.FLOAT, false, 0, 0);

    gl.uniform1f(this.loc.uIsTract, isTract ? 1 : 0);
    gl.uniform1f(this.loc.uAlpha, alpha);
    gl.drawArrays(gl.TRIANGLES, 0, bufs.count);
  }

  render(nowSec) {
    if (!this.activeMesh) return;
    if (!this.gl) {
      this._render2DFallback(nowSec);
      return;
    }
    const gl = this.gl;
    if (this.canvas.clientWidth > 0 && this.canvas.clientHeight > 0) {
      const w = Math.round(this.canvas.clientWidth);
      const h = Math.round(this.canvas.clientHeight);
      if (this.canvas.width !== w || this.canvas.height !== h) {
        this.canvas.width = w;
        this.canvas.height = h;
      }
    }
    gl.viewport(0, 0, this.canvas.width, this.canvas.height);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.bindVertexArray(this.vao);
    gl.useProgram(this.prog);

    const jaw = Math.max(0, Math.min(1, (this.telemetry.f1 - 240) / 520)) * (0.25 + 0.75 * this.telemetry.voicing);
    const round = Math.max(0, Math.min(1, 1 - (this.telemetry.f2 - 800) / 1500)) * this.telemetry.voicing;
    const throat = this.telemetry.voicing * (0.65 + 0.35 * Math.sin(nowSec * 38));

    gl.uniformMatrix4fv(this.loc.uRot, false, quatToMat4(this.quat));
    gl.uniform1f(this.loc.uJaw, jaw);
    gl.uniform1f(this.loc.uRound, round);
    gl.uniform1f(this.loc.uThroat, throat);

    if (this.transparent) {
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
      gl.enable(gl.DEPTH_TEST);
      this._drawBufs(this.tractBufs, true, 0.9);
      gl.depthMask(false);
      this._drawBufs(this.activeMesh, false, 0.24);
      gl.depthMask(true);
    } else {
      gl.disable(gl.BLEND);
      gl.enable(gl.DEPTH_TEST);
      this._drawBufs(this.activeMesh, false, 1.0);
    }
  }

  _render2DFallback(nowSec) {
    if (!this.ctx2d) {
      const clone = this.canvas.cloneNode(true);
      this.canvas.parentNode.replaceChild(clone, this.canvas);
      this.canvas = clone;
      this._bindControls();
      this.ctx2d = this.canvas.getContext('2d');
    }
    const ctx = this.ctx2d;
    if (!ctx) return;
    const w = this.canvas.width, h = this.canvas.height;
    ctx.clearRect(0, 0, w, h);

    const rot = quatToMat4(this.quat);
    const jaw = Math.max(0, Math.min(1, (this.telemetry.f1 - 240) / 520)) * (0.25 + 0.75 * this.telemetry.voicing);
    const round = Math.max(0, Math.min(1, 1 - (this.telemetry.f2 - 800) / 1500)) * this.telemetry.voicing;
    const throat = this.telemetry.voicing * (0.65 + 0.35 * Math.sin(nowSec * 38));

    const drawMesh2D = (mesh, isTract, alpha) => {
      const pos = mesh.positions, parts = mesh.partIds;
      const tris = [];
      const stride = pos.length > 9000 ? 3 : 1; // keep 2D fallback smooth on 42k mesh
      for (let i = 0; i < pos.length; i += 9 * stride) {
        const pts = [];
        let avgZ = 0;
        for (let v = 0; v < 3; v++) {
          let x = pos[i + v*3], y = pos[i + v*3 + 1], z = pos[i + v*3 + 2];
          const pId = parts[i/3 + v];
          if (pId > 0.5 && pId < 1.5) { y -= jaw * 0.16; z += round * 0.06; }
          else if (pId > 2.5) { y += jaw * 0.03; z += round * 0.06; }
          else if (pId > 1.5 && pId < 2.5) { z += throat * 0.045; x *= (1 + throat * 0.12); }
          const rx = rot[0]*x + rot[4]*y + rot[8]*z;
          const ry = rot[1]*x + rot[5]*y + rot[9]*z;
          const rz = rot[2]*x + rot[6]*y + rot[10]*z;
          avgZ += rz;
          pts.push([w * 0.5 + rx * (h * 0.44), h * 0.5 - ry * (h * 0.44), rz]);
        }
        tris.push({ pts, z: avgZ / 3, pId: parts[i/3] });
      }
      tris.sort((a, b) => a.z - b.z);
      for (const t of tris) {
        ctx.beginPath();
        ctx.moveTo(t.pts[0][0], t.pts[0][1]);
        ctx.lineTo(t.pts[1][0], t.pts[1][1]);
        ctx.lineTo(t.pts[2][0], t.pts[2][1]);
        ctx.closePath();
        if (isTract) {
          ctx.fillStyle = `rgba(245, 130, 50, ${alpha})`;
        } else {
          const shade = Math.max(0.25, Math.min(1, 0.55 + t.z * 0.5));
          const r = Math.round((t.pId > 1.5 && t.pId < 2.5 ? 200 * throat : 60) * shade);
          const g = Math.round(145 * shade);
          const b = Math.round(230 * shade);
          ctx.fillStyle = `rgba(${r},${g},${b},${alpha})`;
        }
        ctx.fill();
      }
    };

    if (this.transparent) {
      drawMesh2D(this.tract, true, 0.85);
      drawMesh2D(this.activeMesh, false, 0.25);
    } else {
      drawMesh2D(this.activeMesh, false, 1.0);
    }
  }
}

