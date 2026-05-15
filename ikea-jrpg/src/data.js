// ── GAME DATA ──────────────────────────────────────────────────────────────

const TILE = {
  WALL: 0,
  FLOOR: 1,
  DOOR: 2,
  STAIRS_DOWN: 3,
  STAIRS_UP: 4,
  SHOP: 5,
  CHEST: 6,
  TRAP: 7,
  WIFE: 8,
  EVENT: 9,
};

const FLOORS = [
  { name: "Showroom",       bg: "#050520", desc: "Endless model living rooms stretch in every direction." },
  { name: "Marketplace",    bg: "#051505", desc: "Shelves of mysterious items tower overhead." },
  { name: "Self-Service",   bg: "#151505", desc: "Giant yellow bins hold unknowable contents." },
  { name: "Restaurant",     bg: "#150515", desc: "The smell of meatballs fills the air. You feel dizzy." },
  { name: "Warehouse",      bg: "#100505", desc: "Metal shelves reach to the ceiling. Something watches you." },
];

const PLAYER_BASE = {
  name: "Björn",
  sprite: "🧔",
  level: 1,
  exp: 0,
  expNext: 100,
  hp: 80,
  maxHp: 80,
  sp: 40,
  maxSp: 40,
  san: 100,
  maxSan: 100,
  atk: 12,
  def: 5,
  spd: 10,
  gold: 50,
  inventory: [],
  skills: [],
  equip: { weapon: null, armor: null },
  floor: 0,
  steps: 0,
  kills: 0,
  eventsFound: 0,
};

// ── SKILLS ─────────────────────────────────────────────────────────────────
const ALL_SKILLS = [
  {
    id: "coffee_rush",
    name: "Coffee Rush",
    desc: "Slam an IKEA coffee — restore 15 SP and boost SPD for 3 turns.",
    spCost: 0,
    type: "buff",
    effect: (p) => {
      p.sp = Math.min(p.maxSp, p.sp + 15);
      return { msg: "Björn chugs lukewarm coffee. SPD +5 for 3 turns!", buff: { spd: 5, turns: 3 } };
    },
    learnAt: 1,
  },
  {
    id: "ikea_bag_slam",
    name: "IKEA Bag Slam",
    desc: "Swing a giant blue FRAKTA bag. Heavy damage, chance to stun.",
    spCost: 8,
    type: "attack",
    power: 2.2,
    effect: null,
    learnAt: 2,
  },
  {
    id: "assembly_rage",
    name: "Assembly Rage",
    desc: "Channel the fury of missing allen keys. ATK x3 this turn.",
    spCost: 15,
    type: "attack",
    power: 3.5,
    effect: null,
    learnAt: 4,
  },
  {
    id: "map_consult",
    name: "Consult the Map",
    desc: "Study the store map. Reveals all tiles on current floor + heals 10 SAN.",
    spCost: 5,
    type: "utility",
    effect: (p, G) => {
      p.san = Math.min(p.maxSan, p.san + 10);
      if (G) G.revealAll();
      return { msg: "You squint at the map. The layout becomes clearer. SAN +10." };
    },
    learnAt: 3,
  },
  {
    id: "flat_pack_shield",
    name: "Flat-Pack Shield",
    desc: "Hold up a cardboard flat-pack box. DEF +8 for 4 turns.",
    spCost: 10,
    type: "buff",
    effect: (p) => {
      return { msg: "Björn holds up a KALLAX box! DEF +8 for 4 turns!", buff: { def: 8, turns: 4 } };
    },
    learnAt: 5,
  },
  {
    id: "meatball_power",
    name: "Meatball Power",
    desc: "Eat 3 meatballs. Restore 30 HP and gain 10 ATK for 2 turns.",
    spCost: 12,
    type: "heal",
    effect: (p) => {
      const heal = 30;
      p.hp = Math.min(p.maxHp, p.hp + heal);
      return { msg: `Björn inhales three meatballs. HP +${heal}, ATK +10 for 2 turns!`, buff: { atk: 10, turns: 2 } };
    },
    learnAt: 6,
  },
  {
    id: "existential_scream",
    name: "Existential Scream",
    desc: "Scream into the void. Deals SAN damage to all enemies. Costs 20 SAN.",
    spCost: 20,
    type: "attack",
    power: 1.5,
    sanCost: 20,
    effect: null,
    learnAt: 7,
  },
  {
    id: "shortcut_discovery",
    name: "Shortcut Discovery",
    desc: "Find a hidden shortcut! Teleport to a random room on this floor.",
    spCost: 8,
    type: "utility",
    effect: (p, G) => {
      if (G) G.teleportRandom();
      return { msg: "You squeeze through a staff-only door. You end up somewhere else entirely." };
    },
    learnAt: 8,
  },
];

