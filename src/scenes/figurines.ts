import * as THREE from "three";

// A room changes the livery, never the identity or position in the collection.
export const FIGURES = [
  "Pip the Fox", "Star Lantern", "Bramble Bear", "Royal Crown", "Luna Owl", "Ruby Potion",
  "Mint Dragon", "Dawn Sword", "Prince Frog", "Fairy Mushroom", "Plum Bat", "Treasure Chest",
  "Clover Bunny", "Sand Clock", "Velvet Cat", "Golden Harp", "Cloud Unicorn", "Wish Key",
  "Blue Whale", "Rose Teapot", "Boo the Ghost", "Wizard Hat", "Honey Bee", "Spellbook",
] as const;

const ribbons = [0x12b6be, 0xfa476e, 0x6175f9, 0xff8640, 0xa369ff, 0x57c548];
const gold = 0xffb527, lemon = 0xffed87, bronze = 0xb95716, plum = 0x472453;
const ink = 0x201729, milk = 0xfff2d0, pink = 0xff8890, ruby = 0xed2447, sky = 0x86e8ff;
const sides = [-1, 1];
type Point = [number, number];

/** Small, reusable clay shapes. No GPU resources are shared across scene lifetimes. */
function workshop(ribbon: number) {
  const model = new THREE.Group();
  const paints = new Map<number, THREE.MeshStandardMaterial>();
  const sphere = new THREE.SphereGeometry(1, 16, 12);

  function place(geometry: THREE.BufferGeometry, color: number, x: number, y: number, z: number) {
    let paint = paints.get(color);
    if (!paint) {
      const metal = color === gold || color === bronze;
      paint = new THREE.MeshStandardMaterial({
        color, roughness: metal ? .27 : .48, metalness: metal ? .28 : 0,
        emissive: color, emissiveIntensity: color === lemon ? .65 : .13,
      });
      paints.set(color, paint);
    }
    const piece = new THREE.Mesh(geometry, paint);
    piece.position.set(x, y, z);
    model.add(piece);
    return piece;
  }

  // Bake angled pieces so their bounds hug the outline, even with very long ears.
  function ball(c: number, x: number, y: number, z: number, rx: number, ry = rx, rz = rx, tilt = 0) {
    if (tilt) return place(sphere.clone().scale(rx, ry, rz).rotateZ(tilt), c, x, y, z);
    const bead = place(sphere, c, x, y, z);
    bead.scale.set(rx, ry, rz);
    return bead;
  }
  function tier(c: number, y: number, top: number, bottom: number, height: number, facets = 24) {
    return place(new THREE.CylinderGeometry(top, bottom, height, facets), c, 0, y, 0);
  }
  function hoop(c: number, x: number, y: number, z: number, radius: number, tube: number, flat = false) {
    const torus = new THREE.TorusGeometry(radius, tube, 8, 32);
    if (flat) torus.rotateX(Math.PI / 2);
    return place(torus, c, x, y, z);
  }
  function line(c: number, z: number, thickness: number, points: Point[]) {
    const path = new THREE.CatmullRomCurve3(points.map(([x, y]) => new THREE.Vector3(x, y, z)));
    return place(new THREE.TubeGeometry(path, points.length * 4, thickness, 6), c, 0, 0, 0);
  }
  function cut(c: number, z: number, depth: number, points: Point[], bevel = .025) {
    const shape = new THREE.Shape(points.map(([x, y]) => new THREE.Vector2(x, y)));
    const relief = new THREE.ExtrudeGeometry(shape, {
      depth, bevelSize: bevel, bevelThickness: bevel, bevelSegments: 2,
    });
    return place(relief.translate(0, 0, -depth / 2), c, 0, 0, z);
  }
  function block(c: number, x: number, y: number, z: number, w: number, h: number, d: number) {
    const a = w / 2, b = h / 2;
    const part = cut(c, z, d, [[-a, -b], [a, -b], [a, b], [-a, b]], Math.min(.035, a / 2, b / 2));
    part.position.set(x, y, z);
    return part;
  }
  function star(c: number, x: number, y: number, z: number, r: number) {
    const points: Point[] = [[0, 1], [.29, .38], [.96, .3], [.49, -.15], [.6, -.82],
      [0, -.5], [-.6, -.82], [-.49, -.15], [-.96, .3], [-.29, .38]];
    cut(c, z, .24 * r, points.map(([a, b]) => [x + r * a, y + r * b]), .07 * r);
  }
  function jewel(c: number, x: number, y: number, z: number, r: number) {
    const gem = place(new THREE.OctahedronGeometry(r), c, x, y, z);
    gem.scale.set(.8, 1.12, .58);
    ball(0xffffff, x - r * .19, y + r * .27, z + r * .3, r * .105);
  }
  function eyes(dx: number, y: number, z: number, r = .078) {
    for (const side of sides) {
      const x = side * dx;
      ball(ink, x, y, z, r, r * 1.25, r * .64);
      ball(0xffffff, x - r * .25, y + r * .42, z + r * .56, r * .32);
    }
  }
  function smile(y: number, z: number, r: number) {
    line(ink, z, .018, [[-r, y], [0, y - r * .43], [r, y]]);
  }
  function bow(x: number, y: number, z: number) {
    for (const s of sides) ball(ribbon, x + s * .125, y, z, .139, .105, .068, s * .28);
    ball(gold, x, y, z + .04, .082);
  }
  function seated(fur: number, bib: number, paws: number) {
    ball(fur, 0, .49, 0, .405, .49, .35);
    ball(bib, 0, .415, .228, .286, .332, .151);
    for (const s of sides) {
      ball(fur, .319 * s, .478, .19, .113, .25, .126, .38 * s);
      ball(paws, .208 * s, .124, .244, .175, .124, .205);
    }
  }
  function ears(fur: number, lining: number) {
    for (const s of sides) {
      cut(fur, 0, .19, [[s * .16, 1.405], [s * .56, 1.813], [s * .55, 1.28]], .052);
      cut(lining, .157, .021, [[s * .29, 1.443], [s * .517, 1.707], [s * .51, 1.349]], .018);
    }
  }
  return { model, ribbon, ball, tier, hoop, line, cut, block, star, jewel, eyes, smile, bow, seated, ears };
}

