// Original Tillbeam set. One normalized clock for Scroll Craft and the studio camera.
import * as T from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import QRCode from "qrcode";
const pi = Math.PI,
  ink = "#102f2b",
  lime = "#c3f56a",
  cream = "#fffcf0";
function paint(
  w: number,
  h: number,
  fn: (c: CanvasRenderingContext2D) => void,
) {
  const el = document.createElement("canvas");
  el.width = w;
  el.height = h;
  fn(el.getContext("2d")!);
  const map = new T.CanvasTexture(el);
  map.colorSpace = T.SRGBColorSpace;
  map.anisotropy = 4;
  return map;
}
const text = (
  c: CanvasRenderingContext2D,
  t: string,
  x: number,
  y: number,
  n: number,
  color = ink,
  mono = false,
) => {
  c.fillStyle = color;
  c.font = mono
    ? `500 ${n}px "IBM Plex Mono", monospace`
    : `700 ${n}px "Space Grotesk Variable", sans-serif`;
  c.fillText(t, x, y);
};
function print(step: number) {
  return paint(768, 1180, (c) => {
    c.fillStyle = cream;
    c.fillRect(0, 0, 768, 1180);
    c.fillStyle = ink;
    c.fillRect(54, 85, 62, 62);
    c.fillStyle = lime;
    c.fillRect(68, 99, 34, 13);
    c.fillRect(78, 116, 14, 20);
    text(c, "Tillbeam", 132, 145, 82);
    text(c, "CAFE", 580, 141, 48, ink, true);
    c.fillStyle = ink;
    c.fillRect(54, 189, 660, 5);
    const line = (y: number) => {
      for (let x = 54; x < 711; x += 25) c.fillRect(x, y, 14, 4);
    };
    if (step === 1) {
      text(c, "Bob’s wallet", 54, 306, 81);
      text(c, "import {", 54, 419, 50, ink, true);
      ["createRequest,", "signOffline,", "checkout"].forEach((s, i) =>
        text(c, s, 100, 502 + 82 * i, 48, ink, true),
      );
      text(c, "} from 'tillbeam'", 54, 762, 49, ink, true);
      line(843);
      text(c, "TESTNET", 54, 935, 46, ink, true);
    } else if (step === 2) {
      text(c, "5 XLM", 54, 323, 108);
      text(c, "REQUEST", 457, 305, 47, ink, true);
      const qr = QRCode.create("https://tillbeam.netlify.app/docs/").modules,
        n = qr.size;
      for (let i = 0; i < n; i++)
        for (let j = 0; j < n; j++)
          if (qr.get(i, j))
            c.fillRect(384 + (j - n / 2) * 17, 428 + i * 17, 17, 17);
    } else {
      text(c, "Oat latte", 54, 313, 72);
      text(c, "× 1", 609, 306, 52, ink, true);
      line(373);
      text(c, "5 XLM", 47, 560, 155);
      line(615);
      text(
        c,
        step === 3 ? "CHECKING" : step === 4 ? "PAID ONCE" : "STELLAR TESTNET",
        54,
        728,
        56,
        ink,
        true,
      );
      let x = 54;
      for (let i = 0; i < 101; i++) {
        let w = 2 + ((i * i + 3 * i) % 9);
        if (i % 2 === 0) c.fillRect(x, 812, w, 134);
        x += w + 1;
      }
    }
  });
}
function display(label: string) {
  return paint(640, 164, (c) => {
    c.fillStyle = lime;
    c.fillRect(0, 0, 640, 164);
    text(c, label, 30, 116, 91, ink, true);
  });
}
export function createSet(canvas: HTMLCanvasElement) {
  const renderer = new T.WebGLRenderer({
    canvas,
    alpha: true,
    antialias: true,
    powerPreference: "high-performance",
    preserveDrawingBuffer: true,
  });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.7));
  const scene = new T.Scene(),
    camera = new T.OrthographicCamera(-4, 4, 4, -4, 0.1, 80);
  camera.position.set(0, 6.6, 10);
  camera.lookAt(0, 1.22, 0);
  const group = (parent: T.Object3D) => {
    let g = new T.Group();
    parent.add(g);
    return g;
  };
  const world = group(scene),
    till = group(world),
    cup = group(world),
    phone = group(world);
  const mat = (color: string, roughness = 0.42, metalness = 0.06) =>
    new T.MeshStandardMaterial({ color, roughness, metalness });
  const dark = mat("#184a41"),
    base = mat("#12332d"),
    black = mat("#071c19"),
    silver = mat("#becbc2", 0.26, 0.55),
    pop = mat(lime),
    white = mat(cream);
  function mesh(
    g: T.Object3D,
    geo: T.BufferGeometry,
    m: T.Material,
    x: number,
    y: number,
    z: number,
  ) {
    const a = new T.Mesh(geo, m);
    a.position.set(x, y, z);
    g.add(a);
    return a;
  }
  const box = (
    g: T.Object3D,
    w: number,
    h: number,
    d: number,
    r: number,
    m: T.Material,
    x: number,
    y: number,
    z: number,
  ) => mesh(g, new RoundedBoxGeometry(w, h, d, 4, r), m, x, y, z);
  const disc = (
    g: T.Object3D,
    r: number,
    h: number,
    m: T.Material,
    x: number,
    y: number,
    z: number,
  ) => mesh(g, new T.CylinderGeometry(r, r, h, 64), m, x, y, z);
  function flat(
    g: T.Object3D,
    w: number,
    h: number,
    map: T.Texture,
    x: number,
    y: number,
    z: number,
    rx = 0,
  ) {
    const a = mesh(
      g,
      new T.PlaneGeometry(w, h),
      new T.MeshBasicMaterial({ map }),
      x,
      y,
      z,
    );
    a.rotation.x = rx;
    return a;
  }
  const shade = paint(256, 256, (c) => {
    const f = c.createRadialGradient(128, 128, 0, 128, 128, 128);
    f.addColorStop(0, "rgba(3,31,23,.68)");
    f.addColorStop(0.52, "rgba(3,31,23,.35)");
    f.addColorStop(1, "rgba(3,31,23,0)");
    c.fillStyle = f;
    c.fillRect(0, 0, 256, 256);
  });
  function shadow(g: T.Object3D, w: number, d: number, x: number, z: number) {
    const s = mesh(
      g,
      new T.PlaneGeometry(w, d),
      new T.MeshBasicMaterial({
        map: shade,
        transparent: true,
        depthWrite: false,
      }),
      x,
      -0.74,
      z,
    );
    s.rotation.x = -pi / 2;
  }
  shadow(till, 6.8, 4.9, 0.13, 0.02);
  shadow(till, 5.1, 3.8, 0, 0.03);
  box(till, 3.66, 1.05, 2.52, 0.23, base, 0, -0.17, 0);
  box(till, 3.75, 0.79, 2.6, 0.24, dark, 0, 0.55, 0);
  box(till, 3.59, 0.07, 2.55, 0.03, black, 0, 0.19, 0);
  box(till, 3.22, 0.11, 0.44, 0.05, black, 0, 0.95, -0.35);
  box(till, 2.95, 0.04, 0.055, 0.01, silver, 0, 1.01, -0.19);
  for (let i = 0; i < 13; i++)
    box(till, 0.026, 0.41, 0.054, 0.013, black, 1.83, -0.18, 0.72 - i * 0.12);
  box(till, 1.77, 0.55, 0.09, 0.04, black, -0.6, -0.16, 1.26);
  const screens = ["5.00 XLM", "SDK READY", "SCAN QR", "PENDING", "PAID"].map(
    display,
  );
  const screen = flat(till, 1.56, 0.395, screens[0]!, -0.6, -0.16, 1.31);
  for (let i = 0; i < 3; i++) {
    box(
      till,
      0.33,
      0.13,
      0.42,
      0.055,
      i === 2 ? pop : silver,
      0.55 + i * 0.43,
      1,
      0.59,
    );
  }
  for (let i = 0; i < 3; i++)
    box(
      till,
      0.085,
      0.024,
      0.35,
      0.01,
      pop,
      -1.38 + i * 0.16,
      0.958,
      0.6,
    ).rotation.y = -0.28;
  for (let i = 0; i < 2; i++)
    disc(
      till,
      0.065,
      0.028,
      i === 0 ? pop : black,
      0.92 + 0.27 * i,
      -0.16,
      1.27,
    ).rotation.x = pi / 2;
  const paper = new T.PlaneGeometry(2.58, 3.95, 76, 68),
    sheets = [0, 1, 2, 3, 4].map(print),
    paperMat = new T.MeshStandardMaterial({
      side: T.DoubleSide,
      map: sheets[0],
      roughness: 1,
      emissive: "#302f28",
    });
  const slip = mesh(till, paper, paperMat, 0, 1, -0.35);
  const positions = paper.attributes.position!,
    uv = paper.attributes.uv!;
  function curl(f: number) {
    for (let i = 0; i < positions.count; i++) {
      const u = uv.getX(i) - 0.5,
        v = uv.getY(i);
      positions.setXYZ(
        i,
        2.58 * u,
        (v * 3.93 + (v > 0.999 && i % 2 ? 0.055 : 0)) * (1 - 0.12 * f),
        -0.34 * Math.sin(4 * v) +
          0.45 * v * v +
          0.13 * u * v +
          f * 1.1 * Math.sin(6 * v),
      );
    }
    positions.needsUpdate = true;
    paper.computeVertexNormals();
  }
  shadow(cup, 3.6, 3, 0.12, 0.02);
  disc(cup, 1.15, 0.095, white, 0, -0.61, 0);
  disc(cup, 0.94, 0.06, mat("#d6daca"), 0, -0.54, 0);
  const body = mesh(
    cup,
    new T.CylinderGeometry(0.8, 0.56, 1.08, 80),
    pop,
    0,
    0.03,
    0,
  );
  mesh(cup, new T.TorusGeometry(0.38, 0.095, 16, 48), pop, -0.78, 0.07, 0);
  mesh(
    cup,
    new T.TorusGeometry(0.766, 0.055, 16, 80),
    white,
    0,
    0.588,
    0,
  ).rotation.x = pi / 2;
  const coffee = paint(512, 512, (c) => {
    const grd = c.createRadialGradient(245, 245, 0, 245, 245, 260);
    grd.addColorStop(0, "#e1a266");
    grd.addColorStop(0.88, "#b86a31");
    grd.addColorStop(1, "#6e3715");
    c.fillStyle = grd;
    c.fillRect(0, 0, 512, 512);
    c.fillStyle = cream;
    c.translate(256, 242);
    c.rotate(-0.43);
    for (let i = 0; i < 7; i++) {
      for (const s of [-1, 1]) {
        c.beginPath();
        c.ellipse(
          s * (81 - i * 9),
          103 - i * 35,
          100 - i * 10,
          20,
          s * -0.34,
          0,
          pi * 2,
        );
        c.fill();
      }
    }
    c.beginPath();
    c.ellipse(0, 15, 9, 180, 0, 0, pi * 2);
    c.fill();
  });
  mesh(
    cup,
    new T.CircleGeometry(0.723, 80),
    new T.MeshBasicMaterial({ map: coffee }),
    0,
    0.607,
    0,
  ).rotation.x = -pi / 2;
  shadow(phone, 3, 2, 0, 0);
  box(phone, 1.94, 3.8, 0.22, 0.11, silver, 0, 0, 0);
  box(phone, 1.89, 3.74, 0.19, 0.09, black, 0, 0, 0.04);
  const phoneMaps = [
    "No service",
    "Tillbeam",
    "Sign offline",
    "Signed",
    "Confirmed",
  ].map((t, i) =>
    paint(480, 950, (c) => {
      c.fillStyle = i === 4 ? lime : cream;
      c.fillRect(0, 0, 480, 950);
      text(c, "Tillbeam", 33, 80, 40);
      text(c, "TESTNET", 34, 248, 32, ink, true);
      text(c, "5 XLM", 26, 374, 121);
      text(c, "Oat latte", 34, 452, 56);
      c.fillStyle = ink;
      c.fillRect(28, 704, 424, 136);
      text(c, t, 54, 792, 53, cream);
    }),
  );
  const face = flat(phone, 1.74, 3.48, phoneMaps[0]!, 0, 0, 0.141);
  scene.add(new T.HemisphereLight("#fffef6", "#d5eddb", 1.85));
  const light = new T.DirectionalLight("#fff4da", 2.03);
  light.position.set(-4, 7, 3);
  scene.add(light);
  const edge = new T.DirectionalLight("#d7ffec", 2);
  edge.position.set(3, 3, -4);
  scene.add(edge);
  let last = -1;
  function draw(p: number) {
    const step = Math.round(4 * p),
      f = Math.sin(p * 4 * pi) ** 2;
    const slide = T.MathUtils.smoothstep(p, 0.26, 0.56);
    world.rotation.y = -0.38 + 0.45 * Math.sin(p * 5);
    world.position.set(0.58 - 0.75 * slide, -0.1, 0);
    till.rotation.x = -0.11 * Math.sin(p * pi);
    till.position.x = 0.05 - 0.29 * slide;
    cup.position.set(-2.85 - 2 * slide, -0.03, 1.13);
    cup.rotation.y = -0.33;
    cup.scale.setScalar(Math.max(0.001, 1 - slide * 1.5));
    cup.visible = slide < 0.66;
    phone.scale.setScalar(0.001 + slide);
    phone.visible = slide > 0.01;
    phone.position.set(2.21, 1.17 + 0.27 * f, 1.21);
    phone.rotation.set(-0.34, 0.16, 0.12 - 0.19 * p);
    curl(f);
    paperMat.map = sheets[step]!;
    screen.material instanceof T.MeshBasicMaterial &&
      (screen.material.map = screens[step]!);
    if (face.material instanceof T.MeshBasicMaterial)
      face.material.map = phoneMaps[step]!;
    renderer.render(scene, camera);
    last = p;
    canvas.dataset.painted = String(p);
  }
  function size() {
    let w = canvas.clientWidth,
      h = canvas.clientHeight;
    if (!w || !h) return;
    renderer.setSize(w, h, false);
    let y = Math.max(7.5, (8.35 * h) / w) / 2;
    camera.top = y;
    camera.bottom = -y;
    camera.left = (-y * w) / h;
    camera.right = (y * w) / h;
    camera.updateProjectionMatrix();
    draw(last < 0 ? 0 : last);
  }
  size();
  const ro = new ResizeObserver(size);
  ro.observe(canvas);
  return {
    draw,
    dispose() {
      ro.disconnect();
      scene.traverse((o) => {
        if (o instanceof T.Mesh) {
          o.geometry.dispose();
          o.material.dispose();
        }
      });
      [...sheets, ...screens, ...phoneMaps, coffee, shade].forEach((t) =>
        t.dispose(),
      );
      renderer.dispose();
    },
  };
}
