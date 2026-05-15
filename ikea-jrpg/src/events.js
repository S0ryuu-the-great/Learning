// ── EVENTS & ENCOUNTERS ──────────────────────────────────────────────────────

class EventSystem {
  constructor(G) {
    this.G = G;
    this.usedEvents = new Set();
  }

  triggerRandomEvent(player, onClose) {
    const available = RANDOM_EVENTS.filter(e => !this.usedEvents.has(e.id));
    if (available.length === 0) {
      this.usedEvents.clear();
      return this.triggerRandomEvent(player, onClose);
    }
    const ev = available[Math.floor(Math.random() * available.length)];
    this.usedEvents.add(ev.id);
    this.showEvent(ev, player, onClose);
  }

  showEvent(ev, player, onClose) {
    document.getElementById("event-sprite").textContent = ev.sprite || "❓";
    document.getElementById("event-title").textContent = ev.title;
    document.getElementById("event-desc").textContent = ev.desc;
    const choicesEl = document.getElementById("event-choices");
    choicesEl.innerHTML = "";

    ev.choices.forEach(ch => {
      const btn = document.createElement("button");
      btn.className = "event-choice";
      btn.textContent = ch.label;
      btn.onclick = () => {
        const msg = ch.effect(player) || "";
        this.G.ui.updateHUD(player);
        this.G.ui.hideScreen("event");
        if (msg) this.G.ui.addMessage(msg);
        if (onClose) onClose();
      };
      choicesEl.appendChild(btn);
    });

    this.G.ui.show("event");
    player.eventsFound = (player.eventsFound || 0) + 1;
  }

  triggerChest(player, onClose) {
    const roll = Math.random();
    let result;
    if (roll < 0.5) {
      // Gold
      const gold = 10 + Math.floor(Math.random() * 30);
      player.gold += gold;
      result = `You open the chest and find ${gold}kr!`;
    } else if (roll < 0.8) {
      // Item
      const pool = ["hotdog_voucher","meatball_bag","coffee_cup","lingonberry_jam","assembly_manual","cinnamon_bun","allen_key"];
      const itemId = pool[Math.floor(Math.random() * pool.length)];
      const itemData = ITEMS[itemId];
      if (itemData) {
        const existing = player.inventory.find(i => i.id === itemId);
        if (existing && existing.type === "consumable") existing.qty++;
        else player.inventory.push({ ...itemData, qty: 1 });
        result = `You find a ${itemData.name}!`;
      }
    } else {
      // Trap chest — enemy encounter
      result = "It's a trap! An enemy emerges!";
      this.G.ui.updateHUD(player);
      this.G.ui.addMessage(result);
      if (onClose) onClose(true);
      return;
    }
    this.G.ui.updateHUD(player);
    this.G.ui.addMessage(result);
    if (onClose) onClose(false);
  }

  triggerTrap(player, onClose) {
    const traps = [
      { msg: "You step on a loose pallet plank! HP -12.", hp: -12, san: 0 },
      { msg: "A shelf collapses on you! HP -18.", hp: -18, san: 0 },
      { msg: "You read a product description and feel confused. SAN -15.", hp: 0, san: -15 },
      { msg: "A shopping cart rolls into your shin! HP -8.", hp: -8, san: 0 },
      { msg: "You get trapped in a model bedroom. Claustrophobia! SAN -20.", hp: 0, san: -20 },
      { msg: "Mystery puddle. HP -5, SAN -5.", hp: -5, san: -5 },
    ];
    const trap = traps[Math.floor(Math.random() * traps.length)];
    player.hp = Math.max(1, player.hp + trap.hp);
    player.san = Math.max(0, player.san + trap.san);
    this.G.ui.updateHUD(player);
    this.G.ui.addMessage("⚠️ TRAP! " + trap.msg);
    if (onClose) onClose();
  }