// ── ENEMIES ─────────────────────────────────────────────────────────────────
const ENEMIES = [
  // Floor 1 — Showroom
  {
    id: "lost_shopper",
    name: "Lost Shopper",
    sprite: "🛒",
    floor: 0,
    hp: 25, maxHp: 25,
    atk: 8, def: 2, spd: 6,
    exp: 15, gold: [3, 8],
    desc: "A glassy-eyed shopper who has forgotten what they came here for.",
    attacks: [
      { name: "Basket Bump", power: 1.0, msg: "bumps you with their basket!" },
      { name: "Price Check", power: 0.8, msg: "waves a price gun at your face!" },
    ],
    drops: [{ item: "hotdog_voucher", chance: 0.3 }],
  },
  {
    id: "floor_manager",
    name: "Floor Manager",
    sprite: "👔",
    floor: 0,
    hp: 40, maxHp: 40,
    atk: 12, def: 5, spd: 8,
    exp: 30, gold: [8, 15],
    desc: "A manager in a yellow vest who insists this isn't an emergency.",
    attacks: [
      { name: "Policy Lecture", power: 0.6, msg: "lectures you about store policy. Boring damage!" },
      { name: "Walkie Talkie", power: 1.2, msg: "calls for backup with a crackling walkie talkie!" },
      { name: "Redirect", power: 1.0, msg: "sends you in the wrong direction!" },
    ],
    drops: [{ item: "staff_lanyard", chance: 0.2 }],
  },
  {
    id: "meatball_golem",
    name: "Meatball Golem",
    sprite: "🥩",
    floor: 0,
    hp: 55, maxHp: 55,
    atk: 15, def: 8, spd: 4,
    exp: 45, gold: [10, 20],
    desc: "A sentient mass of IKEA meatballs, fused together by unholy gravy.",
    attacks: [
      { name: "Gravy Splash", power: 1.3, msg: "splashes you with hot gravy!" },
      { name: "Roll Attack", power: 1.5, msg: "rolls into you at high speed!" },
      { name: "Lingonberry Barrage", power: 0.9, msg: "pelts you with lingonberries!" },
    ],
    drops: [{ item: "meatball_bag", chance: 0.5 }],
  },
  // Floor 2 — Marketplace
  {
    id: "allen_key_phantom",
    name: "Allen Key Phantom",
    sprite: "🔧",
    floor: 1,
    hp: 45, maxHp: 45,
    atk: 18, def: 4, spd: 12,
    exp: 40, gold: [12, 22],
    desc: "The ghost of every missing allen key, merged into one vengeful spirit.",
    attacks: [
      { name: "Hex Strike", power: 1.4, msg: "drives a hex bolt into your shin!" },
      { name: "Torque Twist", power: 1.8, msg: "twists you painfully!" },
    ],
    drops: [{ item: "allen_key", chance: 0.4 }],
  },
  {
    id: "shopping_list_spirit",
    name: "Shopping List Spirit",
    sprite: "📝",
    floor: 1,
    hp: 35, maxHp: 35,
    atk: 14, def: 3, spd: 15,
    exp: 35, gold: [8, 18],
    desc: "A spectral shopping list that multiplies whenever you check it.",
    attacks: [
      { name: "Item Added", power: 1.0, msg: "adds items to your list against your will!" },
      { name: "Budget Exceeded", power: 1.6, msg: "confronts you with the total cost!" },
    ],
    drops: [{ item: "pencil_stub", chance: 0.6 }],
  },
  {
    id: "shelf_demon",
    name: "BILLY Shelf Demon",
    sprite: "📚",
    floor: 1,
    hp: 70, maxHp: 70,
    atk: 20, def: 12, spd: 5,
    exp: 60, gold: [15, 30],
    desc: "A BILLY bookcase possessed by the spirit of unread books.",
    attacks: [
      { name: "Shelf Collapse", power: 2.0, msg: "collapses a shelf onto you!" },
      { name: "Dowel Thrust", power: 1.5, msg: "jabs you with assembly dowels!" },
      { name: "Wobble", power: 0.7, msg: "wobbles ominously, terrifying you. SAN -5", sanDmg: 5 },
    ],
    drops: [{ item: "assembly_manual", chance: 0.3 }],
  },
  // Floor 3 — Self-Service
  {
    id: "forklift_poltergeist",
    name: "Forklift Poltergeist",
    sprite: "🚛",
    floor: 2,
    hp: 80, maxHp: 80,
    atk: 25, def: 10, spd: 8,
    exp: 75, gold: [20, 35],
    desc: "An unmanned forklift steered by an angry ghost.",
    attacks: [
      { name: "Ram Attack", power: 2.2, msg: "rams you at full speed!" },
      { name: "Pallet Toss", power: 1.8, msg: "launches a wooden pallet at you!" },
      { name: "Beeping Reverse", power: 1.0, msg: "slowly reverses into you. Beep beep beep." },
    ],
    drops: [{ item: "safety_vest", chance: 0.25 }],
  },
  {
    id: "flat_pack_monster",
    name: "KALLAX Monster",
    sprite: "📦",
    floor: 2,
    hp: 60, maxHp: 60,
    atk: 22, def: 18, spd: 3,
    exp: 65, gold: [18, 28],
    desc: "A KALLAX shelf unit that assembled itself wrong and is furious about it.",
    attacks: [
      { name: "Corner Stab", power: 1.6, msg: "jabs you with its sharp corner!" },
      { name: "Particle Board Slam", power: 2.5, msg: "crushes you with solid particle board!" },
    ],
    drops: [{ item: "assembly_manual", chance: 0.4 }],
  },
  // Floor 4 — Restaurant
  {
    id: "cafeteria_specter",
    name: "Cafeteria Specter",
    sprite: "👻",
    floor: 3,
    hp: 65, maxHp: 65,
    atk: 28, def: 8, spd: 18,
    exp: 80, gold: [22, 40],
    desc: "The ghost of someone who died waiting in line for meatballs.",
    attacks: [
      { name: "Tray Swipe", power: 1.7, msg: "sweeps a cafeteria tray across your face!" },
      { name: "Cold Gravy Splash", power: 1.4, msg: "douses you in cold gravy!" },
      { name: "Queue Haunt", power: 2.0, msg: "traps you in an endless spectral queue!", sanDmg: 10 },
    ],
    drops: [{ item: "meatball_bag", chance: 0.6 }],
  },
  {
    id: "ikea_cultist",
    name: "IKEA Cultist",
    sprite: "🧎",
    floor: 3,
    hp: 90, maxHp: 90,
    atk: 30, def: 15, spd: 12,
    exp: 100, gold: [25, 45],
    desc: "A true believer who has lived in IKEA for years. Their mind is gone.",
    attacks: [
      { name: "Catalog Smite", power: 2.0, msg: "beats you with a 500-page catalog!" },
      { name: "Devotion Chant", power: 1.2, msg: "chants in Swedish. You feel confused.", sanDmg: 15 },
      { name: "Swedish Curse", power: 2.8, msg: "invokes IKEA's ancient Swedish curse!" },
    ],
    drops: [{ item: "staff_lanyard", chance: 0.4 }],
  },
  // Floor 5 — Warehouse (boss floor)
  {
    id: "warehouse_titan",
    name: "Warehouse Titan",
    sprite: "🏗️",
    floor: 4,
    hp: 120, maxHp: 120,
    atk: 35, def: 20, spd: 10,
    exp: 150, gold: [40, 60],
    desc: "A towering being of stacked flat-packs and warehouse anxiety.",
    attacks: [
      { name: "Pallet Avalanche", power: 2.5, msg: "buries you under a pallet avalanche!" },
      { name: "Fork Lift Strike", power: 3.0, msg: "drives a forklift directly at you!" },
      { name: "Height Intimidation", power: 1.0, msg: "towers over you. SAN -20", sanDmg: 20 },
    ],
    drops: [{ item: "golden_allen_key", chance: 0.8 }],
  },
];

