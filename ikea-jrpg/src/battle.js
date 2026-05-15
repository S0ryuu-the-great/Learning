// ── BATTLE SYSTEM ───────────────────────────────────────────────────────────

class Battle {
  constructor(player, enemyTemplate, G) {
    this.G = G;
    this.player = player;
    this.enemy = JSON.parse(JSON.stringify(enemyTemplate));
    this.buffs = { atk: 0, def: 0, spd: 0, buffTurns: 0 };
    this.turn = "player";
    this.over = false;
    this.fled = false;
    this.phaseIdx = 0;
    this.callback = null;
    this.busy = false;
  }

  start(onEnd) {
    this.callback = onEnd;
    this.showBattleScreen();
    this.renderBattle();
    this.log(`A wild ${this.enemy.name} appears!`);
    this.enablePlayerActions();
  }

  showBattleScreen() {
    const ui = this.G.ui;
    ui.show("battle");
    document.getElementById("enemy-sprite").textContent = this.enemy.sprite;
    document.getElementById("enemy-name").textContent = this.enemy.name;
    document.getElementById("player-sprite").textContent = this.player.sprite || "🧔";
    this.renderBattle();
  }

  renderBattle() {
    const p = this.player;
    const e = this.enemy;

    // Enemy HP
    const eHpPct = Math.max(0, e.hp / e.maxHp * 100);
    document.getElementById("enemy-hp-bar").style.width = eHpPct + "%";
    document.getElementById("enemy-hp-text").textContent = `${Math.max(0,e.hp)}/${e.maxHp}`;

    // Player HP/SP
    document.getElementById("battle-hp-bar").style.width = (p.hp / p.maxHp * 100) + "%";
    document.getElementById("battle-hp-text").textContent = `${p.hp}/${p.maxHp}`;
    document.getElementById("battle-sp-bar").style.width = (p.sp / p.maxSp * 100) + "%";
    document.getElementById("battle-sp-text").textContent = `${p.sp}/${p.maxSp}`;
  }

  log(msg) {
    const el = document.getElementById("battle-log-text");
    el.innerHTML += (el.innerHTML ? "<br>" : "") + msg;
    el.scrollTop = el.scrollHeight;
  }

  clearLog() {
    document.getElementById("battle-log-text").innerHTML = "";
  }

  enablePlayerActions() {
    if (this.over) return;
    this.busy = false;
    ["bb-attack","bb-skills","bb-items","bb-flee"].forEach(id => {
      document.getElementById(id).disabled = false;
    });
    document.getElementById("battle-submenu").classList.add("hidden");
    document.getElementById("battle-submenu").innerHTML = "";
  }

  disablePlayerActions() {
    this.busy = true;
    ["bb-attack","bb-skills","bb-items","bb-flee"].forEach(id => {
      document.getElementById(id).disabled = true;
    });
  }

  playerAttack() {
    if (this.busy || this.over) return;
    this.disablePlayerActions();
    this.clearLog();

    const atk = this.player.atk + (this.buffs.atk || 0);
    const def = this.enemy.def;
    const dmg = Math.max(1, atk - Math.floor(def / 2) + Math.floor(Math.random() * 5) - 2);
    this.enemy.hp -= dmg;

    this.animateHit("enemy-sprite", () => {
      this.log(`Björn attacks! Deals ${dmg} damage.`);
      this.renderBattle();
      this.checkBossPhase();
      if (this.enemy.hp <= 0) {
        this.victory();
      } else {
        setTimeout(() => this.enemyTurn(), 800);
      }
    });
  }

