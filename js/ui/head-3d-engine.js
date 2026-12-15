// Progressive 3D Anatomical Head Engine (WebGL2 + 2D Fallback)
// Uses open-source sculpted LeePerrySmith.glb decimated/subdivided into 10 progressive resolutions
// (from ~16 tris in 1939 up to 70,736 tris in 2017+), with Opaque/X-Ray, 3-axis quaternion rotation,
// and live moving lips & throat.

const DECIMATE_GRID = {
  '1939': 7,    // ~203 tris
  '1953': 10,   // ~392 tris
  '1962': 14,   // ~758 tris
  '1971': 20,   // ~1,412 tris
  '1980': 30,   // ~2,678 tris
  '1990': 52,   // ~5,043 tris
  '1996': 120,  // ~9,193 tris
  '2000': 0,    // 17,684 tris (full LeePerrySmith.glb)
  '2016': -2,   // 35,368 tris (1-to-2 midpoint split)
  '2017': -1,   // 70,736 tris (1-to-4 subdivision)
  'mobile': -1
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

function tagPartId(x, y, z) {
  if (y < -0.22 && z > 0.04 && Math.abs(x) < 0.28) return 2; // Throat / larynx
  if (y >= -0.22 && y < -0.02 && z > 0.22 && Math.abs(x) < 0.26) return 1; // Lower jaw / lower lip
  if (y >= -0.02 && y < 0.08 && z > 0.28 && Math.abs(x) < 0.22) return 3;  // Upper lip
  return 0;
}

function parseGLBMesh(arrayBuffer) {
  const view = new DataView(arrayBuffer);
  const jsonLen = view.getUint32(12, true);
  const jsonText = new TextDecoder('utf-8').decode(new Uint8Array(arrayBuffer, 20, jsonLen));
  const gltf = JSON.parse(jsonText);
  const binOff = 20 + jsonLen + 8;

  const prim = gltf.meshes[0].primitives[0];
  const posAcc = gltf.accessors[prim.attributes.POSITION];
  const idxAcc = gltf.accessors[prim.indices];

  const posBv = gltf.bufferViews[posAcc.bufferView];
  const posRaw = new Float32Array(arrayBuffer, binOff + (posBv.byteOffset || 0) + (posAcc.byteOffset || 0), posAcc.count * 3);

  const idxBv = gltf.bufferViews[idxAcc.bufferView];
  const idxOff = binOff + (idxBv.byteOffset || 0) + (idxAcc.byteOffset || 0);
  const indices = idxAcc.componentType === 5123
    ? new Uint16Array(arrayBuffer, idxOff, idxAcc.count)
    : new Uint32Array(arrayBuffer, idxOff, idxAcc.count);

  const scale = 0.205;
  const verts = new Float32Array(posRaw.length);
  for (let i = 0; i < posRaw.length; i++) verts[i] = posRaw[i] * scale;

  return { verts, indices };
}

function expandIndexedMesh(verts, indices) {
  const nTris = indices.length / 3;
  const positions = new Float32Array(nTris * 9);
  const normals = new Float32Array(nTris * 9);
  const partIds = new Float32Array(nTris * 3);

  for (let t = 0; t < nTris; t++) {
    const i0 = indices[t * 3] * 3, i1 = indices[t * 3 + 1] * 3, i2 = indices[t * 3 + 2] * 3;
    const ax = verts[i0], ay = verts[i0 + 1], az = verts[i0 + 2];
    const bx = verts[i1], by = verts[i1 + 1], bz = verts[i1 + 2];
    const cx = verts[i2], cy = verts[i2 + 1], cz = verts[i2 + 2];

    const ux = bx - ax, uy = by - ay, uz = bz - az;
    const vx = cx - ax, vy = cy - ay, vz = cz - az;
    let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
    const len = Math.hypot(nx, ny, nz) || 1;
    nx /= len; ny /= len; nz /= len;

    const p = t * 9;
    positions[p] = ax; positions[p + 1] = ay; positions[p + 2] = az;
    positions[p + 3] = bx; positions[p + 4] = by; positions[p + 5] = bz;
    positions[p + 6] = cx; positions[p + 7] = cy; positions[p + 8] = cz;

    normals[p] = nx; normals[p + 1] = ny; normals[p + 2] = nz;
    normals[p + 3] = nx; normals[p + 4] = ny; normals[p + 5] = nz;
    normals[p + 6] = nx; normals[p + 7] = ny; normals[p + 8] = nz;

    partIds[t * 3] = tagPartId(ax, ay, az);
    partIds[t * 3 + 1] = tagPartId(bx, by, bz);
    partIds[t * 3 + 2] = tagPartId(cx, cy, cz);
  }
  return { positions, normals, partIds, triCount: nTris };
}

function decimateByGrid(base, gridN) {
  const { verts, indices } = base;
  const cells = new Map();
  const vToCell = new Int32Array(verts.length / 3);
  const cellVerts = [];

  for (let i = 0; i < verts.length / 3; i++) {
    const x = verts[i * 3], y = verts[i * 3 + 1], z = verts[i * 3 + 2];
    const gx = Math.floor((x + 1.0) * 0.5 * gridN);
    const gy = Math.floor((y + 1.0) * 0.5 * gridN);
    const gz = Math.floor((z + 1.0) * 0.5 * gridN);
    const key = `${gx},${gy},${gz}`;
    let cIdx = cells.get(key);
    if (cIdx === undefined) {
      cIdx = cellVerts.length;
      cells.set(key, cIdx);
      cellVerts.push([x, y, z, 1]);
    } else {
      const c = cellVerts[cIdx];
      c[0] += x; c[1] += y; c[2] += z; c[3]++;
    }
    vToCell[i] = cIdx;
  }

  const newVerts = new Float32Array(cellVerts.length * 3);
  for (let i = 0; i < cellVerts.length; i++) {
    const c = cellVerts[i];
    newVerts[i * 3] = c[0] / c[3];
    newVerts[i * 3 + 1] = c[1] / c[3];
    newVerts[i * 3 + 2] = c[2] / c[3];
  }

  const outIdx = [];
  const seen = new Set();
  for (let t = 0; t < indices.length; t += 3) {
    const a = vToCell[indices[t]], b = vToCell[indices[t + 1]], c = vToCell[indices[t + 2]];
    if (a === b || b === c || a === c) continue;
    const triKey = [a, b, c].sort((u, v) => u - v).join(',');
    if (seen.has(triKey)) continue;
    seen.add(triKey);
    outIdx.push(a, b, c);
  }
  return expandIndexedMesh(newVerts, new Uint32Array(outIdx));
}

function subdivide1to2(base) {
  const { verts, indices } = base;
  const nTris = indices.length / 3;
  const positions = new Float32Array(nTris * 2 * 9);
  const normals = new Float32Array(nTris * 2 * 9);
  const partIds = new Float32Array(nTris * 2 * 3);

  let p = 0, q = 0;
  const emitTri = (a, b, c) => {
    const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2];
    const vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2];
    let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
    const len = Math.hypot(nx, ny, nz) || 1;
    nx /= len; ny /= len; nz /= len;
    positions[p] = a[0]; positions[p+1] = a[1]; positions[p+2] = a[2];
    positions[p+3] = b[0]; positions[p+4] = b[1]; positions[p+5] = b[2];
    positions[p+6] = c[0]; positions[p+7] = c[1]; positions[p+8] = c[2];
    normals[p] = nx; normals[p+1] = ny; normals[p+2] = nz;
    normals[p+3] = nx; normals[p+4] = ny; normals[p+5] = nz;
    normals[p+6] = nx; normals[p+7] = ny; normals[p+8] = nz;
    partIds[q] = tagPartId(a[0], a[1], a[2]);
    partIds[q+1] = tagPartId(b[0], b[1], b[2]);
    partIds[q+2] = tagPartId(c[0], c[1], c[2]);
    p += 9; q += 3;
  };

  for (let t = 0; t < nTris; t++) {
    const i0 = indices[t * 3] * 3, i1 = indices[t * 3 + 1] * 3, i2 = indices[t * 3 + 2] * 3;
    const a = [verts[i0], verts[i0+1], verts[i0+2]];
    const b = [verts[i1], verts[i1+1], verts[i1+2]];
    const c = [verts[i2], verts[i2+1], verts[i2+2]];
    const m = [(b[0]+c[0])*0.5, (b[1]+c[1])*0.5, (b[2]+c[2])*0.5];
    emitTri(a, b, m);
    emitTri(a, m, c);
  }
  return { positions, normals, partIds, triCount: nTris * 2 };
}

