(() => {
  'use strict';

  const presets = [
    { name: 'LED bulb', watts: 9, standby: 0, hours: 5 },
    { name: 'Incandescent bulb', watts: 60, standby: 0, hours: 4 },
    { name: 'Refrigerator', watts: 150, standby: 0, hours: 8 },
    { name: 'Television', watts: 100, standby: 1, hours: 4 },
    { name: 'Laptop', watts: 60, standby: 1, hours: 6 },
    { name: 'Desktop computer', watts: 200, standby: 3, hours: 6 },
    { name: 'Washing machine', watts: 500, standby: 1, hours: 1 },
    { name: 'Air conditioner', watts: 1200, standby: 0, hours: 6 },
    { name: 'Water heater', watts: 1500, standby: 0, hours: 2 },
    { name: 'Custom device', watts: 100, standby: 0, hours: 2 }
  ];
  const loadList = document.querySelector('#load-list');
  const cableList = document.querySelector('#cable-list');
  const form = document.querySelector('#form');
  const $ = (selector) => document.querySelector(selector);
  const number = (selector, fallback = 0) => {
    const value = Number($(selector).value);
    return Number.isFinite(value) && value >= 0 ? value : fallback;
  };
  const safeNumber = (element, fallback = 0) => {
    const value = Number(element.value);
    return Number.isFinite(value) && value >= 0 ? value : fallback;
  };
  const clamp = (value, min, max) => Math.min(max, Math.max(min, value));
  const fmt = (value, digits = 1) => new Intl.NumberFormat(undefined, {
    maximumFractionDigits: digits,
    minimumFractionDigits: 0
  }).format(Number.isFinite(value) ? value : 0);
  const escapeText = (value) => String(value).replace(/[&<>"']/g, (char) => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
  })[char]);

  function makeField(label, key, value, options = {}) {
    const wrap = document.createElement('label');
    wrap.append(document.createTextNode(label));
    let input;
    if (options.choices) {
      input = document.createElement('select');
      for (const [choice, text] of options.choices) {
        const option = document.createElement('option');
        option.value = choice;
        option.textContent = text;
        input.append(option);
      }
    } else {
      input = document.createElement('input');
      input.type = 'number';
      input.min = '0';
      input.step = options.step || 'any';
      input.inputMode = 'decimal';
    }
    input.dataset.key = key;
    input.value = String(value);
    wrap.append(input);
    return wrap;
  }

  function addLoad(preset = presets[presets.length - 1]) {
    const entry = document.createElement('div');
    entry.className = 'entry load-entry';
    entry.innerHTML = '<div class="entry-head"><h3>Device or lighting</h3><button type="button" class="remove-entry" aria-label="Remove device">Remove</button></div><div class="grid"></div>';
    const grid = entry.querySelector('.grid');
    grid.append(
      makeField('Name', 'name', preset.name, { step: undefined }),
      makeField('Power while in use (W)', 'watts', preset.watts, { step: '1' }),
      makeField('Standby power (W)', 'standby', preset.standby, { step: '1' }),
      makeField('Hours used per day', 'hours', preset.hours, { step: '0.1' }),
      makeField('Quantity', 'quantity', 1, { step: '1' })
    );
    loadList.append(entry);
    recalculate();
  }

  function addCable() {
    const entry = document.createElement('div');
    entry.className = 'entry cable-entry';
    entry.innerHTML = '<div class="entry-head"><h3>Circuit cable</h3><button type="button" class="remove-entry" aria-label="Remove cable">Remove</button></div><div class="grid"></div>';
    const grid = entry.querySelector('.grid');
    grid.append(
      makeField('Material', 'material', 'copper', { choices: [['copper', 'Copper'], ['aluminium', 'Aluminium']] }),
      makeField('One-way length (m)', 'length', 10, { step: '0.1' }),
      makeField('Conductor area (mm²)', 'area', 2.5, { step: '0.1' }),
      makeField('Operating current (A)', 'current', 10, { step: '0.1' }),
      makeField('Circuit voltage (V)', 'voltage', 230, { step: '1' }),
      makeField('Hours in use per day', 'hours', 8, { step: '0.1' })
    );
    cableList.append(entry);
    recalculate();
  }

  function readEntries(selector) {
    return [...document.querySelectorAll(selector)].map((entry) => {
      const values = {};
      for (const input of entry.querySelectorAll('[data-key]')) {
        values[input.dataset.key] = input.tagName === 'SELECT' ? input.value : safeNumber(input);
      }
      return values;
    });
  }

  function setText(el, text) { el.textContent = text; }

  function renderStats(stats, currency) {
    const cards = [
      ['Estimated use', `${fmt(stats.total)} kWh`, 'Loads plus cable and transformer losses'],
      ['Solar estimate', `${fmt(stats.solar)} kWh`, '30-day production'],
      ['Estimated grid energy', `${fmt(stats.grid)} kWh`, 'Monthly use net of solar'],
      ['Estimated monthly cost', `${fmt(stats.cost)} ${currency}`, 'Grid energy × entered price']
    ];
    $('#stats').replaceChildren(...cards.map(([label, value, note]) => {
      const card = document.createElement('div');
      card.className = 'stat';
      const strong = document.createElement('strong');
      strong.textContent = value;
      const title = document.createElement('span');
      title.textContent = label;
      const detail = document.createElement('span');
      detail.textContent = note;
      card.append(strong, title, document.createElement('br'), detail);
      return card;
    }));
  }

  function renderBars(segments) {
    const max = Math.max(1, ...segments.map((item) => item.value));
    const rows = segments.map(({ label, value }) => {
      const row = document.createElement('div');
      row.className = 'bar-row';
      const name = document.createElement('span');
      name.textContent = label;
      const track = document.createElement('div');
      track.className = 'bar-track';
      track.setAttribute('role', 'img');
      track.setAttribute('aria-label', `${label}: ${fmt(value)} kilowatt-hours`);
      const fill = document.createElement('div');
      fill.className = 'bar-fill';
      fill.style.width = `${Math.max(value > 0 ? 1 : 0, value / max * 100)}%`;
      track.append(fill);
      const amount = document.createElement('span');
      amount.textContent = `${fmt(value)} kWh`;
      row.append(name, track, amount);
      return row;
    });
    $('#bars').replaceChildren(...rows);
  }

  function calculateCable(cable) {
    const rho = cable.material === 'aluminium' ? 0.036 : 0.0225;
    const resistance = cable.area > 0 ? rho * cable.length * 2 / cable.area : 0;
    const drop = cable.current * resistance;
    const dropPct = cable.voltage > 0 ? drop / cable.voltage * 100 : 0;
    const loss = cable.current ** 2 * resistance * clamp(cable.hours, 0, 24) * 30 / 1000;
    return { resistance, drop, dropPct, loss };
  }

  function renderCableReport(cables, results) {
    const report = $('#cable-report');
    if (!cables.length) {
      report.innerHTML = '<p class="hint">No cables added. Add circuit details to estimate voltage drop and losses.</p>';
      return;
    }
    report.replaceChildren(...cables.map((cable, index) => {
      const result = results[index];
      const box = document.createElement('div');
      const warning = result.dropPct > 3;
      box.className = `report${warning ? ' warning' : ''}`;
      const title = document.createElement('strong');
      title.textContent = `Cable ${index + 1}: ${fmt(result.dropPct, 2)}% voltage drop`;
      const detail = document.createElement('p');
      detail.textContent = `${fmt(result.drop, 2)} V estimated drop · ${fmt(result.loss)} kWh/month estimated resistive loss. ${warning ? 'Review this circuit with a qualified electrician; this estimate does not determine safe cable sizing.' : 'Verify the design and protection with a qualified electrician.'}`;
      box.append(title, detail);
      return box;
    }));
  }

  function renderTips(stats, cables, cableResults, loads) {
    const tips = [];
    const largest = [...loads].sort((a, b) => b.energy - a.energy)[0];
    if (largest && largest.energy > 0) {
      tips.push(`${largest.name || 'Your largest listed load'} is your largest device estimate (${fmt(largest.energy)} kWh/month); check its hours of use and efficiency label.`);
    }
    if (stats.solar > 0) tips.push('Solar production is netted against monthly use; actual savings depend on when generation and consumption occur.');
    if (cables.some((_, i) => cableResults[i].dropPct > 3)) tips.push('At least one cable has an estimated voltage drop above 3%; ask a qualified electrician to review it.');
    if (stats.transformer > 0) tips.push(`Estimated transformer losses are ${fmt(stats.transformer)} kWh/month; compare the input values with the nameplate and actual loading.`);
    if (!tips.length) tips.push('Add your devices, actual usage hours, and electricity price to identify the largest opportunities to save.');
    $('#tips').replaceChildren(...tips.map((tip) => {
      const li = document.createElement('li');
      li.textContent = tip;
      return li;
    }));
  }

  function recalculate() {
    if (!form) return;
    const loads = readEntries('.load-entry').map((item) => {
      const hours = clamp(item.hours, 0, 24);
      const energy = (item.watts * hours + item.standby * (24 - hours)) * 30 * item.quantity / 1000;
      return { name: item.name, energy };
    });
    const cables = readEntries('.cable-entry');
    const cableResults = cables.map(calculateCable);
    const cableLoss = cableResults.reduce((sum, item) => sum + item.loss, 0);
    const rated = number('#tr-kva');
    const load = number('#tr-load');
    const loadHours = clamp(number('#tr-hours', 8), 0, 24);
    const transformer = rated > 0
      ? (number('#tr-p0') * 24 * 30 + number('#tr-pk') * (load / rated) ** 2 * loadHours * 30) / 1000
      : 0;
    const loadEnergy = loads.reduce((sum, item) => sum + item.energy, 0);
    const total = loadEnergy + cableLoss + transformer;
    const solar = number('#kwp') * clamp(number('#sun', 5), 0, 12) * clamp(number('#pr', 0.8), 0, 1) * 30;
    const grid = Math.max(0, total - solar);
    const price = number('#price', 0.25);
    const currency = ($('#currency').value.trim() || 'currency').slice(0, 5);
    const stats = { total, solar: Math.min(solar, total), grid, cost: grid * price, transformer };
    renderStats(stats, currency);
    renderBars([
      { label: 'Devices', value: loadEnergy },
      { label: 'Cable losses', value: cableLoss },
      { label: 'Transformer losses', value: transformer },
      { label: 'Solar production', value: stats.solar }
    ]);
    renderCableReport(cables, cableResults);
    renderTips(stats, cables, cableResults, loads);
    saveState();
  }

  const storageStatus = document.createElement('p');
  storageStatus.className = 'hint';
  storageStatus.setAttribute('role', 'status');
  storageStatus.setAttribute('aria-live', 'polite');
  $('#general').append(storageStatus);

  function saveState() {
    try {
      localStorage.setItem('energy-optimizer-state', JSON.stringify({
        fields: [...form.querySelectorAll('input:not([data-key]), select:not([data-key])')].map((el) => [el.id, el.value]),
        loads: readEntries('.load-entry'),
        cables: readEntries('.cable-entry')
      }));
      storageStatus.textContent = 'Your inputs are saved in this browser.';
    } catch (error) {
      storageStatus.textContent = 'Could not save your inputs in this browser. You can still use the calculator.';
      console.error('Unable to save Energy Optimizer inputs:', error);
    }
  }

  function restoreState() {
    try {
      const saved = localStorage.getItem('energy-optimizer-state');
      if (!saved) return false;
      const state = JSON.parse(saved);
      if (!state || !Array.isArray(state.fields)) return false;
      for (const [id, value] of state.fields) {
        const field = document.getElementById(id);
        if (field && typeof value === 'string') field.value = value;
      }
      if (Array.isArray(state.loads)) {
        for (const load of state.loads) addLoad({ name: String(load.name || 'Device'), watts: safeStateNumber(load.watts), standby: safeStateNumber(load.standby), hours: safeStateNumber(load.hours) });
        state.loads.forEach((load, index) => {
          const entry = loadList.children[index];
          for (const key of ['quantity']) {
            const input = entry?.querySelector(`[data-key="${key}"]`);
            if (input) input.value = String(safeStateNumber(load[key], 1));
          }
        });
      }
      if (Array.isArray(state.cables)) {
        for (const cable of state.cables) {
          addCable();
          const entry = cableList.lastElementChild;
          for (const [key, value] of Object.entries(cable)) {
            const input = entry.querySelector(`[data-key="${key}"]`);
            if (input) input.value = String(value);
          }
        }
      }
      return true;
    } catch (error) {
      storageStatus.textContent = 'Saved inputs could not be restored; the calculator has started with default values.';
      console.error('Unable to restore Energy Optimizer inputs:', error);
      return false;
    }
  }

  function safeStateNumber(value, fallback = 0) {
    const parsed = Number(value);
    return Number.isFinite(parsed) && parsed >= 0 ? parsed : fallback;
  }

  function resetAll() {
    localStorage.removeItem('energy-optimizer-state');
    form.reset();
    loadList.replaceChildren();
    cableList.replaceChildren();
    storageStatus.textContent = '';
    recalculate();
  }

  const presetSelect = $('#preset');
  for (const preset of presets) {
    const option = document.createElement('option');
    option.value = preset.name;
    option.textContent = preset.name;
    presetSelect.append(option);
  }
  $('#add-load').addEventListener('click', () => {
    addLoad(presets.find((preset) => preset.name === presetSelect.value) || presets[presets.length - 1]);
  });
  $('#add-cable').addEventListener('click', addCable);
  $('#print').addEventListener('click', () => window.print());
  $('#reset').addEventListener('click', resetAll);
  document.addEventListener('click', (event) => {
    const button = event.target.closest('.remove-entry');
    if (button) {
      button.closest('.entry').remove();
      recalculate();
    }
  });
  form.addEventListener('input', recalculate);
  form.addEventListener('change', recalculate);
  presetSelect.addEventListener('change', () => {});

  const restored = restoreState();
  if (!restored) {
    addLoad(presets[0]);
    addLoad(presets[2]);
    storageStatus.textContent = '';
  }
  recalculate();
})();