// ── FINAL BOSS ──────────────────────────────────────────────────────────────
const FINAL_BOSS = {
  id: "the_store_itself",
  name: "THE STORE ITSELF",
  sprite: "🏪",
  hp: 300, maxHp: 300,
  atk: 45, def: 25, spd: 15,
  exp: 999, gold: [100, 200],
  desc: "IKEA has become sentient. It does not want you to leave.",
  isBoss: true,
  attacks: [
    { name: "Endless Corridor", power: 2.0, msg: "stretches corridors into infinity. Despair!", sanDmg: 25 },
    { name: "Catalog Bombardment", power: 3.5, msg: "drops 10,000 catalogs on your head!" },
    { name: "Exit Sign Vanish", power: 1.5, msg: "removes all exit signs. Hope fades.", sanDmg: 30 },
    { name: "Assembly Required", power: 4.0, msg: "forces you to assemble furniture DURING COMBAT!" },
    { name: "Meatball Storm", power: 2.5, msg: "rains meatballs from the ceiling!" },
  ],
  phases: [
    { threshold: 0.66, msg: "THE STORE SHIFTS ITS LAYOUT. The walls move. Your SAN drops!", sanDmg: 20 },
    { threshold: 0.33, msg: "THE STORE SCREAMS IN SWEDISH. Everything you know is a lie!", sanDmg: 35 },
  ],
};