type Clay = ReturnType<typeof workshop>;

function fox({ ball, ribbon, ears, seated, eyes, smile, star }: Clay) {
  const coat = 0xff6925, socks = 0x582836;
  // A sweeping brush tail, black-tipped ears and a scarf pinned with a star.
  ball(coat, .52, .474, -.17, .221, .48, .215, -.595);
  ball(milk, .762, .84, -.17, .155, .253, .155, -.307);
  seated(coat, milk, socks);
  ball(ribbon, 0, .782, .025, .439, .133, .395);
  ball(ribbon, -.339, .596, .29, .116, .24, .068, -.48);
  star(lemon, -.261, .74, .38, .093);
  ears(socks, pink);
  ball(coat, 0, 1.198, 0, .626, .481, .465);
  for (const s of sides) {
    ball(coat, s * .456, 1.072, .045, .235, .167, .26, s * .245);
    ball(milk, s * .231, 1.024, .319, .323, .169, .15, s * .243);
    ball(pink, s * .373, 1.104, .465, .078, .038, .021);
    ball(socks, s * .257, 1.409, .384, .067, .022, .027, s * -.21);
  }
  eyes(.229, 1.238, .429, .078);
  ball(milk, 0, 1.043, .432, .167, .152, .157);
  ball(ink, 0, 1.127, .562, .1, .071, .073);
  ball(milk, -.03, 1.152, .629, .018);
  smile(1.017, .578, .073);
}

function lantern({ ball, tier, hoop, ribbon, star, jewel }: Clay) {
  const enamel = 0x273e78;
  hoop(gold, 0, 1.621, 0, .242, .047);
  tier(enamel, .108, .46, .527, .21, 8);
  tier(gold, .054, .545, .531, .083, 8);
  tier(gold, .238, .47, .56, .109, 8);
  tier(0xff9522, .68, .409, .357, .83, 8);
  ball(lemon, 0, .66, .012, .413, .471, .411);
  for (const s of sides) {
    for (const z of [-.24, .24]) ball(enamel, s * .366, .689, z, .054, .514, .054, -.084 * s);
    ball(gold, s * .411, 1.11, .195, .08);
    ball(gold, s * .364, .266, .233, .075);
  }
  tier(enamel, 1.134, .518, .554, .126, 8);
  tier(gold, 1.097, .566, .58, .052, 8);
  tier(ribbon, 1.322, .111, .531, .269, 8);
  tier(gold, 1.472, .19, .21, .08, 8);
  ball(enamel, 0, 1.526, 0, .11);
  star(enamel, 0, .693, .443, .35);
  star(lemon, 0, .693, .491, .266);
  jewel(ribbon, 0, .69, .555, .104);
}

