// ── MAIN GAME ────────────────────────────────────────────────────────────────

class Game {
  constructor() {
    this.ui = new UI();
    this.events = new EventSystem(this);
    this.player = null;
    this.mapData = null;
    this.px = 0;
    this.py = 0;
    this.floorIdx = 0;
    this.inputLocked = false;
    this.activeBattle = null;
    this.tilesVisited = new Set();
    this.init();
  }

  init() {
    this.bindTitleButtons();
    this.drawTitleArt();
    this.ui.show("title");
  }

  drawTitleArt() {
    const art = `
  ██╗██╗  ██╗███████╗ █████╗
  ██║██║ ██╔╝██╔════╝██╔══██╗
  ██║█████╔╝ █████╗  ███████║
  ██║██╔═██╗ ██╔══╝  ██╔══██║
  ██║██║  ██╗███████╗██║  ██║
  ╚═╝╚═╝  ╚═╝╚══════╝╚═╝  ╚═╝`;
    document.getElementById("title-ascii").textContent = art;
  }

  bindTitleButtons() {
    document.getElementById("btn-start").onclick = () => this.startGame();
    document.getElementById("btn-retry").onclick = () => this.startGame();
    document.getElementById("btn-play-again").onclick = () => this.startGame();
    document.getElementById("btn-intro-next").onclick = () => this.nextIntroScene();
  }

  startGame() {
    this.player = JSON.parse(JSON.stringify(PLAYER_BASE));
    this.player.skills = ["coffee_rush"]; // start with one skill
    this.floorIdx = 0;
    this.introIdx = 0;
    this.showIntro();
  }

  // ── INTRO ────────────────────────────────────────────────────────────────
  showIntro() {
    this.introIdx = 0;
    this.displayIntroScene();
    this.ui.show("intro");
  }

  displayIntroScene() {
    const box = document.getElementById("intro-text");
    const btn = document.getElementById("btn-intro-next");
    const scene = INTRO_SCENES[this.introIdx];
    box.textContent = scene;
    btn.textContent = this.introIdx < INTRO_SCENES.length - 1 ? "Next ▶" : "Begin ▶";
  }

  nextIntroScene() {
    this.introIdx++;
    if (this.introIdx >= INTRO_SCENES.length) {
      this.loadFloor(0);
    } else {
      this.displayIntroScene();
    }
  }

  // ── FLOOR LOADING ────────────────────────────────────────────────────────
  loadFloor(floorIdx) {
    this.floorIdx = floorIdx;
    const isLast = floorIdx === FLOORS.length - 1;
    this.mapData = createMap(floorIdx, isLast);
    this.px = this.mapData.startX;
    this.py = this.mapData.startY;
    this.inputLocked = false;
    this.tilesVisited = new Set();

    this.ui.show("map");
    this.ui.updateHUD(this.player);
    this.ui.updateFloor(floorIdx);
    this.ui.addMessage(`${FLOORS[floorIdx].name} — ${FLOORS[floorIdx].desc}`);

    revealAround(this.mapData, this.px, this.py, 3);
    this.render();
    this.bindMapControls();
  }

  // ── MAP CONTROLS ─────────────────────────────────────────────────────────
  bindMapControls() {
    const dirs = { up: [0,-1], down: [0,1], left: [-1,0], right: [1,0] };
    Object.entries(dirs).forEach(([dir, [dx, dy]]) => {
      const btn = document.getElementById(`btn-${dir}`);
      if (btn) {
        btn.onclick = () => this.tryMove(dx, dy);
      }
    });
    document.getElementById("btn-wait").onclick = () => {
      this.player.sp = Math.min(this.player.maxSp, this.player.sp + 2);
      this.ui.updateHUD(this.player);
      this.ui.addMessage("Björn waits. SP +2.");
      this.passTime();
    };
    document.getElementById("btn-inventory").onclick = () =>
      this.ui.showInventory(this.player, () => {});
    document.getElementById("btn-skills").onclick = () =>
      this.ui.showSkills(this.player, () => {});
    document.getElementById("btn-map-full").onclick = () => {
      renderFullMap(document.getElementById("full-map-canvas"), this.mapData, this.px, this.py);
      this.ui.show("fullmap");
      document.getElementById("btn-fullmap-close").onclick = () => this.ui.hideScreen("fullmap");
    };
    document.getElementById("btn-help").onclick = () => {
      this.ui.addMessage("Arrow buttons = move. BAG = items. SKILLS = skills. Wait = recover SP. Stairs ▼ = next floor.");
    };

    // Battle buttons
    document.getElementById("bb-attack").onclick = () => { if (this.activeBattle) this.activeBattle.playerAttack(); };
    document.getElementById("bb-skills").onclick = () => { if (this.activeBattle) this.activeBattle.showSkillMenu(); };
    document.getElementById("bb-items").onclick = () => { if (this.activeBattle) this.activeBattle.showItemMenu(); };
    document.getElementById("bb-flee").onclick = () => { if (this.activeBattle) this.activeBattle.flee(); };
  }

