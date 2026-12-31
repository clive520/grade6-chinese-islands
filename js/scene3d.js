import * as THREE from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";

/**
 * 3D 學習島群島場景管理器
 * 負責建立海域、7 座主題 3D 島嶼、粒子特效、鏡頭飛入動畫與點擊互動
 */
export class IslandScene3D {
  constructor(container, islandsData, onSelectIsland) {
    this.container = container;
    this.islandsData = islandsData;
    this.onSelectIsland = onSelectIsland;

    this.islandGroups = new Map(); // id -> { group, data, flag, beacon, particles, animFn, baseY, conquered }
    this.hitMeshes = [];
    this.confettiBursts = [];
    this.hoveredId = null;
    this.conqueredSet = new Set();
    this.finalUnlocked = false;

    this.camTargetPos = new THREE.Vector3(0, 21, 27);
    this.controlsTarget = new THREE.Vector3(0, 0, 0);
    this.isFlying = false;

    this.clock = new THREE.Clock();
    this.raycaster = new THREE.Raycaster();
    this.pointer = new THREE.Vector2(-99, -99);
    this.pointerDownPos = { x: 0, y: 0 };

    this._initRenderer();
    this._initLights();
    this._initOceanAndSky();
    this._buildAllIslands();
    this._bindEvents();
    this._animate();
  }