function bear({ seated, ball, eyes, smile, bow, tier, ribbon }: Clay) {
  const fur = 0xb46131, honey = 0xffc077;
  seated(fur, honey, fur);
  for (const s of sides) {
    ball(fur, s * .436, 1.487, 0, .224, .225, .13);
    ball(0x73362f, s * .436, 1.479, .101, .143, .148, .073);
    ball(honey, .214 * s, .139, .423, .1, .069, .039);
  }
  ball(fur, 0, 1.176, 0, .631, .514, .473);
  ball(honey, 0, 1.072, .444, .268, .204, .117);
  eyes(.246, 1.249, .437, .086);
  ball(ink, 0, 1.143, .558, .125, .086, .059);
  smile(1.057, .554, .088);
  for (const s of sides) {
    ball(pink, s * .37, 1.113, .379, .104, .054, .038);
    ball(0x572539, s * .264, 1.418, .364, .073, .028, .026, s * -.32);
  }
  bow(0, .727, .365);
  // Miniature tilted top hat with a contrasting silk hatband.
  ball(plum, -.134, 1.636, .037, .288, .052, .23, .17);
  const hat = tier(plum, 1.733, .19, .154, .214).geometry;
  hat.rotateZ(.17).translate(-.153, 0, .037);
  const band = tier(ribbon, 1.69, .178, .172, .066).geometry;
  band.rotateZ(.17).translate(-.146, 0, .037);
}

function crown({ tier, hoop, ball, cut, jewel, ribbon }: Clay) {
  // A velvet cap inside a scalloped coronet, with front and back points.
  tier(bronze, .222, .649, .59, .369);
  tier(gold, .232, .661, .623, .267);
  hoop(gold, 0, .085, 0, .62, .067, true);
  hoop(lemon, 0, .38, 0, .65, .041, true);
  ball(0xbb174c, 0, .596, 0, .628, .59, .628);
  for (const s of sides) {
    const flank = cut(gold, 0, .32, [[s * .403, .323], [s * .65, .326], [s * .866, 1.127], [s * .39, .661]], .04);
    flank.scale.z = 1.18;
    ball(lemon, s * .867, 1.146, 0, .103);
    for (const z of [-.451, .451]) {
      cut(gold, z, .152, [[s * .09, .343], [s * .534, .332], [s * .473, .996], [s * .235, .586]]);
      ball(gold, s * .474, 1.038, z, .087);
    }
    jewel(ribbon, s * .474, .237, .465, .118);
    ball(lemon, s * .252, .24, .61, .055);
  }
  cut(gold, .591, .138, [[-.285, .343], [-.239, .639], [0, 1.418], [.239, .639], [.285, .343]]);
  ball(lemon, 0, 1.446, .591, .104);
  ball(bronze, 0, .606, .679, .226, .266, .061);
  jewel(ruby, 0, .623, .745, .225);
  ball(lemon, 0, .205, .648, .077);
}

function owl({ ball, eyes, cut, star, ribbon, jewel }: Clay) {
  const feathers = 0x6950ae, wings = 0x463376, iris = 0xff9e25;
  ball(feathers, 0, .701, 0, .546, .687, .432);
  ball(milk, 0, .565, .272, .4, .427, .172);
  for (const s of sides) {
    ball(wings, s * .476, .593, 0, .196, .445, .229, .314 * s);
    ball(ribbon, s * .524, .674, .159, .109, .265, .075, .325 * s);
    ball(iris, s * .212, .104, .218, .178, .1, .178);
    cut(wings, 0, .193, [[s * .163, 1.413], [s * .57, 1.812], [s * .529, 1.238]], .039);
    for (const y of [.363, .532]) ball(0xf1b976, s * .114, y, .435, .053, .086, .031, s * -.48);
  }
  ball(feathers, 0, 1.197, 0, .676, .546, .46);
  for (const s of sides) {
    ball(milk, s * .26, 1.216, .325, .324, .34, .144);
    ball(iris, s * .258, 1.243, .449, .218, .217, .063);
    ball(pink, s * .412, 1.04, .433, .071, .038, .028);
  }
  eyes(.258, 1.253, .501, .15);
  jewel(gold, 0, 1.077, .5, .135);
  star(lemon, 0, 1.578, .336, .097);
}