function subdivide1to4(base) {
  const { verts, indices } = base;
  const nTris = indices.length / 3;
  const positions = new Float32Array(nTris * 4 * 9);
  const normals = new Float32Array(nTris * 4 * 9);
  const partIds = new Float32Array(nTris * 4 * 3);

  let p = 0, q = 0;
  const emitTri = (a, b, c) => {
    const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2];
    const vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2];
    let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
    const len = Math.hypot(nx, ny, nz) || 1;
    nx /= len; ny /= len; nz /= len;
    positions[p] = a[0]; positions[p+1] = a[1]; positions[p+2] = a[2];
    positions[p+3] = b[0]; positions[p+4] = b[1]; positions[p+5] = b[2];
    positions[p+6] = c[0]; positions[p+7] = c[1]; positions[p+8] = c[2];
    normals[p] = nx; normals[p+1] = ny; normals[p+2] = nz;
    normals[p+3] = nx; normals[p+4] = ny; normals[p+5] = nz;
    normals[p+6] = nx; normals[p+7] = ny; normals[p+8] = nz;
    partIds[q] = tagPartId(a[0], a[1], a[2]);
    partIds[q+1] = tagPartId(b[0], b[1], b[2]);
    partIds[q+2] = tagPartId(c[0], c[1], c[2]);
    p += 9; q += 3;
  };

  for (let t = 0; t < nTris; t++) {
    const i0 = indices[t * 3] * 3, i1 = indices[t * 3 + 1] * 3, i2 = indices[t * 3 + 2] * 3;
    const a = [verts[i0], verts[i0+1], verts[i0+2]];
    const b = [verts[i1], verts[i1+1], verts[i1+2]];
    const c = [verts[i2], verts[i2+1], verts[i2+2]];
    const ab = [(a[0]+b[0])*0.5, (a[1]+b[1])*0.5, (a[2]+b[2])*0.5];
    const bc = [(b[0]+c[0])*0.5, (b[1]+c[1])*0.5, (b[2]+c[2])*0.5];
    const ca = [(c[0]+a[0])*0.5, (c[1]+a[1])*0.5, (c[2]+a[2])*0.5];
    emitTri(a, ab, ca);
    emitTri(ab, b, bc);
    emitTri(ca, bc, c);
    emitTri(ab, bc, ca);
  }
  return { positions, normals, partIds, triCount: nTris * 4 };
}