  useSkill(skillId) {
    if (this.busy || this.over) return;
    const skill = ALL_SKILLS.find(s => s.id === skillId);
    if (!skill) return;
    if (this.player.sp < skill.spCost) { this.log("Not enough SP!"); return; }
    if (skill.sanCost && this.player.san < skill.sanCost) { this.log("Not enough SAN!"); return; }

    this.disablePlayerActions();
    this.clearLog();
    this.player.sp -= skill.spCost;
    if (skill.sanCost) this.player.san = Math.max(0, this.player.san - skill.sanCost);

    if (skill.type === "attack") {
      const atk = this.player.atk * (skill.power || 1);
      const dmg = Math.max(1, Math.floor(atk - this.enemy.def / 2 + Math.random() * 4));
      this.enemy.hp -= dmg;
      this.log(`${skill.name}! Deals ${dmg} damage!`);
      this.animateHit("enemy-sprite", () => {
        this.renderBattle();
        this.checkBossPhase();
        if (this.enemy.hp <= 0) { this.victory(); }
        else { setTimeout(() => this.enemyTurn(), 800); }
      });
    } else {
      const result = skill.effect(this.player, this.G);
      this.log(result.msg || "...");
      if (result.buff) {
        this.buffs[Object.keys(result.buff)[0]] = result.buff[Object.keys(result.buff)[0]];
        this.buffs.buffTurns = result.buff.turns || 3;
      }
      this.G.ui.updateHUD(this.player);
      this.renderBattle();
      setTimeout(() => this.enemyTurn(), 800);
    }
  }

  useItem(itemId) {
    if (this.busy || this.over) return;
    const inv = this.player.inventory;
    const idx = inv.findIndex(i => i.id === itemId && i.type === "consumable");
    if (idx === -1) return;
    const item = inv[idx];
    this.disablePlayerActions();
    this.clearLog();

    const result = item.effect(this.player);
    this.log(result || `Used ${item.name}.`);

    item.qty--;
    if (item.qty <= 0) inv.splice(idx, 1);
    this.G.ui.updateHUD(this.player);
    this.renderBattle();
    setTimeout(() => this.enemyTurn(), 800);
  }

  flee() {
    if (this.busy || this.over) return;
    const chance = this.player.spd > this.enemy.spd ? 0.7 : 0.4;
    this.disablePlayerActions();
    this.clearLog();
    if (Math.random() < chance) {
      this.log("Björn flees successfully!");
      this.fled = true;
      this.over = true;
      setTimeout(() => this.end("fled"), 1000);
    } else {
      this.log("Couldn't escape!");
      setTimeout(() => this.enemyTurn(), 800);
    }
  }

  enemyTurn() {
    if (this.over) return;
    this.tickBuffs();
    const e = this.enemy;
    const attacks = e.attacks || [{ name: "Attack", power: 1.0, msg: "attacks!" }];
    const move = attacks[Math.floor(Math.random() * attacks.length)];
    const rawDmg = Math.floor(e.atk * (move.power || 1));
    const def = this.player.def + (this.buffs.def || 0);
    const dmg = Math.max(1, rawDmg - Math.floor(def / 2) + Math.floor(Math.random() * 4) - 2);
    this.player.hp -= dmg;

    let logMsg = `${e.name} ${move.msg} Deals ${dmg} damage!`;
    if (move.sanDmg) {
      this.player.san = Math.max(0, this.player.san - move.sanDmg);
      logMsg += ` SAN -${move.sanDmg}!`;
    }

    this.animateHit("player-sprite", () => {
      this.log(logMsg);
      this.G.ui.updateHUD(this.player);
      this.renderBattle();
      if (this.player.hp <= 0) {
        this.player.hp = 0;
        this.log("Björn falls...");
        this.over = true;
        setTimeout(() => this.end("dead"), 1000);
      } else if (this.player.san <= 0) {
        this.log("Björn's mind shatters. He sits down and refuses to move.");
        this.over = true;
        setTimeout(() => this.end("insane"), 1200);
      } else {
        setTimeout(() => this.enablePlayerActions(), 300);
      }
    });
  }

  tickBuffs() {
    if (this.buffs.buffTurns > 0) {
      this.buffs.buffTurns--;
      if (this.buffs.buffTurns === 0) {
        this.buffs = { atk: 0, def: 0, spd: 0, buffTurns: 0 };
      }
    }
  }