function potion({ ball, tier, hoop, ribbon, cut, line }: Clay) {
  // Opaque enamel with a faceted collar and painted reflections: no alpha sorting.
  ball(0xdc1247, 0, .635, 0, .639, .633, .639);
  tier(0xff5173, 1.124, .228, .485, .168);
  tier(sky, 1.33, .221, .233, .313);
  tier(0xb76235, 1.658, .215, .166, .278, 12);
  tier(0xf4a35c, 1.8, .209, .224, .042, 12);
  hoop(gold, 0, 1.506, 0, .236, .075, true);
  hoop(ribbon, 0, 1.243, 0, .262, .072, true);
  hoop(gold, 0, .124, 0, .367, .046, true);
  line(gold, .527, .021, [[-.313, 1.167], [-.189, 1.011], [0, .899], [.189, 1.011], [.313, 1.167]]);
  for (const s of sides) line(gold, .403, .023, [[s * .171, 1.25], [s * .287, 1.181], [s * .313, 1.167]]).scale.z = 1.28;
  hoop(gold, 0, .888, .562, .067, .025);
  const heart: Point[] = [[0, .403], [-.236, .637], [-.23, .754], [-.142, .82], [-.06, .811], [0, .757],
    [.06, .811], [.142, .82], [.23, .754], [.236, .637]];
  cut(gold, .616, .057, heart);
  cut(ribbon, .677, .024, heart.map(([x, y]) => [x * .76, .641 + (y - .641) * .76]), .011);
  ball(milk, -.098, .701, .704, .028);
  ball(milk, -.352, .904, .459, .065, .143, .047, -.62);
  ball(milk, -.481, .727, .423, .043);
  ball(0xff91b5, .409, .372, .416, .059);
  ball(0xff91b5, .469, .505, .427, .027);
}

function dragon({ seated, ball, cut, eyes, ribbon, smile, jewel }: Clay) {
  const mint = 0x1bc69d;
  seated(mint, lemon, mint);
  for (const s of sides) {
    cut(ribbon, -.178, .087, [[s * .18, .283], [s * .57, 1.001], [s * .98, 1.118],
      [s * .886, .787], [s * .91, .49], [s * .704, .561], [s * .582, .36]]);
    cut(gold, 0, .118, [[s * .195, 1.524], [s * .496, 1.94], [s * .467, 1.369]]);
    ball(mint, s * .545, 1.312, .045, .253, .097, .122, s * .562);
  }
  ball(mint, 0, 1.177, 0, .564, .49, .438);
  jewel(ribbon, 0, 1.513, .338, .114);
  eyes(.247, 1.278, .39, .095);
  ball(0x8df9c6, 0, 1.003, .405, .356, .193, .226);
  for (const s of sides) {
    ball(0x146554, s * .122, 1.093, .59, .042);
    cut(milk, .528, .052, [[s * .148, .903], [s * .217, .914], [s * .18, .808]], .008);
  }
  smile(.982, .625, .093);
}

function sword({ tier, ball, cut, ribbon, jewel, block }: Clay) {
  // Two differently coloured faces form the blade's central ridge.
  tier(0x526786, .106, .39, .467, .207, 7);
  for (const s of sides) {
    ball(0x8192ad, s * .269, .11, .111, .181, .114, .196);
    cut(s < 0 ? 0xb9f5ff : 0x4d9ce6, 0, .112,
      [[0, .126], [s * .167, .364], [s * .167, 1.316], [0, 1.378]], .01);
    cut(gold, 0, .169, [[0, 1.203], [s * .48, 1.129], [s * .61, 1.353], [s * .404, 1.292], [0, 1.436]]);
    ball(lemon, s * .61, 1.353, 0, .071);
  }
  block(milk, 0, .819, .066, .024, .794, .023);
  tier(plum, 1.58, .104, .104, .45, 10);
  for (const y of [1.444, 1.574, 1.704, 1.816]) tier(gold, y, .121, .121, .049);
  jewel(ribbon, 0, 1.302, .126, .156);
  ball(gold, 0, 1.915, 0, .16);
  jewel(ribbon, 0, 1.934, .139, .087);
}