// ── ITEMS ───────────────────────────────────────────────────────────────────
const ITEMS = {
  // Consumables
  hotdog_voucher: {
    id: "hotdog_voucher",
    name: "Hotdog Voucher",
    desc: "Redeem at the exit for a hotdog. Restores 20 HP.",
    sprite: "🌭",
    type: "consumable",
    effect: (p) => { p.hp = Math.min(p.maxHp, p.hp + 20); return "Björn eats a hotdog. HP +20."; },
    value: 5,
  },
  meatball_bag: {
    id: "meatball_bag",
    name: "Meatball Bag",
    desc: "A frozen bag of IKEA meatballs. Restores 35 HP.",
    sprite: "🥩",
    type: "consumable",
    effect: (p) => { p.hp = Math.min(p.maxHp, p.hp + 35); return "Björn eats the whole bag. HP +35."; },
    value: 10,
  },
  coffee_cup: {
    id: "coffee_cup",
    name: "IKEA Coffee",
    desc: "Strong black coffee. Restores 25 SP.",
    sprite: "☕",
    type: "consumable",
    effect: (p) => { p.sp = Math.min(p.maxSp, p.sp + 25); return "Björn drinks the coffee. SP +25."; },
    value: 8,
  },
  lingonberry_jam: {
    id: "lingonberry_jam",
    name: "Lingonberry Jam",
    desc: "Tiny jar of SYLT LINGON. Restores 15 HP and 10 SAN.",
    sprite: "🫙",
    type: "consumable",
    effect: (p) => {
      p.hp = Math.min(p.maxHp, p.hp + 15);
      p.san = Math.min(p.maxSan, p.san + 10);
      return "The familiar taste calms Björn. HP +15, SAN +10.";
    },
    value: 12,
  },
  cinnamon_bun: {
    id: "cinnamon_bun",
    name: "Kanelbulle",
    desc: "A warm cinnamon bun from the bakery. Restores 25 HP and 20 SAN.",
    sprite: "🥐",
    type: "consumable",
    effect: (p) => {
      p.hp = Math.min(p.maxHp, p.hp + 25);
      p.san = Math.min(p.maxSan, p.san + 20);
      return "Björn eats a kanelbulle. HP +25, SAN +20.";
    },
    value: 15,
  },
  energy_drink: {
    id: "energy_drink",
    name: "Björk Energy Drink",
    desc: "A Swedish energy drink. Restores 40 SP. Costs 10 SAN.",
    sprite: "🥤",
    type: "consumable",
    effect: (p) => {
      p.sp = Math.min(p.maxSp, p.sp + 40);
      p.san = Math.max(0, p.san - 10);
      return "Björn chugs the energy drink. SP +40, SAN -10.";
    },
    value: 18,
  },
  sanity_pill: {
    id: "sanity_pill",
    name: "Calm Down Pill",
    desc: "Generic store medication. Restores 40 SAN.",
    sprite: "💊",
    type: "consumable",
    effect: (p) => {
      p.san = Math.min(p.maxSan, p.san + 40);
      return "Björn takes a calming pill. SAN +40.";
    },
    value: 20,
  },
  mega_meatball: {
    id: "mega_meatball",
    name: "MEGA Meatball",
    desc: "An enormous meatball of mysterious origin. Fully restores HP.",
    sprite: "🍖",
    type: "consumable",
    effect: (p) => {
      const heal = p.maxHp - p.hp;
      p.hp = p.maxHp;
      return `Björn devours the MEGA meatball. HP fully restored! (+${heal})`;
    },
    value: 40,
  },
  // Equipment — Weapons
  shopping_bag: {
    id: "shopping_bag",
    name: "Shopping Bag",
    desc: "A sturdy FRAKTA bag. ATK +5.",
    sprite: "🛍️",
    type: "weapon",
    stats: { atk: 5 },
    value: 20,
  },
  allen_key: {
    id: "allen_key",
    name: "Allen Key",
    desc: "A tiny weapon with enormous symbolic power. ATK +8.",
    sprite: "🔑",
    type: "weapon",
    stats: { atk: 8 },
    value: 25,
  },
  mop: {
    id: "mop",
    name: "Cleaning Mop",
    desc: "A sturdy cleaning mop. ATK +12, DEF +2.",
    sprite: "🧹",
    type: "weapon",
    stats: { atk: 12, def: 2 },
    value: 35,
  },
  catalog: {
    id: "catalog",
    name: "IKEA Catalog 2024",
    desc: "500 pages of dense Swedish furniture. ATK +15.",
    sprite: "📕",
    type: "weapon",
    stats: { atk: 15 },
    value: 40,
  },
  golden_allen_key: {
    id: "golden_allen_key",
    name: "Golden Allen Key",
    desc: "The legendary allen key that starts all furniture. ATK +25, SPD +5.",
    sprite: "🗝️",
    type: "weapon",
    stats: { atk: 25, spd: 5 },
    value: 100,
  },
  // Equipment — Armor
  yellow_vest: {
    id: "yellow_vest",
    name: "Staff Yellow Vest",
    desc: "Stolen staff vest. DEF +6, unlocks staff shortcuts.",
    sprite: "🦺",
    type: "armor",
    stats: { def: 6 },
    value: 30,
  },
  safety_vest: {
    id: "safety_vest",
    name: "Safety Vest",
    desc: "Warehouse safety vest. DEF +10, HP +15.",
    sprite: "🧥",
    type: "armor",
    stats: { def: 10, hp: 15 },
    value: 50,
  },
  ikea_apron: {
    id: "ikea_apron",
    name: "IKEA Apron",
    desc: "Blue IKEA apron. DEF +8, SAN +10.",
    sprite: "👘",
    type: "armor",
    stats: { def: 8, san: 10 },
    value: 45,
  },
  // Misc
  staff_lanyard: {
    id: "staff_lanyard",
    name: "Staff Lanyard",
    desc: "Allows access to staff-only areas. Key item.",
    sprite: "🏷️",
    type: "key",
    value: 0,
  },
  pencil_stub: {
    id: "pencil_stub",
    name: "IKEA Pencil Stub",
    desc: "The tiny pencil they give you at the entrance. Useless but comforting.",
    sprite: "✏️",
    type: "misc",
    value: 1,
  },
  assembly_manual: {
    id: "assembly_manual",
    name: "Assembly Manual",
    desc: "Confusing instructions. Reading it restores 15 SAN (out of spite).",
    sprite: "📋",
    type: "consumable",
    effect: (p) => {
      p.san = Math.min(p.maxSan, p.san + 15);
      return "Björn deciphers the manual with grim satisfaction. SAN +15.";
    },
    value: 5,
  },
};