  triggerShop(player, floorIdx, onClose) {
    const stock = SHOP_STOCK[Math.min(floorIdx, SHOP_STOCK.length - 1)];
    document.getElementById("shop-name").textContent = `${stock.sprite} ${stock.name}`;
    document.getElementById("shop-gold").textContent = player.gold + " kr";

    const container = document.getElementById("shop-items");
    container.innerHTML = "";

    stock.items.forEach(itemId => {
      const item = ITEMS[itemId];
      if (!item) return;
      const div = document.createElement("div");
      div.className = "shop-item";
      div.innerHTML = `
        <div>
          <div class="shop-item-name">${item.sprite || ""} ${item.name}</div>
          <div class="shop-item-desc">${item.desc}</div>
        </div>
        <div class="shop-item-price">${item.value * 2}kr</div>
      `;
      div.onclick = () => this.buyItem(player, itemId, stock, item.value * 2);
      container.appendChild(div);
    });

    document.getElementById("btn-shop-leave").onclick = () => {
      this.G.ui.hideScreen("shop");
      if (onClose) onClose();
    };

    this.G.ui.show("shop");
    this.G.ui.addMessage(`You enter: ${stock.name}.`);
  }

  buyItem(player, itemId, stock, price) {
    if (player.gold < price) {
      this.G.ui.addMessage("Not enough gold!");
      return;
    }
    const item = ITEMS[itemId];
    if (!item) return;
    player.gold -= price;

    if (item.type === "weapon") {
      const old = player.equip.weapon;
      if (old) {
        Object.keys(old.stats || {}).forEach(k => { player[k] = (player[k] || 0) - old.stats[k]; });
      }
      player.equip.weapon = item;
      Object.keys(item.stats || {}).forEach(k => { player[k] = (player[k] || 0) + item.stats[k]; });
      this.G.ui.addMessage(`Equipped: ${item.name}!`);
    } else if (item.type === "armor") {
      const old = player.equip.armor;
      if (old) {
        Object.keys(old.stats || {}).forEach(k => { player[k] = (player[k] || 0) - old.stats[k]; });
      }
      player.equip.armor = item;
      Object.keys(item.stats || {}).forEach(k => { player[k] = (player[k] || 0) + item.stats[k]; });
      this.G.ui.addMessage(`Equipped: ${item.name}!`);
    } else {
      const existing = player.inventory.find(i => i.id === itemId);
      if (existing && item.type === "consumable") {
        existing.qty++;
      } else {
        player.inventory.push({ ...item, qty: 1 });
      }
      this.G.ui.addMessage(`Bought: ${item.name}!`);
    }

    this.G.ui.updateHUD(player);
    document.getElementById("shop-gold").textContent = player.gold + " kr";
  }
}

// ── LEVEL UP ─────────────────────────────────────────────────────────────────

function checkLevelUp(player, G) {
  if (player.exp < player.expNext) return;

  player.level++;
  player.exp -= player.expNext;
  player.expNext = Math.floor(player.expNext * 1.5);

  const hpGain = 10 + Math.floor(Math.random() * 8);
  const spGain = 5 + Math.floor(Math.random() * 5);
  const atkGain = 2 + Math.floor(Math.random() * 3);
  const defGain = 1 + Math.floor(Math.random() * 2);

  player.maxHp += hpGain;
  player.hp = Math.min(player.maxHp, player.hp + hpGain);
  player.maxSp += spGain;
  player.sp = Math.min(player.maxSp, player.sp + spGain);
  player.atk += atkGain;
  player.def += defGain;

  // Learn skill
  const newSkill = ALL_SKILLS.find(s => s.learnAt === player.level && !player.skills.includes(s.id));
  let skillMsg = "";
  if (newSkill) {
    player.skills.push(newSkill.id);
    skillMsg = `<br><span style="color:#ffcc00">New Skill: ${newSkill.name}!</span>`;
  }

  const el = document.getElementById("levelup-content");
  el.innerHTML = `
    <div>Level <span class="stat-up">${player.level}</span>!</div>
    <div class="stat-up">HP +${hpGain} → ${player.maxHp}</div>
    <div class="stat-up">SP +${spGain} → ${player.maxSp}</div>
    <div class="stat-up">ATK +${atkGain} → ${player.atk}</div>
    <div class="stat-up">DEF +${defGain} → ${player.def}</div>
    ${skillMsg}
  `;

  G.ui.show("levelup");
  document.getElementById("btn-levelup-ok").onclick = () => {
    G.ui.hideScreen("levelup");
    G.ui.updateHUD(player);
  };
}