function buildClosedPlaceholderHead() {
  // Closed-top geometric sphere+neck placeholder shown briefly while GLB loads
  const pos = [], norm = [], part = [];
  const segU = 12, segV = 8;
  const pt = (u, v) => {
    const phi = (v / segV) * Math.PI;
    const theta = (u / segU) * Math.PI * 2;
    const r = 0.52 * Math.sin(phi);
    const x = r * Math.sin(theta), y = -0.65 * Math.cos(phi) + 0.1, z = r * Math.cos(theta);
    return { x, y, z, pId: tagPartId(x, y, z) };
  };
  const pushTri = (a, b, c) => {
    pos.push(a.x, a.y, a.z, b.x, b.y, b.z, c.x, c.y, c.z);
    norm.push(a.x, a.y, a.z, b.x, b.y, b.z, c.x, c.y, c.z);
    part.push(a.pId, b.pId, c.pId);
  };
  for (let v = 0; v < segV; v++) {
    for (let u = 0; u < segU; u++) {
      const a = pt(u, v), b = pt(u + 1, v), c = pt(u + 1, v + 1), d = pt(u, v + 1);
      pushTri(a, b, c); pushTri(a, c, d);
    }
  }
  return { positions: new Float32Array(pos), normals: new Float32Array(norm), partIds: new Float32Array(part), triCount: pos.length / 9 };
}

function buildInternalTractMesh() {
  const pos = [], norm = [], part = [];
  const segs = 12;
  const rings = [
    { y: -0.68, z: 0.02, r: 0.09, p: 2 },
    { y: -0.42, z: 0.03, r: 0.11, p: 2 },
    { y: -0.20, z: 0.05, r: 0.10, p: 2 },
    { y: -0.06, z: 0.22, r: 0.09, p: 1 },
    { y: -0.04, z: 0.44, r: 0.08, p: 1 }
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
      pushTri(p1, p2, p3, r1.p); pushTri(p1, p3, p4, r1.p);
    }
  }
  return { positions: new Float32Array(pos), normals: new Float32Array(norm), partIds: new Float32Array(part), triCount: pos.length / 9 };
}