// ── SHOP INVENTORIES ─────────────────────────────────────────────────────────
const SHOP_STOCK = [
  // Floor 1 — Bistro cart
  {
    name: "IKEA Bistro Cart",
    sprite: "🌭",
    items: ["hotdog_voucher", "coffee_cup", "cinnamon_bun", "meatball_bag"],
  },
  // Floor 2 — Housewares
  {
    name: "Housewares Section",
    sprite: "🏠",
    items: ["lingonberry_jam", "assembly_manual", "shopping_bag", "allen_key"],
  },
  // Floor 3 — Self-Service Station
  {
    name: "Self-Service Station",
    sprite: "📦",
    items: ["energy_drink", "mop", "yellow_vest", "sanity_pill"],
  },
  // Floor 4 — Restaurant
  {
    name: "IKEA Restaurant",
    sprite: "🍽️",
    items: ["mega_meatball", "lingonberry_jam", "cinnamon_bun", "coffee_cup"],
  },
  // Floor 5 — Clearance
  {
    name: "Clearance Corner",
    sprite: "💰",
    items: ["catalog", "ikea_apron", "safety_vest", "sanity_pill", "mega_meatball"],
  },
];

// ── RANDOM EVENTS ────────────────────────────────────────────────────────────
const RANDOM_EVENTS = [
  {
    id: "lost_child",
    title: "Lost Child",
    sprite: "👶",
    desc: "A small child is crying in the middle of the aisle. They've also lost their parent.",
    choices: [
      {
        label: "Help them find their parent",
        effect: (p) => {
          p.san = Math.min(p.maxSan, p.san + 20);
          p.gold += 15;
          return "You find their mother. She gives you a 15kr reward. SAN +20.";
        },
      },
      {
        label: "Ignore them — you have your own problems",
        effect: (p) => {
          p.san = Math.max(0, p.san - 15);
          return "You walk away feeling terrible. SAN -15.";
        },
      },
    ],
  },
  {
    id: "arguing_couple",
    title: "Arguing Couple",
    sprite: "💑",
    desc: "A couple argues loudly about whether to buy the EKTORP sofa. It reminds you of your wife.",
    choices: [
      {
        label: "Intervene with wisdom",
        effect: (p) => {
          const roll = Math.random();
          if (roll > 0.5) {
            p.san = Math.min(p.maxSan, p.san + 10);
            return "They thank you for your perspective. SAN +10.";
          } else {
            p.san = Math.max(0, p.san - 10);
            return "They both turn on you. SAN -10.";
          }
        },
      },
      {
        label: "Walk past and cry quietly",
        effect: (p) => {
          p.san = Math.max(0, p.san - 5);
          return "You miss your wife. SAN -5.";
        },
      },
    ],
  },
  {
    id: "mystery_box",
    title: "Mystery Returns Box",
    sprite: "📦",
    desc: "A cardboard box labeled 'RETURNS — CUSTOMER ABANDONED' sits on a shelf.",
    choices: [
      {
        label: "Open the box",
        effect: (p) => {
          const loot = ["hotdog_voucher", "coffee_cup", "allen_key", "lingonberry_jam", "pencil_stub"];
          const item = loot[Math.floor(Math.random() * loot.length)];
          p.inventory.push({ ...ITEMS[item], qty: 1 });
          return `You find a ${ITEMS[item].name} inside!`;
        },
      },
      {
        label: "Leave it — it's probably cursed",
        effect: () => "You walk away. Wise choice, probably.",
      },
    ],
  },
  {
    id: "shortcut",
    title: "Staff-Only Door",
    sprite: "🚪",
    desc: "A door marked 'STAFF ONLY' stands ajar. You can hear meatball sizzling.",
    choices: [
      {
        label: "Sneak through",
        effect: (p) => {
          p.gold += 25;
          p.hp = Math.min(p.maxHp, p.hp + 20);
          return "Behind the door: a break room with free meatballs! HP +20, Gold +25kr.";
        },
      },
      {
        label: "Respect the sign",
        effect: (p) => {
          p.san = Math.min(p.maxSan, p.san + 5);
          return "You walk on with dignity intact. SAN +5.";
        },
      },
    ],
  },
  {
    id: "phone_clue",
    title: "Your Phone Buzzes",
    sprite: "📱",
    desc: "A text from your wife: 'Where ARE you?? I'm at the checkout. Hurry up!!'",
    choices: [
      {
        label: "Reply: 'On my way!'",
        effect: (p) => {
          p.san = Math.min(p.maxSan, p.san + 25);
          return "Her message gives you hope. SAN +25. You feel reinvigorated.";
        },
      },
      {
        label: "Reply: 'Don't ask'",
        effect: (p) => {
          p.san = Math.min(p.maxSan, p.san + 10);
          return "She sends a confused emoji. SAN +10.";
        },
      },
    ],
  },
  {
    id: "sales_ambush",
    title: "Sales Associate Ambush",
    sprite: "😁",
    desc: "An enthusiastic sales associate corners you. 'Can I interest you in an IKEA Family card?'",
    choices: [
      {
        label: "Sign up (free hotdog voucher)",
        effect: (p) => {
          p.san = Math.max(0, p.san - 5);
          p.inventory.push({ ...ITEMS["hotdog_voucher"], qty: 1 });
          return "You sign up. You get a hotdog voucher. SAN -5 (the form takes forever).";
        },
      },
      {
        label: "Politely decline",
        effect: () => "You escape. The associate looks devastated.",
      },
      {
        label: "Run",
        effect: (p) => {
          p.san = Math.min(p.maxSan, p.san + 5);
          return "You sprint away. A small victory. SAN +5.";
        },
      },
    ],
  },
  {
    id: "ikea_plant",
    title: "Sad Cactus",
    sprite: "🌵",
    desc: "A small KAKTUS cactus sits on a clearance shelf, marked down to 2kr. It looks at you.",
    choices: [
      {
        label: "Buy it (2kr)",
        effect: (p) => {
          if (p.gold >= 2) {
            p.gold -= 2;
            p.san = Math.min(p.maxSan, p.san + 15);
            return "You adopt the cactus. His name is Sven. SAN +15.";
          }
          return "You don't have 2kr. You leave Sven behind. SAN -10.";
        },
      },
      {
        label: "Leave it",
        effect: (p) => {
          p.san = Math.max(0, p.san - 8);
          return "You leave Sven. He watches you go. SAN -8.";
        },
      },
    ],
  },
  {
    id: "assembly_fail",
    title: "Assembly Disaster",
    sprite: "🔩",
    desc: "You trip over a MALM dresser someone assembled in the middle of the aisle. Badly assembled.",
    choices: [
      {
        label: "Fix their assembly mistake",
        effect: (p) => {
          p.san = Math.min(p.maxSan, p.san + 10);
          p.gold += 10;
          return "You fix it. A passing customer gives you 10kr out of gratitude. SAN +10.";
        },
      },
      {
        label: "Kick it",
        effect: (p) => {
          p.hp = Math.max(1, p.hp - 10);
          p.san = Math.min(p.maxSan, p.san + 15);
          return "Satisfying. It collapses. Your toe hurts. HP -10, SAN +15.";
        },
      },
    ],
  },
];