  _initRenderer() {
    const w = this.container.clientWidth || window.innerWidth;
    const h = this.container.clientHeight || window.innerHeight;

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color("#b8e1ff");
    this.scene.fog = new THREE.FogExp2("#cdeaff", 0.011);

    this.camera = new THREE.PerspectiveCamera(46, w / h, 0.1, 250);
    this.camera.position.copy(this.camTargetPos);

    this.renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: "high-performance" });
    this.renderer.setSize(w, h);
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.08;
    this.container.appendChild(this.renderer.domElement);

    this.controls = new OrbitControls(this.camera, this.renderer.domElement);
    this.controls.enableDamping = true;
    this.controls.dampingFactor = 0.06;
    this.controls.maxPolarAngle = Math.PI * 0.44;
    this.controls.minPolarAngle = Math.PI * 0.14;
    this.controls.minDistance = 10;
    this.controls.maxDistance = 46;
    this.controls.target.copy(this.controlsTarget);
  }

  _initLights() {
    const hemi = new THREE.HemisphereLight("#fffbeb", "#2b6cb0", 0.85);
    this.scene.add(hemi);

    const dir = new THREE.DirectionalLight("#fff5d6", 1.5);
    dir.position.set(18, 30, 16);
    dir.castShadow = true;
    dir.shadow.mapSize.set(2048, 2048);
    dir.shadow.camera.near = 5;
    dir.shadow.camera.far = 90;
    const d = 26;
    dir.shadow.camera.left = -d;
    dir.shadow.camera.right = d;
    dir.shadow.camera.top = d;
    dir.shadow.camera.bottom = -d;
    dir.shadow.bias = -0.0005;
    this.scene.add(dir);

    const rim = new THREE.DirectionalLight("#90cdf4", 0.45);
    rim.position.set(-20, 12, -18);
    this.scene.add(rim);
  }

  _initOceanAndSky() {
    // 動態低多邊形海面
    const oceanGeo = new THREE.PlaneGeometry(160, 160, 64, 64);
    oceanGeo.rotateX(-Math.PI / 2);
    this.oceanBaseY = new Float32Array(oceanGeo.attributes.position.count);
    for (let i = 0; i < this.oceanBaseY.length; i++) {
      this.oceanBaseY[i] = Math.random() * Math.PI * 2;
    }
    const oceanMat = new THREE.MeshStandardMaterial({
      color: "#2b9cd8",
      roughness: 0.28,
      metalness: 0.12,
      flatShading: true,
      transparent: true,
      opacity: 0.92
    });
    this.ocean = new THREE.Mesh(oceanGeo, oceanMat);
    this.ocean.position.y = -0.6;
    this.ocean.receiveShadow = true;
    this.scene.add(this.ocean);

    // 海底深色襯底
    const deepGeo = new THREE.PlaneGeometry(180, 180);
    deepGeo.rotateX(-Math.PI / 2);
    const deepMat = new THREE.MeshBasicMaterial({ color: "#145374" });
    const deep = new THREE.Mesh(deepGeo, deepMat);
    deep.position.y = -1.8;
    this.scene.add(deep);

    // 漂浮低多邊形白雲
    this.clouds = [];
    const cloudMat = new THREE.MeshStandardMaterial({ color: "#ffffff", flatShading: true, roughness: 0.9 });
    for (let i = 0; i < 10; i++) {
      const cg = new THREE.Group();
      const puffs = 3 + (i % 3);
      for (let p = 0; p < puffs; p++) {
        const m = new THREE.Mesh(new THREE.DodecahedronGeometry(1.1 + (p % 2) * 0.4, 0), cloudMat);
        m.position.set((p - 1) * 1.1, (p % 2) * 0.35, (p % 2 - 0.5) * 0.6);
        m.scale.set(1.2, 0.7, 0.9);
        cg.add(m);
      }
      const angle = (i / 10) * Math.PI * 2;
      const radius = 24 + (i % 3) * 8;
      cg.position.set(Math.cos(angle) * radius, 11 + (i % 3) * 2.2, Math.sin(angle) * radius);
      cg.userData = { angle, radius, speed: 0.015 + (i % 3) * 0.006 };
      this.scene.add(cg);
      this.clouds.push(cg);
    }
  }

  _createIslandBase(radius, topColor, cliffColor = "#a88b6b") {
    const g = new THREE.Group();

    // 沙灘外環
    const sand = new THREE.Mesh(
      new THREE.CylinderGeometry(radius * 1.08, radius * 1.22, 0.7, 9),
      new THREE.MeshStandardMaterial({ color: "#f6e0b5", flatShading: true, roughness: 0.9 })
    );
    sand.position.y = -0.35;
    sand.receiveShadow = true;
    sand.castShadow = true;
    g.add(sand);

    // 岩壁底座
    const cliff = new THREE.Mesh(
      new THREE.CylinderGeometry(radius * 0.96, radius * 1.06, 1.1, 8),
      new THREE.MeshStandardMaterial({ color: cliffColor, flatShading: true, roughness: 0.85 })
    );
    cliff.position.y = 0.25;
    cliff.receiveShadow = true;
    cliff.castShadow = true;
    g.add(cliff);

    // 頂部草地／主題地面
    const top = new THREE.Mesh(
      new THREE.CylinderGeometry(radius * 0.98, radius * 0.94, 0.35, 9),
      new THREE.MeshStandardMaterial({ color: topColor, flatShading: true, roughness: 0.8 })
    );
    top.position.y = 0.85;
    top.receiveShadow = true;
    top.castShadow = true;
    g.add(top);

    // 水面光環
    const ring = new THREE.Mesh(
      new THREE.RingGeometry(radius * 1.28, radius * 1.45, 32),
      new THREE.MeshBasicMaterial({ color: "#ffffff", transparent: true, opacity: 0.35, side: THREE.DoubleSide })
    );
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = -0.45;
    g.add(ring);

    return { baseGroup: g, beaconRing: ring };
  }

  _createFlag() {
    const flagGroup = new THREE.Group();
    const pole = new THREE.Mesh(
      new THREE.CylinderGeometry(0.06, 0.06, 2.4, 8),
      new THREE.MeshStandardMaterial({ color: "#f7fafc", metalness: 0.4, roughness: 0.3 })
    );
    pole.position.y = 1.2;
    flagGroup.add(pole);

    const finial = new THREE.Mesh(
      new THREE.SphereGeometry(0.14, 8, 8),
      new THREE.MeshStandardMaterial({ color: "#ecc94b", metalness: 0.6, roughness: 0.2 })
    );
    finial.position.y = 2.45;
    flagGroup.add(finial);

    const clothGeo = new THREE.BoxGeometry(1.1, 0.65, 0.06);
    clothGeo.translate(0.55, 0, 0);
    const cloth = new THREE.Mesh(
      clothGeo,
      new THREE.MeshStandardMaterial({ color: "#f59e0b", emissive: "#b45309", emissiveIntensity: 0.25, flatShading: true })
    );
    cloth.position.set(0, 2.0, 0);
    flagGroup.add(cloth);
    flagGroup.userData.cloth = cloth;
    flagGroup.visible = false;
    return flagGroup;
  }

  _createParticles(count, color, spreadXZ, minY, maxY, size = 0.14) {
    const geo = new THREE.BufferGeometry();
    const pos = new Float32Array(count * 3);
    const seeds = new Float32Array(count);
    for (let i = 0; i < count; i++) {
      pos[i * 3] = (Math.random() - 0.5) * spreadXZ;
      pos[i * 3 + 1] = minY + Math.random() * (maxY - minY);
      pos[i * 3 + 2] = (Math.random() - 0.5) * spreadXZ;
      seeds[i] = Math.random() * Math.PI * 2;
    }
    geo.setAttribute("position", new THREE.BufferAttribute(pos, 3));
    const mat = new THREE.PointsMaterial({ color, size, transparent: true, opacity: 0.88 });
    const pts = new THREE.Points(geo, mat);
    pts.userData = { seeds, minY, maxY, spreadXZ };
    return pts;
  }

  _buildAllIslands() {
    this.islandsData.forEach((data, idx) => {
      const [px, py, pz] = data.theme.pos;
      const isFinal = data.id === "island_final";
      const radius = isFinal ? 3.5 : 2.9;
      const topColors = {
        shoes: "#a3b18a",
        forest: "#40916c",
        castle: "#9ca3af",
        xmas: "#edf2f7",
        tea: "#81e6d9",
        orange: "#74c69d",
        lighthouse: "#e2e8f0"
      };
      const { baseGroup, beaconRing } = this._createIslandBase(radius, topColors[data.theme.kind] || "#74c69d");
      baseGroup.position.set(px, py, pz);

      // 依課文主題建構專屬 3D 地標與動畫
      const animFn = this._decorateIsland(baseGroup, data.theme.kind);

      // 征服旗幟
      const flag = this._createFlag();
      flag.position.set(isFinal ? 1.6 : 1.5, 0.95, -1.0);
      baseGroup.add(flag);

      // 隱形點擊感應球（擴大點擊熱區，平板更好點）
      const hitMesh = new THREE.Mesh(
        new THREE.CylinderGeometry(radius * 1.15, radius * 1.15, 4.8, 12),
        new THREE.MeshBasicMaterial({ visible: false })
      );
      hitMesh.position.y = 2.0;
      hitMesh.userData.islandId = data.id;
      baseGroup.add(hitMesh);
      this.hitMeshes.push(hitMesh);

      this.scene.add(baseGroup);
      this.islandGroups.set(data.id, {
        group: baseGroup,
        data,
        flag,
        beaconRing,
        animFn,
        baseY: py,
        phase: idx * 0.9
      });
    });
  }

  _decorateIsland(group, kind) {
    if (kind === "shoes") {
      // 第7課：溫馨鞋坊小屋 + 巨型立體皮鞋地標 + 暖燈籠粒子
      const house = new THREE.Group();
      const body = new THREE.Mesh(
        new THREE.BoxGeometry(1.5, 1.1, 1.3),
        new THREE.MeshStandardMaterial({ color: "#fef3c7", flatShading: true })
      );
      body.position.y = 1.55;
      body.castShadow = true;
      house.add(body);

      const roof = new THREE.Mesh(
        new THREE.ConeGeometry(1.3, 0.9, 4),
        new THREE.MeshStandardMaterial({ color: "#c05621", flatShading: true })
      );
      roof.position.y = 2.55;
      roof.rotation.y = Math.PI / 4;
      roof.castShadow = true;
      house.add(roof);

      const win = new THREE.Mesh(
        new THREE.BoxGeometry(0.45, 0.4, 0.08),
        new THREE.MeshStandardMaterial({ color: "#fbbf24", emissive: "#f59e0b", emissiveIntensity: 0.7 })
      );
      win.position.set(0, 1.6, 0.66);
      house.add(win);
      house.position.set(-0.9, 0, -0.4);
      group.add(house);

      // 立體皮鞋地標
      const shoe = new THREE.Group();
      const sole = new THREE.Mesh(
        new THREE.BoxGeometry(1.3, 0.18, 0.65),
        new THREE.MeshStandardMaterial({ color: "#4a3728", flatShading: true })
      );
      const upper = new THREE.Mesh(
        new THREE.BoxGeometry(0.85, 0.45, 0.56),
        new THREE.MeshStandardMaterial({ color: "#9c4221", flatShading: true })
      );
      upper.position.set(-0.18, 0.28, 0);
      const toe = new THREE.Mesh(
        new THREE.SphereGeometry(0.28, 8, 6),
        new THREE.MeshStandardMaterial({ color: "#9c4221", flatShading: true })
      );
      toe.scale.set(1.3, 0.85, 1);
      toe.position.set(0.35, 0.22, 0);
      shoe.add(sole, upper, toe);
      shoe.position.set(0.9, 1.15, 0.7);
      shoe.rotation.y = -0.5;
      group.add(shoe);

      const pts = this._createParticles(18, "#fcd34d", 3.6, 1.4, 3.8, 0.16);
      group.add(pts);
      return (t) => {
        shoe.position.y = 1.18 + Math.sin(t * 2.2) * 0.08;
        this._floatUpParticles(pts, 0.008);
      };
    }

    if (kind === "forest") {
      // 第8課：松林 + 狐狸與猛虎圖騰 + 森林薄霧
      const pineMat = new THREE.MeshStandardMaterial({ color: "#1b4332", flatShading: true });
      const trunkMat = new THREE.MeshStandardMaterial({ color: "#5c4033", flatShading: true });
      [[-1.3, -0.9, 1.2], [1.2, -1.1, 1.0], [-1.5, 0.9, 0.9], [1.4, 0.8, 1.1]].forEach(([x, z, s]) => {
        const tree = new THREE.Group();
        const tr = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.18, 0.7, 6), trunkMat);
        tr.position.y = 1.3;
        const c1 = new THREE.Mesh(new THREE.ConeGeometry(0.65 * s, 1.2 * s, 6), pineMat);
        c1.position.y = 2.0;
        const c2 = new THREE.Mesh(new THREE.ConeGeometry(0.48 * s, 0.9 * s, 6), pineMat);
        c2.position.y = 2.6;
        c1.castShadow = c2.castShadow = true;
        tree.add(tr, c1, c2);
        tree.position.set(x, 0, z);
        group.add(tree);
      });

      // 虎頭巨石圖騰與橘狐雕塑
      const tigerPillar = new THREE.Mesh(
        new THREE.BoxGeometry(0.85, 1.6, 0.75),
        new THREE.MeshStandardMaterial({ color: "#d97706", flatShading: true })
      );
      tigerPillar.position.set(0.3, 1.8, -0.2);
      tigerPillar.castShadow = true;
      group.add(tigerPillar);

      const fox = new THREE.Mesh(
        new THREE.ConeGeometry(0.38, 0.9, 5),
        new THREE.MeshStandardMaterial({ color: "#f97316", flatShading: true })
      );
      fox.position.set(-0.45, 1.45, 0.55);
      fox.castShadow = true;
      group.add(fox);

      const mist = this._createParticles(24, "#d8f3dc", 4.2, 1.2, 2.6, 0.22);
      group.add(mist);
      return (t) => {
        mist.rotation.y = t * 0.25;
        fox.position.y = 1.45 + Math.abs(Math.sin(t * 2.5)) * 0.12;
      };
    }

    if (kind === "castle") {
      // 第9課：西城諸葛古城樓 + 旌旗 + 旋轉八卦光環 + 孔明燈
      const wall = new THREE.Mesh(
        new THREE.BoxGeometry(2.4, 1.3, 1.8),
        new THREE.MeshStandardMaterial({ color: "#64748b", flatShading: true })
      );
      wall.position.y = 1.65;
      wall.castShadow = true;
      group.add(wall);

      const gate = new THREE.Mesh(
        new THREE.BoxGeometry(0.7, 0.85, 0.2),
        new THREE.MeshStandardMaterial({ color: "#1e293b" })
      );
      gate.position.set(0, 1.42, 0.85);
      group.add(gate);

      const roof = new THREE.Mesh(
        new THREE.ConeGeometry(1.75, 0.9, 4),
        new THREE.MeshStandardMaterial({ color: "#991b1b", flatShading: true })
      );
      roof.position.y = 2.75;
      roof.rotation.y = Math.PI / 4;
      roof.castShadow = true;
      group.add(roof);

      const bagua = new THREE.Mesh(
        new THREE.TorusGeometry(1.5, 0.06, 6, 8),
        new THREE.MeshStandardMaterial({ color: "#fbbf24", emissive: "#d97706", emissiveIntensity: 0.6 })
      );
      bagua.rotation.x = Math.PI / 2;
      bagua.position.y = 1.08;
      group.add(bagua);

      const lanterns = this._createParticles(16, "#fde047", 3.6, 2.0, 4.8, 0.18);
      group.add(lanterns);
      return (t) => {
        bagua.rotation.z = t * 0.6;
        this._floatUpParticles(lanterns, 0.01);
      };
    }

    if (kind === "xmas") {
      // 第10課：發光耶誕樹 + 雪屋 + 飄落雪花
      const tree = new THREE.Group();
      const matG = new THREE.MeshStandardMaterial({ color: "#15803d", flatShading: true });
      [0, 1, 2].forEach((lv) => {
        const cone = new THREE.Mesh(new THREE.ConeGeometry(1.1 - lv * 0.26, 1.1, 7), matG);
        cone.position.y = 1.6 + lv * 0.72;
        cone.castShadow = true;
        tree.add(cone);
      });
      const star = new THREE.Mesh(
        new THREE.OctahedronGeometry(0.24, 0),
        new THREE.MeshStandardMaterial({ color: "#fde047", emissive: "#eab308", emissiveIntensity: 0.9 })
      );
      star.position.y = 3.65;
      tree.add(star);
      tree.position.set(-0.5, 0, -0.2);
      group.add(tree);

      const cabin = new THREE.Mesh(
        new THREE.BoxGeometry(1.1, 0.9, 1.0),
        new THREE.MeshStandardMaterial({ color: "#9c4221", flatShading: true })
      );
      cabin.position.set(1.0, 1.45, 0.5);
      cabin.castShadow = true;
      group.add(cabin);

      const snow = this._createParticles(32, "#ffffff", 4.2, 1.2, 4.6, 0.14);
      group.add(snow);
      return (t) => {
        star.rotation.y = t * 1.5;
        this._fallDownParticles(snow, 0.016);
      };
    }

    if (kind === "tea") {
      // 第11課：歐式涼亭 + 巨型瓷器茶壺與茶杯 + 蒸氣粒子
      const teapot = new THREE.Group();
      const potBody = new THREE.Mesh(
        new THREE.SphereGeometry(0.7, 10, 8),
        new THREE.MeshStandardMaterial({ color: "#fdf2f8", roughness: 0.2, metalness: 0.1 })
      );
      potBody.scale.set(1.1, 0.85, 1.1);
      potBody.position.y = 1.65;
      potBody.castShadow = true;
      const lid = new THREE.Mesh(
        new THREE.SphereGeometry(0.22, 8, 6),
        new THREE.MeshStandardMaterial({ color: "#ec4899" })
      );
      lid.position.y = 2.28;
      const spout = new THREE.Mesh(
        new THREE.CylinderGeometry(0.08, 0.16, 0.65, 6),
        new THREE.MeshStandardMaterial({ color: "#fdf2f8" })
      );
      spout.position.set(0.75, 1.78, 0);
      spout.rotation.z = -0.7;
      teapot.add(potBody, lid, spout);
      teapot.position.set(-0.3, 0, 0);
      group.add(teapot);

      const cup = new THREE.Mesh(
        new THREE.CylinderGeometry(0.35, 0.22, 0.4, 10),
        new THREE.MeshStandardMaterial({ color: "#fbcfe8", flatShading: true })
      );
      cup.position.set(1.1, 1.22, 0.65);
      group.add(cup);

      const steam = this._createParticles(18, "#ffffff", 2.4, 2.0, 4.4, 0.16);
      group.add(steam);
      return (t) => {
        teapot.rotation.y = Math.sin(t * 0.8) * 0.25;
        this._floatUpParticles(steam, 0.014);
      };
    }

    if (kind === "orange") {
      // 第12課：結實纍纍橘樹群 + 採收木箱 + 暖陽金粉
      const leafMat = new THREE.MeshStandardMaterial({ color: "#2f855a", flatShading: true });
      const trunkMat = new THREE.MeshStandardMaterial({ color: "#744210", flatShading: true });
      const orangeMat = new THREE.MeshStandardMaterial({ color: "#f97316", emissive: "#ea580c", emissiveIntensity: 0.25 });

      [[-0.8, -0.4, 1.15], [0.85, -0.5, 1.0], [0.0, 0.8, 0.95]].forEach(([x, z, s]) => {
        const tree = new THREE.Group();
        const tr = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.2, 0.9, 6), trunkMat);
        tr.position.y = 1.4;
        const crown = new THREE.Mesh(new THREE.DodecahedronGeometry(0.85 * s, 0), leafMat);
        crown.position.y = 2.2;
        crown.castShadow = true;
        tree.add(tr, crown);

        // 掛滿立體橘子
        for (let k = 0; k < 5; k++) {
          const ang = (k / 5) * Math.PI * 2;
          const fruit = new THREE.Mesh(new THREE.SphereGeometry(0.14, 7, 7), orangeMat);
          fruit.position.set(Math.cos(ang) * 0.65 * s, 2.1 + (k % 2) * 0.3, Math.sin(ang) * 0.65 * s);
          tree.add(fruit);
        }
        tree.position.set(x, 0, z);
        group.add(tree);
      });

      const sunDust = this._createParticles(20, "#fbd38d", 3.8, 1.4, 4.0, 0.15);
      group.add(sunDust);
      return () => {
        this._floatUpParticles(sunDust, 0.008);
      };
    }

    // Final Lighthouse：期末總決戰燈塔
    const tower = new THREE.Mesh(
      new THREE.CylinderGeometry(0.55, 0.95, 3.6, 10),
      new THREE.MeshStandardMaterial({ color: "#f8fafc", flatShading: true })
    );
    tower.position.y = 2.75;
    tower.castShadow = true;
    group.add(tower);

    const stripe = new THREE.Mesh(
      new THREE.CylinderGeometry(0.72, 0.84, 0.9, 10),
      new THREE.MeshStandardMaterial({ color: "#ef4444", flatShading: true })
    );
    stripe.position.y = 2.4;
    group.add(stripe);

    const lanternRoom = new THREE.Mesh(
      new THREE.CylinderGeometry(0.58, 0.58, 0.7, 8),
      new THREE.MeshStandardMaterial({ color: "#fde047", emissive: "#f59e0b", emissiveIntensity: 1.0 })
    );
    lanternRoom.position.y = 4.85;
    group.add(lanternRoom);

    const cap = new THREE.Mesh(
      new THREE.ConeGeometry(0.72, 0.65, 8),
      new THREE.MeshStandardMaterial({ color: "#1e40af", flatShading: true })
    );
    cap.position.y = 5.5;
    group.add(cap);

    // 旋轉光束
    const beamPivot = new THREE.Group();
    beamPivot.position.y = 4.85;
    const beamGeo = new THREE.ConeGeometry(1.8, 9, 12, 1, true);
    beamGeo.translate(0, -4.5, 0);
    beamGeo.rotateZ(Math.PI / 2);
    const beamMat = new THREE.MeshBasicMaterial({
      color: "#fef08a",
      transparent: true,
      opacity: 0.22,
      side: THREE.DoubleSide,
      depthWrite: false
    });
    const beam = new THREE.Mesh(beamGeo, beamMat);
    beamPivot.add(beam);
    group.add(beamPivot);
    group.userData.beamPivot = beamPivot;

    return (t) => {
      beamPivot.visible = this.finalUnlocked;
      if (this.finalUnlocked) {
        beamPivot.rotation.y = t * 1.1;
      }
    };
  }

  _floatUpParticles(pts, speed) {
    const pos = pts.geometry.attributes.position;
    const { minY, maxY } = pts.userData;
    for (let i = 0; i < pos.count; i++) {
      let y = pos.getY(i) + speed;
      if (y > maxY) y = minY;
      pos.setY(i, y);
    }
    pos.needsUpdate = true;
  }

  _fallDownParticles(pts, speed) {
    const pos = pts.geometry.attributes.position;
    const { minY, maxY } = pts.userData;
    for (let i = 0; i < pos.count; i++) {
      let y = pos.getY(i) - speed;
      if (y < minY) y = maxY;
      pos.setY(i, y);
    }
    pos.needsUpdate = true;
  }

  setConqueredIslands(conqueredArray) {
    this.conqueredSet = new Set(conqueredArray || []);
    const regularCount = this.islandsData.filter((d) => d.id !== "island_final" && this.conqueredSet.has(d.id)).length;
    this.finalUnlocked = regularCount >= 6 || this.conqueredSet.has("island_final");

    this.islandGroups.forEach((item, id) => {
      const done = this.conqueredSet.has(id);
      item.flag.visible = done;
      item.beaconRing.material.color.set(done ? "#fbbf24" : (id === "island_final" && !this.finalUnlocked ? "#94a3b8" : "#ffffff"));
      item.beaconRing.material.opacity = done ? 0.78 : 0.3;
    });
  }

  celebrateIsland(id) {
    const item = this.islandGroups.get(id);
    if (!item) return;
    const origin = item.group.position.clone().add(new THREE.Vector3(0, 3.2, 0));
    const count = 48;
    const geo = new THREE.BufferGeometry();
    const pos = new Float32Array(count * 3);
    const vel = [];
    for (let i = 0; i < count; i++) {
      pos[i * 3] = origin.x;
      pos[i * 3 + 1] = origin.y;
      pos[i * 3 + 2] = origin.z;
      vel.push(new THREE.Vector3((Math.random() - 0.5) * 0.25, 0.14 + Math.random() * 0.22, (Math.random() - 0.5) * 0.25));
    }
    geo.setAttribute("position", new THREE.BufferAttribute(pos, 3));
    const mat = new THREE.PointsMaterial({ color: "#fde047", size: 0.28, transparent: true, opacity: 1 });
    const burst = new THREE.Points(geo, mat);
    this.scene.add(burst);
    this.confettiBursts.push({ mesh: burst, vel, life: 1.0 });
  }

  flyToIsland(id) {
    const item = this.islandGroups.get(id);
    if (!item) return;
    const p = item.group.position;
    this.controlsTarget.set(p.x, p.y + 1.4, p.z);
    this.camTargetPos.set(p.x, p.y + 6.5, p.z + 9.5);
    this.isFlying = true;
  }

  resetCamera() {
    this.controlsTarget.set(0, 0, 0);
    this.camTargetPos.set(0, 21, 27);
    this.isFlying = true;
  }

  getProjectedLabels() {
    const w = this.container.clientWidth || window.innerWidth;
    const h = this.container.clientHeight || window.innerHeight;
    const labels = [];
    this.islandGroups.forEach((item, id) => {
      const worldPos = item.group.position.clone().add(new THREE.Vector3(0, id === "island_final" ? 6.2 : 4.1, 0));
      worldPos.project(this.camera);
      if (worldPos.z < 1) {
        labels.push({
          id,
          name: item.data.name,
          lessonNum: item.data.lessonNum,
          x: (worldPos.x * 0.5 + 0.5) * w,
          y: (-worldPos.y * 0.5 + 0.5) * h,
          conquered: this.conqueredSet.has(id),
          locked: id === "island_final" && !this.finalUnlocked
        });
      }
    });
    return labels;
  }

  _bindEvents() {
    window.addEventListener("resize", () => {
      const w = this.container.clientWidth || window.innerWidth;
      const h = this.container.clientHeight || window.innerHeight;
      this.camera.aspect = w / h;
      this.camera.updateProjectionMatrix();
      this.renderer.setSize(w, h);
    });

    const dom = this.renderer.domElement;
    dom.addEventListener("pointermove", (e) => {
      const rect = dom.getBoundingClientRect();
      this.pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      this.pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
      this.raycaster.setFromCamera(this.pointer, this.camera);
      const hits = this.raycaster.intersectObjects(this.hitMeshes, false);
      this.hoveredId = hits.length > 0 ? hits[0].object.userData.islandId : null;
      dom.style.cursor = this.hoveredId ? "pointer" : "grab";
    });

    dom.addEventListener("pointerdown", (e) => {
      this.pointerDownPos = { x: e.clientX, y: e.clientY };
      this.isFlying = false;
    });

    dom.addEventListener("pointerup", (e) => {
      const dx = e.clientX - this.pointerDownPos.x;
      const dy = e.clientY - this.pointerDownPos.y;
      if (Math.hypot(dx, dy) > 8) return; // 拖曳旋轉鏡頭不觸發點擊
      const rect = dom.getBoundingClientRect();
      this.pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      this.pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
      this.raycaster.setFromCamera(this.pointer, this.camera);
      const hits = this.raycaster.intersectObjects(this.hitMeshes, false);
      if (hits.length > 0 && this.onSelectIsland) {
        this.onSelectIsland(hits[0].object.userData.islandId);
      }
    });
  }

  _animate() {
    requestAnimationFrame(() => this._animate());
    const dt = this.clock.getDelta();
    const t = this.clock.elapsedTime;

    // 1. 海浪起伏
    const pos = this.ocean.geometry.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i);
      const z = pos.getZ(i);
      const offset = this.oceanBaseY[i];
      pos.setY(i, Math.sin(x * 0.25 + t * 1.4 + offset * 0.2) * 0.14 + Math.cos(z * 0.25 + t * 1.1) * 0.12);
    }
    pos.needsUpdate = true;

    // 2. 雲朵緩慢繞行
    this.clouds.forEach((c) => {
      c.userData.angle += c.userData.speed * dt;
      c.position.x = Math.cos(c.userData.angle) * c.userData.radius;
      c.position.z = Math.sin(c.userData.angle) * c.userData.radius;
    });

    // 3. 各島浮動、旗幟飄動與主題動畫
    this.islandGroups.forEach((item, id) => {
      const hoverBoost = this.hoveredId === id ? 0.32 : 0;
      const targetY = item.baseY + Math.sin(t * 1.3 + item.phase) * 0.12 + hoverBoost;
      item.group.position.y += (targetY - item.group.position.y) * 0.1;
      if (item.flag.visible && item.flag.userData.cloth) {
        item.flag.userData.cloth.rotation.y = Math.sin(t * 4.5 + item.phase) * 0.22;
      }
      if (item.animFn) item.animFn(t);
    });

    // 4. 慶祝粒子更新
    for (let i = this.confettiBursts.length - 1; i >= 0; i--) {
      const b = this.confettiBursts[i];
      b.life -= dt * 0.65;
      if (b.life <= 0) {
        this.scene.remove(b.mesh);
        this.confettiBursts.splice(i, 1);
        continue;
      }
      const p = b.mesh.geometry.attributes.position;
      for (let k = 0; k < p.count; k++) {
        b.vel[k].y -= 0.006;
        p.setXYZ(k, p.getX(k) + b.vel[k].x, p.getY(k) + b.vel[k].y, p.getZ(k) + b.vel[k].z);
      }
      p.needsUpdate = true;
      b.mesh.material.opacity = b.life;
    }

    // 5. 平滑鏡頭飛入
    if (this.isFlying) {
      this.camera.position.lerp(this.camTargetPos, 0.07);
      this.controls.target.lerp(this.controlsTarget, 0.08);
      if (this.camera.position.distanceTo(this.camTargetPos) < 0.15) {
        this.isFlying = false;
      }
    }

    this.controls.update();
    this.renderer.render(this.scene, this.camera);
  }
}