function frog({ ball, eyes, smile, bow, cut, jewel }: Clay) {
  const green = 0x85d842;
  ball(green, 0, .56, 0, .473, .515, .395);
  ball(lemon, 0, .457, .26, .338, .375, .169);
  ball(green, 0, 1.017, 0, .724, .401, .465);
  for (const s of sides) {
    ball(0x52ae48, s * .491, .303, 0, .244, .328, .268, -s * .63);
    ball(green, s * .24, .366, .34, .114, .326, .126, s * .22);
    for (const x of [.19, .279, .374]) ball(green, s * x, .09, .414, .07, .071, .123);
    ball(green, s * .37, 1.312, .069, .276);
    ball(milk, s * .37, 1.338, .271, .214, .207, .12);
    ball(pink, s * .459, 1.003, .358, .123, .055, .04);
  }
  eyes(.37, 1.368, .371, .111);
  smile(1.025, .459, .191);
  bow(0, .632, .452);
  cut(gold, 0, .145, [[-.173, 1.379], [-.23, 1.644], [-.093, 1.559], [0, 1.765],
    [.093, 1.559], [.23, 1.644], [.173, 1.379]]);
  jewel(ruby, 0, 1.494, .112, .078);
}

function mushroom({ ball, tier, eyes, smile, ribbon, star }: Clay) {
  tier(milk, .511, .252, .395, .948);
  ball(milk, 0, .213, 0, .414, .219, .407);
  ball(0xffbe78, 0, .976, 0, .767, .152, .767);
  tier(ruby, 1.269, .435, .833, .511);
  ball(ruby, 0, 1.493, 0, .463, .28, .463);
  for (const s of sides) {
    ball(milk, s * .495, 1.197, .455, .128);
    ball(milk, s * .353, 1.539, .177, .086);
    ball(milk, s * .693, 1.125, -.271, .116);
    ball(ribbon, s * .432, .152, .065, .213, .086, .155, .498 * s);
  }
  ball(milk, -.066, 1.345, .559, .162, .155, .109);
  eyes(.146, .586, .285, .067);
  smile(.474, .332, .076);
  star(gold, .518, .231, .196, .124);
}

function bat({ ball, ears, eyes, smile, cut, line, bow }: Clay) {
  const dusk = 0x503078;
  ears(dusk, pink);
  ball(dusk, 0, .583, 0, .337, .481, .306);
  ball(0xc293f6, 0, .529, .178, .222, .318, .143);
  for (const s of sides) {
    cut(0x803caa, -.092, .125, [[s * .167, .497], [s * .546, 1.119], [s * .913, 1.276], [s * 1.065, 1.072],
      [s * 1.183, .598], [s * .971, .702], [s * .794, .418], [s * .619, .572], [s * .436, .321]]);
    line(plum, .002, .033, [[s * .391, .826], [s * .899, 1.278], [s * .805, .445]]);
    ball(plum, s * .152, .113, .064, .101, .118, .126);
    ball(0xd060b1, s * .443, 1.462, .17, .075, .181, .071, -.344 * s);
  }
  ball(dusk, 0, 1.19, 0, .546, .43, .389);
  eyes(.229, 1.234, .352, .104);
  smile(1.09, .381, .169);
  for (const s of sides) cut(milk, .382, .023, [[s * .074, 1.041], [s * .161, 1.076], [s * .105, .921]], .007);
  bow(0, .756, .341);
}

function chest({ block, ball, ribbon, jewel, star }: Clay) {
  const wood = 0x9f4027;
  block(wood, 0, .478, 0, 1.565, .74, .948);
  ball(wood, 0, .889, 0, .821, .454, .517);
  block(gold, 0, .827, 0, 1.636, .105, .991);
  block(bronze, 0, .728, 0, 1.628, .036, 1.011);
  block(gold, 0, .146, 0, 1.611, .075, .972);
  block(0xc56b36, 0, .489, .455, 1.507, .136, .033);
  for (const s of sides) {
    block(gold, s * .601, .456, 0, .105, .738, 1.012);
    ball(gold, s * .586, .897, 0, .101, .355, .451);
    for (const y of [.264, .615, .849]) ball(lemon, s * .606, y, .554, .046);
    for (const z of [-.348, .348]) ball(bronze, s * .613, .102, z, .151, .107, .121);
  }
  block(gold, 0, .681, .545, .324, .397, .079);
  ball(ink, 0, .737, .617, .081);
  block(ink, 0, .627, .622, .062, .122, .031);
  star(gold, 0, 1.142, .438, .18);
  jewel(ribbon, 0, 1.135, .495, .111);
}