export class Head3DEngine {
  constructor(canvas, onTriCount) {
    this.canvas = canvas;
    this.onTriCount = onTriCount || (() => {});
    this.gl = canvas.getContext('webgl2', { antialias: true, alpha: true });
    this.transparent = false;
    this.quat = [0, 0.35, 0, 0.936];
    this.telemetry = { f0: 120, f1: 350, f2: 1200, voicing: 0 };
    this.tract = buildInternalTractMesh();
    this.meshes = new Map();
    this.baseHead = null;
    this.activeEraId = '1962';
    this.placeholder = buildClosedPlaceholderHead();

    if (this.gl) this._initGL();
    this._bindControls();
    this._loadRealHeadGLB();
  }

  async _loadRealHeadGLB() {
    try {
      const res = await fetch('./assets/head-lee-perry.glb');
      if (!res.ok) return;
      const buf = await res.arrayBuffer();
      this.baseHead = parseGLBMesh(buf);
      this.meshes.clear();
      this.setEra(this.activeEraId);
    } catch (e) {
      console.warn('Could not load LeePerrySmith.glb:', e);
    }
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
        p.y -= uJaw * 0.14;
        p.z += uRound * 0.05;
      } else if (aPart > 2.5) {
        p.y += uJaw * 0.03;
        p.z += uRound * 0.05;
      } else if (aPart > 1.5 && aPart < 2.5) {
        p.z += uThroat * 0.04;
        p.x *= (1.0 + uThroat * 0.10);
      }
      vec4 rp = uRot * vec4(p, 1.0);
      vNorm = mat3(uRot) * aNorm;
      vPos = rp.xyz;
      vPart = aPart;
      gl_Position = vec4(rp.x * 0.85, rp.y * 0.85, rp.z * 0.35, 1.0 + rp.z * 0.20);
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
      vec3 base = vec3(0.35, 0.68, 0.94);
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
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) return null;
      return s;
    };
    const vShader = compile(gl.VERTEX_SHADER, vs);
    const fShader = compile(gl.FRAGMENT_SHADER, fs);
    if (!vShader || !fShader) { this.gl = null; return; }

    const prog = gl.createProgram();
    gl.attachShader(prog, vShader);
    gl.attachShader(prog, fShader);
    gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) { this.gl = null; return; }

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

  _buildForEra(eraId) {
    if (!this.baseHead) return this.placeholder;
    const g = DECIMATE_GRID[eraId] ?? 30;
    if (g === 0) return expandIndexedMesh(this.baseHead.verts, this.baseHead.indices);
    if (g === -2) return subdivide1to2(this.baseHead);
    if (g === -1) return subdivide1to4(this.baseHead);
    return decimateByGrid(this.baseHead, g);
  }

  setEra(eraId) {
    this.activeEraId = eraId;
    if (!this.meshes.has(eraId)) {
      const m = this._buildForEra(eraId);
      this.meshes.set(eraId, this.gl ? this._uploadMesh(m) : m);
    }
    this.activeMesh = this.meshes.get(eraId);
    this.onTriCount(Math.round(this.activeMesh.triCount));
  }

  setTransparent(flag) { this.transparent = flag; }
  setTelemetry(t) { if (t) this.telemetry = { ...this.telemetry, ...t }; }
  resetRotation() { this.quat = [0, 0.35, 0, 0.936]; }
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
      const stride = pos.length > 9000 ? 3 : 1;
      for (let i = 0; i < pos.length; i += 9 * stride) {
        const pts = [];
        let avgZ = 0;
        for (let v = 0; v < 3; v++) {
          let x = pos[i + v*3], y = pos[i + v*3 + 1], z = pos[i + v*3 + 2];
          const pId = parts[i/3 + v];
          if (pId > 0.5 && pId < 1.5) { y -= jaw * 0.14; z += round * 0.05; }
          else if (pId > 2.5) { y += jaw * 0.03; z += round * 0.05; }
          else if (pId > 1.5 && pId < 2.5) { z += throat * 0.04; x *= (1 + throat * 0.10); }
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