// ── INTRO STORY ──────────────────────────────────────────────────────────────
const INTRO_SCENES = [
  `Saturday morning. 9:00 AM.

You are BJÖRN, a man who only wanted to buy
a KALLAX shelf unit and maybe a POÄNG chair.

Your wife had a list. You had one job.`,

  `"Just stay with me," she said.

You said you knew a shortcut.

You did not know a shortcut.`,

  `The store has no windows. No clocks. The ceiling
is always the same height. The arrows on the floor
lead only deeper in.

You have been walking for forty minutes.
You have passed the same SÖDERHAMN sofa
display three times.`,

  `Your phone shows 2 bars of signal.
Your battery is at 18%.

Somewhere in this store, your wife is waiting.
She is getting angrier by the minute.

You must find her.`,

  `But IKEA will not make this easy.

The showrooms have come to life.
The furniture is hungry.
The staff know something they're not telling you.

FIND. YOUR. WIFE.`,
];

// ── WIFE DIALOGUE (Victory) ──────────────────────────────────────────────────
const WIFE_SPEECHES = [
  "BJÖRN! Where have you been? I've been waiting at Kitchen section for an HOUR!",
  "Look, I found the KALLAX AND a POÄNG. And some RIBBA frames. And a new HEMNES dresser.",
  "...Why is there gravy on your shirt?",
  "You know what, never mind. Can you take the cart? It's got four KALLAX boxes in it.",
  "Also I'm hungry. Can we get meatballs before we go to checkout?",
];