function bunny({ ball, seated, eyes, bow, smile }: Clay) {
  const fur = 0xffe5dd;
  seated(fur, milk, fur);
  for (const s of sides) {
    const tilt = s < 0 ? .463 : -.14;
    ball(fur, s * .307, 1.799, 0, .206, .501, .153, tilt);
    ball(pink, s * .31, 1.816, .09, .113, .392, .081, tilt);
    ball(pink, s * .208, .134, .43, .086, .054, .039);
  }
  ball(fur, 0, 1.17, 0, .613, .487, .478);
  for (const s of sides) {
    ball(pink, s * .381, 1.083, .373, .09, .052, .042);
    ball(milk, s * .078, 1.096, .451, .117, .098, .078);
  }
  eyes(.251, 1.22, .434, .078);
  ball(0xd75f7e, 0, 1.136, .534, .067, .048, .035);
  smile(1.035, .503, .066);
  bow(.305, 1.582, .225);
}

function clock({ tier, ball, hoop, ribbon, jewel }: Clay) {
  for (const s of sides) {
    tier(plum, .917 + s * .814, .582, .582, .16);
    hoop(gold, 0, .917 + s * .793, 0, .577, .044, true);
    for (const x of [-.484, .484]) ball(gold, x, .917 + s * .644, 0, .108);
    tier(gold, .917, .046, .046, 1.41).position.x = s * .484;
    jewel(ribbon, 0, .917 + s * .813, .588, .101);
  }
  tier(sky, .578, .054, .428, .664);
  tier(sky, 1.256, .428, .054, .664);
  tier(lemon, .393, .297, .455, .314);
  tier(gold, 1.141, .29, .061, .431);
  tier(ribbon, .917, .109, .109, .108);
  for (const y of [.266, 1.568]) hoop(gold, 0, y, 0, .413, .055, true);
  ball(milk, -.207, 1.365, .219, .031, .132, .047, .527);
}

function cat({ ball, seated, eyes, ears, smile, line, ribbon }: Clay) {
  const grey = 0x58607f;
  line(grey, -.157, .093, [[.08, .181], [.544, .194], [.791, .555], [.644, .777]]);
  ball(milk, .649, .772, -.157, .097);
  seated(grey, milk, milk);
  ears(grey, pink);
  ball(grey, 0, 1.178, 0, .622, .476, .448);
  for (const s of sides) {
    ball(0x91fbd3, s * .237, 1.228, .412, .125, .146, .055);
    ball(milk, s * .094, 1.06, .417, .139, .112, .076);
    for (const delta of [-1, 1]) line(milk, .356, .016,
      [[s * .375, 1.047 + delta * .034], [s * .689, 1.048 + delta * .092]]);
  }
  eyes(.237, 1.232, .452, .074);
  ball(pink, 0, 1.111, .489, .074, .044, .037);
  smile(1.025, .487, .074);
  ball(ribbon, 0, .762, .067, .416, .09, .328);
  ball(gold, 0, .678, .401, .113);
  ball(ink, 0, .656, .511, .025);
}

function harp({ block, line, ball, jewel, star, ribbon, tier }: Clay) {
  tier(bronze, .115, .57, .645, .183);
  tier(gold, .216, .582, .611, .068);
  block(gold, -.521, .959, 0, .117, 1.443, .151);
  for (const y of [.341, 1.57]) ball(ribbon, -.521, y, 0, .132);
  line(gold, 0, .116, [[-.373, .196], [.284, .626], [.639, 1.335], [.572, 1.692], [.278, 1.749],
    [-.176, 1.476], [-.539, 1.738]]);
  const strings: Point[] = [[.274, 1.616], [.374, 1.507], [.45, 1.488], [.533, 1.545], [.622, 1.659], [.757, 1.753], [.971, 1.768]];
  strings.forEach(([bottom, top], i) => {
    const x = (i - 3) * .119;
    const wire = tier(lemon, (top + bottom) / 2, .018, .018, top - bottom);
    wire.position.x = x;
    ball(bronze, x, top, .109, .032);
  });
  star(lemon, -.522, 1.784, .097, .209);
  jewel(ribbon, .56, 1.649, .116, .121);
}