  checkBossPhase() {
    if (!this.enemy.phases) return;
    const pct = this.enemy.hp / this.enemy.maxHp;
    const phase = this.enemy.phases[this.phaseIdx];
    if (phase && pct <= phase.threshold) {
      this.phaseIdx++;
      this.log(`⚡ ${phase.msg}`);
      if (phase.sanDmg) {
        this.player.san = Math.max(0, this.player.san - phase.sanDmg);
        this.G.ui.updateHUD(this.player);
      }
      document.getElementById("enemy-sprite").style.animation = "none";
      setTimeout(() => document.getElementById("enemy-sprite").style.animation = "", 100);
    }
  }

  animateHit(elemId, cb) {
    const el = document.getElementById(elemId);
    el.classList.add("hit");
    setTimeout(() => { el.classList.remove("hit"); if (cb) cb(); }, 300);
  }

  victory() {
    this.over = true;
    const expGain = this.enemy.exp || 20;
    const goldMin = (this.enemy.gold || [5, 15])[0];
    const goldMax = (this.enemy.gold || [5, 15])[1];
    const goldGain = goldMin + Math.floor(Math.random() * (goldMax - goldMin + 1));
    this.player.exp += expGain;
    this.player.gold += goldGain;
    this.player.kills++;

    let msg = `Victory! EXP +${expGain}, Gold +${goldGain}kr.`;

    // Drop check
    const drops = this.enemy.drops || [];
    drops.forEach(drop => {
      if (Math.random() < drop.chance) {
        const itemData = ITEMS[drop.item];
        if (itemData) {
          this.addToInventory(drop.item);
          msg += ` Found: ${itemData.name}!`;
        }
      }
    });

    this.log(msg);
    this.G.ui.updateHUD(this.player);
    this.renderBattle();
    setTimeout(() => this.end("won"), 1200);
  }

  addToInventory(itemId) {
    const existing = this.player.inventory.find(i => i.id === itemId);
    if (existing && existing.type === "consumable") {
      existing.qty++;
    } else {
      const itemData = ITEMS[itemId];
      if (itemData) this.player.inventory.push({ ...itemData, qty: 1 });
    }
  }

  end(result) {
    if (this.callback) this.callback(result, this.player);
  }

  showSkillMenu() {
    const menu = document.getElementById("battle-submenu");
    menu.classList.remove("hidden");
    menu.innerHTML = "";
    const skills = this.player.skills || [];
    if (skills.length === 0) {
      menu.innerHTML = '<div style="color:#888;padding:8px">No skills learned yet.</div>';
      return;
    }
    skills.forEach(skillId => {
      const sk = ALL_SKILLS.find(s => s.id === skillId);
      if (!sk) return;
      const btn = document.createElement("button");
      btn.className = "sub-btn";
      btn.disabled = this.player.sp < sk.spCost;
      btn.innerHTML = `${sk.name} <span class="cost">[${sk.spCost}SP]</span>`;
      btn.onclick = () => { this.useSkill(skillId); };
      menu.appendChild(btn);
    });
    // Back button
    const back = document.createElement("button");
    back.className = "sub-btn";
    back.textContent = "← Back";
    back.onclick = () => { menu.classList.add("hidden"); };
    menu.appendChild(back);
  }

  showItemMenu() {
    const menu = document.getElementById("battle-submenu");
    menu.classList.remove("hidden");
    menu.innerHTML = "";
    const consumables = (this.player.inventory || []).filter(i => i.type === "consumable");
    if (consumables.length === 0) {
      menu.innerHTML = '<div style="color:#888;padding:8px">No items to use.</div>';
      return;
    }
    consumables.forEach(item => {
      const btn = document.createElement("button");
      btn.className = "sub-btn";
      btn.innerHTML = `${item.sprite || ""} ${item.name} <span class="cost">x${item.qty}</span>`;
      btn.onclick = () => { this.useItem(item.id); };
      menu.appendChild(btn);
    });
    const back = document.createElement("button");
    back.className = "sub-btn";
    back.textContent = "← Back";
    back.onclick = () => { menu.classList.add("hidden"); };
    menu.appendChild(back);
  }
}