  // ── KEYBOARD INPUT ────────────────────────────────────────────────────────
  bindKeyboard() {
    document.addEventListener("keydown", (e) => {
      if (this.inputLocked) return;
      const map = { ArrowUp:"up", ArrowDown:"down", ArrowLeft:"left", ArrowRight:"right",
                    w:"up", s:"down", a:"left", d:"right", " ":"wait" };
      const action = map[e.key];
      if (!action) return;
      e.preventDefault();
      if (action === "wait") {
        document.getElementById("btn-wait")?.click();
      } else {
        const [dx,dy] = action === "up" ? [0,-1] : action === "down" ? [0,1] :
                        action === "left" ? [-1,0] : [1,0];
        this.tryMove(dx, dy);
      }
    });
  }

  tryMove(dx, dy) {
    if (this.inputLocked) return;
    const nx = this.px + dx;
    const ny = this.py + dy;
    const { map, w, h } = this.mapData;

    if (nx < 0 || nx >= w || ny < 0 || ny >= h) return;
    const tile = map[ny][nx];
    if (tile === TILE.WALL) {
      this.ui.addMessage("A wall blocks your path.");
      return;
    }

    this.px = nx;
    this.py = ny;
    this.player.steps = (this.player.steps || 0) + 1;
    revealAround(this.mapData, this.px, this.py, 3);

    const key = `${nx},${ny}`;
    const firstVisit = !this.tilesVisited.has(key);
    if (firstVisit) this.tilesVisited.add(key);

    this.render();
    this.ui.updateFloor(this.floorIdx);

    if (firstVisit) {
      this.handleTile(tile, nx, ny);
    } else {
      this.passTime();
    }
  }

  handleTile(tile, x, y) {
    switch (tile) {
      case TILE.STAIRS_DOWN:
        this.inputLocked = true;
        this.ui.addMessage("You found stairs going deeper... Press move to descend.");
        // Replace tile so it's usable on revisit
        setTimeout(() => {
          this.ui.addMessage(`Descending to ${FLOORS[this.floorIdx + 1]?.name || "lower floor"}...`);
          setTimeout(() => {
            this.loadFloor(this.floorIdx + 1);
          }, 1000);
        }, 500);
        break;

      case TILE.SHOP:
        this.inputLocked = true;
        this.events.triggerShop(this.player, this.floorIdx, () => {
          this.inputLocked = false;
        });
        break;

      case TILE.CHEST:
        this.inputLocked = true;
        this.mapData.map[y][x] = TILE.FLOOR;
        this.events.triggerChest(this.player, (isEnemy) => {
          if (isEnemy) {
            this.triggerBattle();
          } else {
            checkLevelUp(this.player, this);
            this.inputLocked = false;
          }
        });
        break;

      case TILE.TRAP:
        this.mapData.map[y][x] = TILE.FLOOR;
        this.events.triggerTrap(this.player, () => {
          if (this.player.hp <= 0) {
            this.ui.gameOver("You collapsed from your injuries.");
          } else if (this.player.san <= 0) {
            this.ui.gameOver("Your sanity shattered. You sat down and began assembling a display bed.");
          } else {
            this.passTime();
          }
        });
        break;

      case TILE.EVENT:
        this.inputLocked = true;
        this.mapData.map[y][x] = TILE.FLOOR;
        this.events.triggerRandomEvent(this.player, () => {
          checkLevelUp(this.player, this);
          this.inputLocked = false;
        });
        break;

      case TILE.WIFE:
        this.inputLocked = true;
        this.triggerFinalBoss();
        break;

      default:
        this.passTime();
    }
  }

