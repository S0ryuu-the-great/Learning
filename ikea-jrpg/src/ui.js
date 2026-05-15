// ── UI MANAGER ───────────────────────────────────────────────────────────────

class UI {
  constructor() {
    this.messageQueue = [];
    this.currentScreen = null;
  }

  show(name) {
    const id = `screen-${name}`;
    const el = document.getElementById(id);
    if (!el) return;
    if (!el.classList.contains("overlay")) {
      document.querySelectorAll(".screen.active:not(.overlay)").forEach(s => s.classList.remove("active"));
    }
    el.classList.add("active");
    this.currentScreen = name;
  }

  hideScreen(name) {
    const el = document.getElementById(`screen-${name}`);
    if (el) el.classList.remove("active");
  }

  addMessage(msg) {
    const el = document.getElementById("message-text");
    if (el) el.textContent = msg;
  }

  updateHUD(p) {
    const hpPct = Math.max(0, Math.min(100, p.hp / p.maxHp * 100));
    const spPct = Math.max(0, Math.min(100, p.sp / p.maxSp * 100));
    const sanPct = Math.max(0, Math.min(100, p.san / p.maxSan * 100));

    document.getElementById("hp-bar").style.width = hpPct + "%";
    document.getElementById("hp-text").textContent = `${p.hp}/${p.maxHp}`;
    document.getElementById("sp-bar").style.width = spPct + "%";
    document.getElementById("sp-text").textContent = `${p.sp}/${p.maxSp}`;
    document.getElementById("san-bar").style.width = sanPct + "%";
    document.getElementById("san-text").textContent = `${p.san}/${p.maxSan}`;
    document.getElementById("hud-gold").textContent = p.gold;
    document.getElementById("hud-steps").textContent = p.steps || 0;

    if (hpPct < 25) document.getElementById("hp-bar").style.background = "#ff4444";
    else document.getElementById("hp-bar").style.background = "var(--hp-color)";
    if (sanPct < 25) document.getElementById("san-bar").style.background = "#ff6600";
    else document.getElementById("san-bar").style.background = "var(--san-color)";
  }

  updateFloor(floorIdx) {
    document.getElementById("hud-floor").textContent = floorIdx + 1;
    document.getElementById("hud-time").textContent = this.gameTime(floorIdx);
  }

  gameTime(floor) {
    const hour = 9 + floor * 2;
    return `${String(hour).padStart(2,"0")}:${Math.random() > 0.5 ? "30" : "00"}`;
  }

  showInventory(player, onClose) {
    const list = document.getElementById("inventory-list");
    list.innerHTML = "";

    if (player.inventory.length === 0) {
      list.innerHTML = '<div style="color:#666;padding:10px">Your bag is empty.</div>';
    } else {
      player.inventory.forEach(item => {
        const div = document.createElement("div");
        div.className = "inv-item";
        let useBtn = "";
        if (item.type === "consumable") {
          useBtn = `<button class="inv-item-use" data-id="${item.id}">USE</button>`;
        }
        div.innerHTML = `
          <div class="inv-item-info">
            <div class="inv-item-name">${item.sprite || ""} ${item.name}</div>
            <div class="inv-item-desc">${item.desc}</div>
          </div>
          <span class="inv-item-qty">x${item.qty}</span>
          ${useBtn}
        `;
        list.appendChild(div);
      });
      list.querySelectorAll(".inv-item-use").forEach(btn => {
        btn.onclick = () => {
          const id = btn.dataset.id;
          const idx = player.inventory.findIndex(i => i.id === id);
          if (idx === -1) return;
          const item = player.inventory[idx];
          const msg = item.effect(player);
          item.qty--;
          if (item.qty <= 0) player.inventory.splice(idx, 1);
          this.updateHUD(player);
          this.addMessage(msg || `Used ${item.name}.`);
          this.showInventory(player, onClose);
        };
      });
    }

    const statsEl = document.getElementById("stat-details");
    statsEl.innerHTML = `
      Level: <span>${player.level}</span> | EXP: <span>${player.exp}/${player.expNext}</span><br>
      HP: <span>${player.hp}/${player.maxHp}</span><br>
      SP: <span>${player.sp}/${player.maxSp}</span><br>
      SAN: <span>${player.san}/${player.maxSan}</span><br>
      ATK: <span>${player.atk}</span> | DEF: <span>${player.def}</span> | SPD: <span>${player.spd}</span><br>
      Weapon: <span>${player.equip?.weapon?.name || "Bare hands"}</span><br>
      Armor: <span>${player.equip?.armor?.name || "Street clothes"}</span>
    `;

    document.getElementById("btn-inv-close").onclick = () => {
      this.hideScreen("inventory");
      if (onClose) onClose();
    };
    this.show("inventory");
  }

  showSkills(player, onClose) {
    const list = document.getElementById("skills-list");
    list.innerHTML = "";

    if (!player.skills || player.skills.length === 0) {
      list.innerHTML = '<div style="color:#666;padding:10px">No skills learned yet. Level up to learn skills!</div>';
    } else {
      player.skills.forEach(skillId => {
        const sk = ALL_SKILLS.find(s => s.id === skillId);
        if (!sk) return;
        const div = document.createElement("div");
        div.className = "skill-item";
        div.innerHTML = `
          <div class="skill-name">${sk.name}</div>
          <div class="skill-desc">${sk.desc}</div>
          <div class="skill-cost">Cost: ${sk.spCost} SP${sk.sanCost ? ` + ${sk.sanCost} SAN` : ""}</div>
        `;
        list.appendChild(div);
      });
    }

    // Locked skills preview
    const locked = ALL_SKILLS.filter(s => !player.skills.includes(s.id));
    if (locked.length > 0) {
      const header = document.createElement("div");
      header.style.cssText = "color:#444;font-size:0.8em;padding:8px 0 4px;border-top:1px solid #222;margin-top:8px;";
      header.textContent = "— Locked Skills —";
      list.appendChild(header);
      locked.forEach(sk => {
        const div = document.createElement("div");
        div.className = "skill-item";
        div.style.opacity = "0.4";
        div.innerHTML = `
          <div class="skill-name">??? (Level ${sk.learnAt})</div>
          <div class="skill-desc">Learn at level ${sk.learnAt}.</div>
        `;
        list.appendChild(div);
      });
    }

    document.getElementById("btn-skills-close").onclick = () => {
      this.hideScreen("skills");
      if (onClose) onClose();
    };
    this.show("skills");
  }

  gameOver(reason) {
    document.getElementById("gameover-reason").textContent = reason;
    this.show("gameover");
  }

  victory(player, steps) {
    document.getElementById("victory-scene").textContent = "👫";
    const speech = WIFE_SPEECHES.join("\n\n");
    document.getElementById("victory-text").textContent = speech;
    document.getElementById("victory-stats").innerHTML =
      `Floors cleared: ${player.floor + 1} of 5<br>` +
      `Steps taken: ${player.steps}<br>` +
      `Enemies defeated: ${player.kills}<br>` +
      `Final level: ${player.level}<br>` +
      `Gold spent: ${50 - player.gold < 0 ? 0 : 50 - player.gold}kr`;
    this.show("victory");
  }
}