function unicorn({ seated, ball, tier, eyes, ribbon, star, smile }: Clay) {
  seated(milk, 0xffd1e5, 0xd184dc);
  for (const s of sides) {
    ball(milk, s * .426, 1.515, 0, .127, .26, .126, s * -.35);
    ball(pink, s * .427, 1.528, .088, .077, .172, .057, s * -.35);
  }
  for (const [n, c] of [ribbon, 0xf69ad3, 0xaa61df, sky].entries()) {
    ball(c, -.454 - n * .04, .312 + n * .178, -.121, .179, .252, .176, -.543);
    ball(c, .409 + n * .039, 1.457 - n * .194, -.061, .176, .284, .178, .419);
  }
  ball(milk, 0, 1.221, 0, .548, .462, .414);
  tier(gold, 1.872, .012, .147, .566, 9);
  for (const [n, r] of [.121, .09, .056].entries()) tier(lemon, 1.731 + n * .125, r, r + .014, .049, 9);
  ball(pink, 0, .982, .349, .34, .203, .183);
  eyes(.254, 1.237, .375, .084);
  for (const s of sides) ball(0xbb638c, s * .133, 1.014, .51, .035);
  smile(.947, .531, .077);
  ball(0xcf6edc, -.075, 1.561, .301, .306, .126, .109, -.286);
  star(lemon, .221, 1.55, .346, .126);
}

function key({ hoop, tier, ball, block, ribbon, star, jewel }: Clay) {
  hoop(gold, 0, 1.482, 0, .368, .093);
  hoop(lemon, 0, 1.484, 0, .287, .024);
  tier(gold, .569, .099, .097, 1.05, 12);
  for (const y of [.094, .354]) block(gold, .212, y, 0, .373, .097, .104);
  for (const y of [.514, .936, 1.062]) tier(bronze, y, .143, .143, .058);
  tier(ribbon, .996, .131, .131, .083);
  for (const s of sides) {
    ball(gold, s * .4, 1.466, 0, .13);
    jewel(ribbon, s * .4, 1.466, .115, .074);
  }
  star(gold, 0, 1.488, 0, .308);
  jewel(ribbon, 0, 1.488, .067, .155);
}

function whale({ ball, eyes, smile, line, ribbon, star }: Clay) {
  const ocean = 0x3287db;
  ball(ocean, 0, .604, 0, .833, .58, .625);
  ball(milk, 0, .345, .081, .719, .331, .559);
  for (const s of sides) {
    ball(ocean, s * .762, .351, .005, .159, .366, .151, s * .783);
    ball(ocean, s * .22, .821, -.732, .322, .15, .16, s * .602);
    ball(pink, s * .486, .518, .521, .113, .053, .046);
    line(sky, 0, .059, [[0, 1.141], [s * .114, 1.494], [s * .353, 1.617], [s * .503, 1.527]]);
    ball(sky, s * .508, 1.496, 0, .098, .129, .096, .516 * s);
    ball(ribbon, s * .678, 1.306, 0, .073);
  }
  ball(ocean, 0, .479, -.513, .28, .308, .356);
  ball(sky, 0, 1.761, 0, .085, .138, .085);
  eyes(.353, .684, .574, .087);
  smile(.527, .646, .151);
  star(lemon, .426, .966, .383, .089);
}

function teapot({ ball, hoop, line, tier, ribbon, bow }: Clay) {
  const china = 0xffa9b1;
  hoop(gold, .649, .779, 0, .358, .078);
  line(china, 0, .158, [[-.371, .448], [-.705, .666], [-.849, .995], [-1.034, 1.109]]);
  ball(gold, -1.019, 1.104, 0, .201, .084, .203, .794);
  ball(china, 0, .674, 0, .696, .614, .635);
  tier(gold, .126, .406, .467, .155);
  ball(ribbon, 0, 1.207, 0, .524, .202, .487);
  hoop(gold, 0, 1.167, 0, .497, .05, true);
  ball(gold, 0, 1.48, 0, .146);
  for (const s of sides) {
    ball(0x459c68, s * .246, .749, .59, .158, .068, .07, .67 * s);
    ball(ruby, s * .088, .787, .648, .139);
    ball(ruby, s * .082, .605, .648, .12);
  }
  ball(lemon, 0, .709, .76, .074);
  bow(0, .341, .566);
}

function ghost({ ball, tier, eyes, smile, bow, star }: Clay) {
  const mist = 0xe9ebff;
  ball(mist, 0, 1.003, 0, .641, .716, .502);
  tier(mist, .649, .62, .661, .809).scale.z = .759;
  for (const x of [-.474, -.168, .168, .474]) ball(mist, x, .252, 0, .205, .229, .299);
  for (const s of sides) {
    ball(mist, s * .671, .8, .067, .163, .321, .149, -.688 * s);
    ball(pink, s * .403, .964, .388, .112, .06, .04);
  }
  eyes(.252, 1.132, .459, .11);
  smile(1.015, .505, .124);
  bow(0, .692, .469);
  star(gold, .357, 1.57, .264, .133);
}