  passTime() {
    // Random encounter check
    const encounterChance = 0.18 + this.floorIdx * 0.04;
    if (Math.random() < encounterChance) {
      this.triggerBattle();
      return;
    }
    // Passive regen
    if (this.player.steps % 5 === 0) {
      this.player.sp = Math.min(this.player.maxSp, this.player.sp + 1);
    }
    // Time pressure — SAN drain every 50 steps
    if (this.player.steps % 50 === 0 && this.player.steps > 0) {
      this.player.san = Math.max(0, this.player.san - 5);
      this.ui.addMessage("The store feels like it's closing in. SAN -5.");
      if (this.player.san <= 0) {
        this.ui.gameOver("Björn sat down in a display bedroom and refused to leave.");
        return;
      }
    }
    this.ui.updateHUD(this.player);
  }

  // ── BATTLE ────────────────────────────────────────────────────────────────
  triggerBattle(bossOverride) {
    this.inputLocked = true;
    const enemy = bossOverride || this.pickEnemy();
    const battle = new Battle(this.player, enemy, this);
    this.activeBattle = battle;
    battle.start((result, updatedPlayer) => {
      this.activeBattle = null;
      this.player = updatedPlayer;
      if (result === "won") {
        checkLevelUp(this.player, this);
        this.ui.show("map");
        this.ui.updateHUD(this.player);
        this.inputLocked = false;
        this.render();
      } else if (result === "fled") {
        this.ui.show("map");
        this.ui.updateHUD(this.player);
        this.inputLocked = false;
        this.render();
        this.ui.addMessage("You fled successfully!");
      } else if (result === "dead") {
        this.ui.gameOver("Björn was defeated by the horrors of IKEA.");
      } else if (result === "insane") {
        this.ui.gameOver("Björn's mind shattered. He now works at the IKEA restaurant.");
      }
    });
  }

  pickEnemy() {
    const candidates = ENEMIES.filter(e => e.floor <= this.floorIdx);
    const weighted = [];
    candidates.forEach(e => {
      const w = e.floor === this.floorIdx ? 3 : 1;
      for (let i = 0; i < w; i++) weighted.push(e);
    });
    const base = weighted[Math.floor(Math.random() * weighted.length)];
    // Scale enemy slightly per floor visited
    const scaled = JSON.parse(JSON.stringify(base));
    const bonus = this.floorIdx * 5;
    scaled.hp += bonus;
    scaled.maxHp += bonus;
    scaled.atk += Math.floor(bonus / 3);
    return scaled;
  }

  triggerFinalBoss() {
    this.ui.addMessage("⚡ The store TREMBLES. Something vast is here.");
    setTimeout(() => {
      this.triggerBattle(FINAL_BOSS);
      this.activeBattle.callback = (result, updatedPlayer) => {
        this.activeBattle = null;
        this.player = updatedPlayer;
        if (result === "won") {
          this.ui.victory(this.player);
        } else if (result === "dead") {
          this.ui.gameOver("The Store consumed you. Your cart is still somewhere in Aisle 4.");
        } else if (result === "insane") {
          this.ui.gameOver("You became one with IKEA. They say you still wander the showroom floor.");
        } else if (result === "fled") {
          // Can't flee from final boss — retry
          this.ui.addMessage("You cannot flee from the Store Itself! It pursues you.");
          this.inputLocked = false;
          this.triggerFinalBoss();
        }
      };
    }, 1500);
  }

  // ── RENDER ────────────────────────────────────────────────────────────────
  render() {
    const canvas = document.getElementById("map-canvas");
    renderMiniMap(canvas, this.mapData, this.px, this.py);
  }

  revealAll() {
    const { revealed, w, h } = this.mapData;
    for (let y = 0; y < h; y++)
      for (let x = 0; x < w; x++)
        revealed[y][x] = true;
    this.render();
  }

  teleportRandom() {
    const { map, w, h } = this.mapData;
    const floors = [];
    for (let y = 1; y < h - 1; y++)
      for (let x = 1; x < w - 1; x++)
        if (map[y][x] === TILE.FLOOR) floors.push([x, y]);
    if (floors.length === 0) return;
    const [nx, ny] = floors[Math.floor(Math.random() * floors.length)];
    this.px = nx;
    this.py = ny;
    revealAround(this.mapData, this.px, this.py, 3);
    this.render();
  }
}

// ── BOOT ─────────────────────────────────────────────────────────────────────
const G = new Game();
G.bindKeyboard();