function hat({ ball, cut, hoop, tier, star, block, ribbon }: Clay) {
  const violet = 0x6439a6;
  ball(plum, 0, .19, 0, .932, .164, .81);
  ball(violet, 0, .257, 0, .918, .138, .798);
  tier(violet, .86, .225, .628, 1.124);
  cut(violet, 0, .323, [[-.277, 1.318], [.071, 1.783], [.539, 1.854], [.707, 1.593], [.404, 1.654], [.182, 1.299]]);
  tier(ribbon, .521, .502, .604, .281);
  hoop(gold, 0, .651, 0, .506, .025, true);
  block(gold, 0, .503, .589, .29, .227, .045);
  block(plum, 0, .503, .626, .177, .108, .017);
  star(lemon, .696, 1.515, .113, .138);
  star(gold, -.12, .964, .423, .158);
  star(lemon, .126, 1.217, .328, .087);
  star(gold, .272, .797, .394, .071);
}

function bee({ ball, tier, eyes, smile, line, ribbon, bow }: Clay) {
  const honey = 0xffbd24;
  ball(honey, 0, .512, 0, .389, .482, .364);
  for (const h of [.333, .624]) tier(ink, h, .373, .366, .118);
  for (const s of sides) {
    ball(sky, s * .512, .849, -.146, .233, .563, .125, -.835 * s);
    ball(0xb8f6fe, s * .496, .466, -.14, .318, .213, .108, -.367 * s);
    line(ink, 0, .032, [[s * .153, 1.496], [s * .256, 1.737], [s * .413, 1.827]]);
    ball(ribbon, s * .413, 1.827, 0, .1);
  }
  ball(ink, 0, 1.203, 0, .603, .491, .43);
  ball(honey, 0, 1.149, .173, .549, .422, .329);
  for (const s of sides) ball(pink, s * .348, 1.038, .421, .081, .044, .037);
  eyes(.227, 1.222, .472, .086);
  smile(1.108, .502, .115);
  bow(0, .738, .345);
}

function book({ block, ball, line, ribbon, star, jewel, cut }: Clay) {
  const leather = 0x633995;
  block(milk, 0, .924, 0, 1.232, 1.601, .328);
  for (const z of [-.235, .235]) block(leather, 0, .926, z, 1.331, 1.748, .09);
  block(plum, -.604, .924, 0, .207, 1.758, .546);
  for (const y of [.251, .412, 1.415, 1.579]) block(gold, -.604, y, 0, .232, .068, .58);
  for (const y of [.207, 1.643]) block(gold, .079, y, .313, .903, .026, .019);
  for (const x of [-.37, .531]) {
    block(gold, x, .924, .313, .026, 1.433, .018);
    for (const y of [.207, 1.643]) ball(lemon, x, y, .347, .062);
  }
  cut(ribbon, .327, .021, [[.232, 1.786], [.232, 1.263], [.332, 1.359], [.435, 1.263], [.435, 1.786]], .009);
  line(gold, .342, .028, [[-.142, .472], [.064, .552], [.27, .472]]);
  star(gold, .079, .961, .339, .344);
  jewel(ribbon, .079, .966, .421, .161);
}

const designs = [
  fox, lantern, bear, crown, owl, potion, dragon, sword, frog, mushroom, bat, chest,
  bunny, clock, cat, harp, unicorn, key, whale, teapot, ghost, hat, bee, book,
];

/** Upright, facing +Z. The origin is the plinth, so callers can spin the whole toy. */
export function sculpt(index: number, world: number): THREE.Group {
  const design = designs[index], ribbon = ribbons[world];
  if (!Number.isInteger(index) || !Number.isInteger(world) || !design || ribbon === undefined) {
    throw new RangeError("Unknown figurine or room");
  }
  const clay = workshop(ribbon);
  design(clay);
  const bounds = new THREE.Box3().setFromObject(clay.model);
  const size = bounds.getSize(new THREE.Vector3());
  const middle = bounds.getCenter(new THREE.Vector3());
  const heightScale = 1.8 / size.y;
  const footprint = Math.min(heightScale, 2.09 / Math.max(size.x, size.z));
  clay.model.scale.set(footprint, heightScale, footprint);
  clay.model.position.set(-middle.x * footprint, -bounds.min.y * heightScale, -middle.z * footprint);
  const root = new THREE.Group();
  root.name = FIGURES[index]!;
  root.add(clay.model);
  return root;
}
