/* ========================================
   app.js — VioScan AI Dashboard Logic
   ======================================== */

// ── CONFIG ──────────────────────────────
const API_BASE = 'http://localhost:8000';
const USE_MOCK = false; // Real backend on :8000

// ── VIOLATION TYPES ──────────────────────
const VIOLATIONS = {
  'Helmet':      { color: '#f43f5e', emoji: '🪖', fine: 1000 },
  'No-Helmet':   { color: '#f43f5e', emoji: '🚫', fine: 1000 },
  'Red Light':   { color: '#8b5cf6', emoji: '🔴', fine: 1500 },
  'Triple Riding': { color: '#f97316', emoji: '🏍️', fine: 2000 },
  'Wrong Side':  { color: '#06b6d4', emoji: '↩️',  fine: 2500 },
  'No Seatbelt': { color: '#10b981', emoji: '🔓', fine: 1000 },
  'Stop Line':   { color: '#f59e0b', emoji: '⛔', fine: 500  },
  'Illegal Park':{ color: '#3b82f6', emoji: '🅿️',  fine: 750  },
};

const LOCATIONS = [
  'MG Road', 'Koramangala', 'Whitefield', 'Marathahalli',
  'Hebbal', 'Rajajinagar', 'Jayanagar', 'BTM Layout',
  'Indiranagar', 'Electronic City', 'Yeshwanthpur', 'HSR Layout',
];

const PLATES = [
  'KA-01-MH-2341', 'KA-03-AB-9821', 'KA-05-CD-5678',
  'KA-51-MX-3412', 'KA-02-ZP-8834', 'MH-12-EF-4567',
  'KA-04-GH-1234', 'KA-09-KL-7890', 'KA-19-MN-6543',
  'KA-41-PQ-2210', 'KA-23-RS-8765', 'KA-07-UV-3456',
];

// ── STATE ────────────────────────────────
let detectionLog = [];
let charts = {};
let liveInterval = null;

// ── INIT ─────────────────────────────────
document.addEventListener('DOMContentLoaded', () => {
  initClock();
  initStats();
  try {
    initCharts();
  } catch (e) {
    console.error("Failed to initialize charts:", e);
  }
  initTable();
  initHeatmap();
  initReports();
  setupUpload();
  startLiveFeed();
  
  // Load saved Gemini API Key
  const savedKey = localStorage.getItem('gemini_api_key');
  if (savedKey) {
    const input = document.getElementById('gemini-key-input');
    if (input) input.value = savedKey;
  }
  
  showPage('dashboard', document.querySelector('.nav-item.active'));
});

// ── CLOCK ────────────────────────────────
function initClock() {
  const el = document.getElementById('header-time');
  function tick() {
    const now = new Date();
    el.textContent = now.toLocaleTimeString('en-IN', {
      hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: false
    });
  }
  tick();
  setInterval(tick, 1000);
}

// ── PAGE NAVIGATION ───────────────────────
function showPage(pageId, clickedEl) {
  // Hide all pages
  document.querySelectorAll('.page').forEach(p => p.classList.remove('active'));
  // Show target
  document.getElementById('page-' + pageId).classList.add('active');
  // Update nav
  document.querySelectorAll('.nav-item').forEach(n => n.classList.remove('active'));
  if (clickedEl) clickedEl.classList.add('active');
  // Update header
  const titles = {
    dashboard: ['Live Dashboard', 'Real-time traffic violation intelligence — Bengaluru'],
    detect:    ['Detect Violations', 'Upload image to run AI-powered violation detection'],
    heatmap:   ['Violation Heatmap', 'Geographic distribution of traffic violations — Bengaluru'],
    reports:   ['Evidence Reports', 'Searchable violation records and analytics'],
    pipeline:  ['AI Pipeline', 'System architecture and model performance metrics'],
  };
  document.getElementById('page-title').textContent    = titles[pageId][0];
  document.getElementById('page-subtitle').textContent = titles[pageId][1];
  return false;
}

// ── STATS ANIMATION ───────────────────────
function animateCount(el, target, prefix = '', suffix = '') {
  const duration = 1200;
  const start = parseInt(el.textContent.replace(/[^0-9]/g, '')) || 0;
  const startTime = performance.now();
  function step(now) {
    const progress = Math.min((now - startTime) / duration, 1);
    const ease = 1 - Math.pow(1 - progress, 3);
    const value = Math.round(start + (target - start) * ease);
    el.textContent = prefix + value.toLocaleString('en-IN') + suffix;
    if (progress < 1) requestAnimationFrame(step);
  }
  requestAnimationFrame(step);
}

function initStats() {
  setTimeout(() => animateCount(document.getElementById('stat-total'),   2847), 200);
  setTimeout(() => animateCount(document.getElementById('stat-helmet'),  1423), 400);
  setTimeout(() => animateCount(document.getElementById('stat-redlight'), 634), 600);
  setTimeout(() => animateCount(document.getElementById('stat-fine'),   2847000, '₹'), 800);
}

// ── CHARTS ───────────────────────────────
function initCharts() {
  Chart.defaults.color = '#94a3b8';
  Chart.defaults.font.family = 'Inter';

  // Line Chart
  const hours = ['00:00','02:00','04:00','06:00','08:00','10:00','12:00','14:00','16:00','18:00','20:00','22:00'];
  charts.line = new Chart(document.getElementById('lineChart'), {
    type: 'line',
    data: {
      labels: hours,
      datasets: [
        {
          label: 'Helmet', data: [45,62,80,110,143,160,148,134,120,108,95,78],
          borderColor: '#f43f5e', backgroundColor: 'rgba(244,63,94,0.1)',
          tension: 0.4, fill: true, pointRadius: 3, pointHoverRadius: 6,
        },
        {
          label: 'Red Light', data: [20,35,55,70,65,80,74,68,60,52,45,38],
          borderColor: '#8b5cf6', backgroundColor: 'rgba(139,92,246,0.1)',
          tension: 0.4, fill: true, pointRadius: 3, pointHoverRadius: 6,
        },
        {
          label: 'Parking', data: [15,25,40,60,75,70,68,72,65,55,48,35],
          borderColor: '#f97316', backgroundColor: 'rgba(249,115,22,0.1)',
          tension: 0.4, fill: true, pointRadius: 3, pointHoverRadius: 6,
        }
      ]
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      interaction: { mode: 'index', intersect: false },
      plugins: {
        legend: { display: false },
        tooltip: { backgroundColor: 'rgba(8,13,26,0.9)', borderColor: 'rgba(255,255,255,0.1)', borderWidth: 1 }
      },
      scales: {
        x: { grid: { color: 'rgba(255,255,255,0.05)' }, ticks: { font: { size: 11 } } },
        y: { grid: { color: 'rgba(255,255,255,0.05)' }, ticks: { font: { size: 11 } }, min: 0 }
      },
      animation: { duration: 1000 }
    }
  });

  // Doughnut Chart
  const donutData = [
    { label: 'No Helmet',    value: 42, color: '#f43f5e' },
    { label: 'Red Light',    value: 22, color: '#8b5cf6' },
    { label: 'Illegal Park', value: 18, color: '#06b6d4' },
    { label: 'Triple Ride',  value: 10, color: '#f97316' },
    { label: 'Wrong Side',   value: 8,  color: '#10b981' },
  ];
  charts.donut = new Chart(document.getElementById('doughnutChart'), {
    type: 'doughnut',
    data: {
      labels: donutData.map(d => d.label),
      datasets: [{
        data: donutData.map(d => d.value),
        backgroundColor: donutData.map(d => d.color + 'bb'),
        borderColor: donutData.map(d => d.color),
        borderWidth: 2,
        hoverOffset: 8,
      }]
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      cutout: '65%',
      plugins: {
        legend: { display: false },
        tooltip: { backgroundColor: 'rgba(8,13,26,0.9)', borderColor: 'rgba(255,255,255,0.1)', borderWidth: 1 }
      },
      animation: { duration: 800 }
    }
  });

  // Donut legend
  const legend = document.getElementById('donut-legend');
  donutData.forEach(d => {
    legend.innerHTML += `
      <div style="display:flex;align-items:center;justify-content:space-between;font-size:12px">
        <span><span style="display:inline-block;width:8px;height:8px;border-radius:50%;background:${d.color};margin-right:6px"></span>${d.label}</span>
        <span style="font-weight:600">${d.value}%</span>
      </div>`;
  });

  // Bar chart for reports — Y axis MUST start at 0
  const barCtx = document.getElementById('barChart').getContext('2d');
  charts.bar = new Chart(barCtx, {
    type: 'bar',
    data: {
      labels: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'],
      datasets: [
        {
          label: 'No Helmet',
          data: [320, 280, 310, 350, 290, 420, 380],
          backgroundColor: 'rgba(244,63,94,0.75)',
          borderColor: 'rgba(244,63,94,1)',
          borderWidth: 1,
          borderRadius: 4,
          barPercentage: 0.7,
          categoryPercentage: 0.8,
        },
        {
          label: 'Red Light',
          data: [180, 160, 190, 210, 170, 230, 200],
          backgroundColor: 'rgba(139,92,246,0.75)',
          borderColor: 'rgba(139,92,246,1)',
          borderWidth: 1,
          borderRadius: 4,
          barPercentage: 0.7,
          categoryPercentage: 0.8,
        },
        {
          label: 'Parking',
          data: [120, 140, 130, 160, 180, 200, 150],
          backgroundColor: 'rgba(6,182,212,0.75)',
          borderColor: 'rgba(6,182,212,1)',
          borderWidth: 1,
          borderRadius: 4,
          barPercentage: 0.7,
          categoryPercentage: 0.8,
        }
      ]
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      interaction: { mode: 'index', intersect: false },
      plugins: {
        legend: {
          labels: { font: { size: 11 }, color: '#94a3b8', boxWidth: 12, padding: 16 }
        },
        tooltip: { backgroundColor: 'rgba(8,13,26,0.9)', borderColor: 'rgba(255,255,255,0.1)', borderWidth: 1 }
      },
      scales: {
        x: {
          grid: { color: 'rgba(255,255,255,0.05)' },
          ticks: { color: '#94a3b8', font: { size: 11 } }
        },
        y: {
          grid: { color: 'rgba(255,255,255,0.05)' },
          ticks: { color: '#94a3b8', font: { size: 11 } },
          min: 0,       // ← Key fix: always start at 0
          suggestedMax: 500
        }
      }
    }
  });
}

// ── LIVE TABLE ────────────────────────────
function generateDetection() {
  const types = Object.keys(VIOLATIONS);
  const type = types[Math.floor(Math.random() * types.length)];
  const conf = 0.72 + Math.random() * 0.26;
  const vsi  = (3 + Math.random() * 6.5).toFixed(1);
  const sev  = vsi >= 8 ? 'HIGH' : vsi >= 5 ? 'MED' : 'LOW';
  return {
    time: new Date().toLocaleTimeString('en-IN', {hour12: false}),
    location: LOCATIONS[Math.floor(Math.random() * LOCATIONS.length)],
    type,
    vehicle: ['Two-Wheeler', 'Car', 'Auto', 'Truck'][Math.floor(Math.random() * 4)],
    plate: PLATES[Math.floor(Math.random() * PLATES.length)],
    conf, vsi, sev,
    fine: VIOLATIONS[type].fine,
  };
}

function addTableRow(d) {
  const tbody = document.getElementById('detections-tbody');
  const v = VIOLATIONS[d.type] || { color: '#94a3b8', emoji: '⚠️' };
  const confPct = Math.round(d.conf * 100);
  const row = document.createElement('tr');
  row.style.animation = 'fadeIn 0.4s ease';
  row.innerHTML = `
    <td style="font-family:'JetBrains Mono',monospace;font-size:12px">${d.time}</td>
    <td>${d.location}</td>
    <td>
      <span class="violation-tag" style="background:${v.color}22;border:1px solid ${v.color}55;color:${v.color}">
        ${v.emoji} ${d.type}
      </span>
    </td>
    <td style="color:#94a3b8">${d.vehicle}</td>
    <td style="font-family:'JetBrains Mono',monospace;font-size:12px">${d.plate}</td>
    <td>
      <div class="confidence-bar">
        <div class="conf-track">
          <div class="conf-fill" style="width:${confPct}%;background:${v.color}"></div>
        </div>
        <span style="font-size:11px;color:#94a3b8;min-width:32px">${confPct}%</span>
      </div>
    </td>
    <td><span class="severity-pill ${d.sev}">${d.sev}</span></td>
    <td style="color:#10b981;font-weight:600">₹${d.fine}</td>
  `;
  tbody.insertBefore(row, tbody.firstChild);
  if (tbody.children.length > 20) tbody.removeChild(tbody.lastChild);
  detectionLog.unshift(d);
}

function initTable() {
  for (let i = 0; i < 8; i++) addTableRow(generateDetection());
}

function startLiveFeed() {
  setInterval(() => {
    const d = generateDetection();
    addTableRow(d);
    // Update stats
    const totalEl = document.getElementById('stat-total');
    const cur = parseInt(totalEl.textContent.replace(/,/g, '')) || 2847;
    animateCount(totalEl, cur + 1);
  }, 3000);
}

// ── HEATMAP ───────────────────────────────
const HOTSPOTS = [
  { name: 'MG Road',        x: 370, y: 270, r: 45, count: 512, type: 'No Helmet',   intensity: 1.0 },
  { name: 'Koramangala',    x: 410, y: 360, r: 35, count: 387, type: 'Red Light',   intensity: 0.85 },
  { name: 'Marathahalli',   x: 580, y: 180, r: 30, count: 298, type: 'Triple Ride', intensity: 0.72 },
  { name: 'Hebbal',         x: 360, y: 115, r: 28, count: 264, type: 'Wrong Side',  intensity: 0.65 },
  { name: 'Whitefield',     x: 600, y: 290, r: 25, count: 231, type: 'No Helmet',   intensity: 0.58 },
  { name: 'BTM Layout',     x: 400, y: 450, r: 28, count: 218, type: 'Parking',     intensity: 0.55 },
  { name: 'Rajajinagar',    x: 195, y: 260, r: 22, count: 187, type: 'Red Light',   intensity: 0.48 },
  { name: 'Indiranagar',    x: 480, y: 280, r: 22, count: 173, type: 'No Helmet',   intensity: 0.44 },
  { name: 'Electronic City',x: 420, y: 520, r: 20, count: 142, type: 'Seatbelt',    intensity: 0.38 },
  { name: 'Jayanagar',      x: 250, y: 420, r: 20, count: 131, type: 'Stop Line',   intensity: 0.35 },
  { name: 'Yeshwanthpur',   x: 145, y: 140, r: 18, count: 118, type: 'Parking',     intensity: 0.30 },
  { name: 'HSR Layout',     x: 490, y: 420, r: 18, count: 104, type: 'No Helmet',   intensity: 0.27 },
];

function initHeatmap() {
  renderHotspots(HOTSPOTS);
  initZonesTable();
}

function renderHotspots(hotspots) {
  const layer = document.getElementById('hotspot-layer');
  const tooltip = document.getElementById('map-tooltip');
  layer.innerHTML = '';

  hotspots.forEach(h => {
    const g = document.createElementNS('http://www.w3.org/2000/svg', 'g');
    // Glow circle
    const glow = document.createElementNS('http://www.w3.org/2000/svg', 'circle');
    glow.setAttribute('cx', h.x); glow.setAttribute('cy', h.y);
    glow.setAttribute('r', h.r * 1.8);
    const intensity = h.intensity;
    const color = intensity > 0.8 ? '#f43f5e' : intensity > 0.5 ? '#f97316' : '#06b6d4';
    glow.setAttribute('fill', color + '22');
    // Main circle
    const circle = document.createElementNS('http://www.w3.org/2000/svg', 'circle');
    circle.setAttribute('cx', h.x); circle.setAttribute('cy', h.y);
    circle.setAttribute('r', h.r);
    circle.setAttribute('fill', color + '66');
    circle.setAttribute('stroke', color);
    circle.setAttribute('stroke-width', '1.5');
    circle.style.cursor = 'pointer';
    // Pulse animation
    circle.innerHTML = `<animate attributeName="r" values="${h.r};${h.r*1.15};${h.r}" dur="${2+Math.random()}s" repeatCount="indefinite"/>`;

    g.appendChild(glow); g.appendChild(circle);

    // Tooltip events
    g.addEventListener('mouseenter', (e) => {
      const rect = document.querySelector('.map-bg').getBoundingClientRect();
      const svgRect = document.querySelector('.map-svg').getBoundingClientRect();
      const scaleX = svgRect.width / 800;
      const scaleY = svgRect.height / 600;
      const tooltipX = h.x * scaleX;
      const tooltipY = h.y * scaleY;
      tooltip.style.display = 'block';
      tooltip.style.left = tooltipX + 'px';
      tooltip.style.top  = tooltipY + 'px';
      document.getElementById('tooltip-location').textContent = h.name;
      document.getElementById('tooltip-count').textContent = `${h.count} violations`;
      document.getElementById('tooltip-type').textContent = `Top: ${h.type}`;
    });
    g.addEventListener('mouseleave', () => { tooltip.style.display = 'none'; });
    layer.appendChild(g);
  });
}

function setMapFilter(type, btn) {
  document.querySelectorAll('.filter-btn').forEach(b => b.classList.remove('active'));
  btn.classList.add('active');
  if (type === 'all') { renderHotspots(HOTSPOTS); return; }
  const typeMap = { helmet: 'No Helmet', redlight: 'Red Light', parking: 'Parking' };
  const filtered = HOTSPOTS.filter(h => h.type === typeMap[type]);
  renderHotspots(filtered);
}

function initZonesTable() {
  const tbody = document.getElementById('zones-tbody');
  const actions = ['Deploy extra patrol', 'Install speed camera', 'Add signage', 'Increase fines'];
  HOTSPOTS.slice(0, 8).forEach((h, i) => {
    const intensity = h.intensity;
    const sev = intensity > 0.8 ? 'HIGH' : intensity > 0.5 ? 'MED' : 'LOW';
    const score = Math.round(intensity * 100);
    const color = sev === 'HIGH' ? '#f43f5e' : sev === 'MED' ? '#f97316' : '#06b6d4';
    tbody.innerHTML += `
      <tr>
        <td style="font-weight:700;color:${color}">#${i+1}</td>
        <td>${h.name}</td>
        <td><span class="violation-tag" style="background:${color}22;border:1px solid ${color}55;color:${color}">⚠️ ${h.type}</span></td>
        <td style="font-weight:600">${h.count}</td>
        <td>
          <div class="confidence-bar">
            <div class="conf-track"><div class="conf-fill" style="width:${score}%;background:${color}"></div></div>
            <span style="font-size:11px;color:#94a3b8;min-width:30px">${score}/100</span>
          </div>
        </td>
        <td style="color:#94a3b8;font-size:12px">${actions[i % 4]}</td>
      </tr>`;
  });
}

// ── REPORTS ───────────────────────────────
function initReports() {
  // Summary items
  const items = [
    { label: 'Total Violations', val: '2,847', color: '#f43f5e' },
    { label: 'Fine Collected',   val: '₹28,47,000', color: '#10b981' },
    { label: 'Unique Vehicles',  val: '1,923', color: '#8b5cf6' },
    { label: 'Avg Confidence',   val: '91.4%', color: '#06b6d4' },
    { label: 'Peak Hour',        val: '09:00 AM', color: '#f97316' },
    { label: 'Top Zone',         val: 'MG Road', color: '#f59e0b' },
  ];
  const container = document.getElementById('summary-items');
  items.forEach(item => {
    container.innerHTML += `
      <div class="summary-item">
        <span>${item.label}</span>
        <span class="summary-val" style="color:${item.color}">${item.val}</span>
      </div>`;
  });

  // Evidence cards
  renderEvidenceCards(detectionLog.length > 0 ? detectionLog : generateMockRecords());
}

function generateMockRecords() {
  return Array.from({length: 12}, () => generateDetection());
}

function renderEvidenceCards(records) {
  const grid = document.getElementById('evidence-grid');
  grid.innerHTML = '';
  // Real sample images for evidence thumbnails
  const thumbs = [
    'samples/no_helmet.jpg', 'samples/red_light.jpg', 'samples/parking.jpg',
    'samples/triple_riding.jpg', 'samples/no_helmet_2.jpg', 'samples/red_light_2.jpg',
    'samples/wrong_side.jpg', 'samples/parking_2.jpg',
  ];
  records.slice(0, 12).forEach((r, i) => {
    const v = VIOLATIONS[r.type] || { color: '#94a3b8', emoji: '⚠️' };
    const thumb = thumbs[i % thumbs.length];
    grid.innerHTML += `
      <div class="evidence-card" onclick="showToast('Evidence #EV${String(i+1).padStart(4,'0')} loaded')">
        <div class="evidence-img" style="background:url('${thumb}') center/cover no-repeat">
          <div style="position:absolute;top:8px;right:8px">
            <span class="violation-tag" style="background:${v.color}cc;color:white;font-size:10px">
              ${r.type}
            </span>
          </div>
        </div>
        <div class="evidence-meta">
          <div class="evidence-type" style="color:${v.color}">${r.type}</div>
          <div class="evidence-plate">${r.plate}</div>
          <div style="display:flex;justify-content:space-between;align-items:center;margin-top:4px">
            <div class="evidence-time">${r.time} · ${r.location}</div>
            <span style="font-size:11px;color:#10b981;font-weight:600">₹${r.fine}</span>
          </div>
        </div>
      </div>`;
  });
}

function searchRecords(query) {
  const q = query.toLowerCase();
  const records = generateMockRecords().filter(r =>
    r.plate.toLowerCase().includes(q) ||
    r.type.toLowerCase().includes(q) ||
    r.location.toLowerCase().includes(q)
  );
  renderEvidenceCards(records.length > 0 ? records : generateMockRecords());
}

function filterReports(period) {
  const multipliers = { today: 1, week: 7, month: 30 };
  const m = multipliers[period] || 1;
  renderEvidenceCards(generateMockRecords());
  showToast(`Showing ${period} records`);
}

function generateReport() {
  showToast('📊 PDF Report generating... (feature in backend)');
}

// ── DETECT PAGE ───────────────────────────
function setupUpload() {
  const zone = document.getElementById('upload-zone');
  zone.addEventListener('dragover', (e) => {
    e.preventDefault(); zone.classList.add('drag-over');
  });
  zone.addEventListener('dragleave', () => zone.classList.remove('drag-over'));
  zone.addEventListener('drop', (e) => {
    e.preventDefault(); zone.classList.remove('drag-over');
    const file = e.dataTransfer.files[0];
    if (file && (file.type.startsWith('image/') || file.type.startsWith('video/'))) {
      processFile(file);
    }
  });
  zone.addEventListener('click', () => document.getElementById('file-input').click());
}

function handleFileUpload(event) {
  const file = event.target.files[0];
  if (file) processFile(file);
}

function processFile(file) {
  if (file.type.startsWith('video/')) {
    runVideoDetection(file);
  } else {
    const reader = new FileReader();
    reader.onload = (e) => runDetection(e.target.result, file.name);
    reader.readAsDataURL(file);
  }
}

// ── VIDEO DETECTION ──────────────────────
function runVideoDetection(file) {
  document.getElementById('result-placeholder').style.display = 'none';
  document.getElementById('result-content').style.display = 'none';
  document.getElementById('processing-badge').style.display = 'flex';

  const steps = ['step-preprocess','step-detect','step-classify','step-ocr','step-evidence'];
  steps.forEach((id, i) => {
    setTimeout(() => {
      document.querySelectorAll('.pipeline-step').forEach(s => s.classList.remove('active'));
      document.getElementById(id).classList.add('active');
    }, i * 500);
  });

  // Send video to backend
  const formData = new FormData();
  formData.append('file', file);

  fetch(`${API_BASE}/api/detect/video`, {
    method: 'POST',
    body: formData
  })
  .then(r => r.json())
  .then(data => {
    document.getElementById('processing-badge').style.display = 'none';
    document.querySelectorAll('.pipeline-step').forEach(s => s.classList.remove('active'));

    const detectionsEl = document.getElementById('result-detections');
    detectionsEl.innerHTML = '';

    // Show video summary
    const summary = data.summary || {};
    const total = data.total_violations || 0;
    detectionsEl.innerHTML += `
      <div class="detection-item" style="border-left:3px solid #8b5cf6">
        <div style="font-size:20px">🎥</div>
        <div>
          <div class="det-type" style="color:#8b5cf6">Video Analysis Complete</div>
          <div style="font-size:11px;color:#475569">${data.frames_analyzed || 0} frames analyzed</div>
        </div>
        <div style="margin-left:auto;text-align:right">
          <div class="det-conf">${total} violations found</div>
        </div>
      </div>`;

    // Show each violation type found
    if (summary) {
      Object.entries(summary).forEach(([type, count]) => {
        const vInfo = VIOLATIONS[type] || { color: '#94a3b8', fine: 500 };
        detectionsEl.innerHTML += `
          <div class="detection-item">
            <div style="width:8px;height:8px;border-radius:50%;background:${vInfo.color}"></div>
            <div>
              <div class="det-type" style="color:${vInfo.color}">${type}</div>
              <div style="font-size:11px;color:#475569">Fine: ₹${vInfo.fine} each</div>
            </div>
            <div style="margin-left:auto;text-align:right">
              <div class="det-conf">${count} detections</div>
              <div style="font-size:11px;color:#10b981;font-weight:600">₹${vInfo.fine * count}</div>
            </div>
          </div>`;
      });
    }

    // Show annotated frame if available
    if (data.annotated_frame) {
      const canvas = document.getElementById('detection-canvas');
      const ctx = canvas.getContext('2d');
      const img = new Image();
      img.onload = () => {
        canvas.width = img.width;
        canvas.height = img.height;
        ctx.drawImage(img, 0, 0);
      };
      img.src = 'data:image/jpeg;base64,' + data.annotated_frame;
    }

    document.getElementById('result-content').style.display = 'block';
    showToast(`🎥 Video: ${total} violations in ${data.frames_analyzed || 0} frames`);
  })
  .catch(() => {
    // Fallback: mock video results
    document.getElementById('processing-badge').style.display = 'none';
    const detectionsEl = document.getElementById('result-detections');
    detectionsEl.innerHTML = `
      <div class="detection-item" style="border-left:3px solid #8b5cf6">
        <div style="font-size:20px">🎥</div>
        <div>
          <div class="det-type" style="color:#8b5cf6">Video Analysis (Demo)</div>
          <div style="font-size:11px;color:#475569">150 frames analyzed</div>
        </div>
        <div style="margin-left:auto;text-align:right">
          <div class="det-conf">23 violations found</div>
        </div>
      </div>
      <div class="detection-item">
        <div style="width:8px;height:8px;border-radius:50%;background:#f43f5e"></div>
        <div>
          <div class="det-type" style="color:#f43f5e">No-Helmet</div>
          <div style="font-size:11px;color:#475569">Fine: ₹1000 each</div>
        </div>
        <div style="margin-left:auto;text-align:right">
          <div class="det-conf">15 detections</div>
          <div style="font-size:11px;color:#10b981;font-weight:600">₹15,000</div>
        </div>
      </div>
      <div class="detection-item">
        <div style="width:8px;height:8px;border-radius:50%;background:#8b5cf6"></div>
        <div>
          <div class="det-type" style="color:#8b5cf6">Helmet (Safe)</div>
          <div style="font-size:11px;color:#475569">No fine</div>
        </div>
        <div style="margin-left:auto;text-align:right">
          <div class="det-conf">8 detections</div>
          <div style="font-size:11px;color:#10b981;font-weight:600">₹0</div>
        </div>
      </div>`;
    document.getElementById('result-content').style.display = 'block';
    showToast('🎥 Video analysis complete (demo mode)');
  });
}

function loadSample(type, idx) {
  // Real photorealistic Indian traffic images — multiple per type
  const sampleSets = {
    helmet: [
      { img: 'samples/no_helmet.jpg' },
      { img: 'samples/no_helmet_2.jpg' },
    ],
    redlight: [
      { img: 'samples/red_light.jpg' },
      { img: 'samples/red_light_2.jpg' },
    ],
    parking: [
      { img: 'samples/parking.jpg' },
      { img: 'samples/parking_2.jpg' },
    ],
    tripling: [
      { img: 'samples/triple_riding.jpg' },
      { img: 'samples/wrong_side.jpg' },
    ],
  };

  const set = sampleSets[type];
  const sample = idx !== undefined ? set[idx] : set[Math.floor(Math.random() * set.length)];

  // Start time for screening sync
  const startTime = Date.now();

  // Show processing animation
  document.getElementById('result-placeholder').style.display = 'none';
  document.getElementById('result-content').style.display = 'none';
  document.getElementById('processing-badge').style.display = 'flex';

  // Reset Gemini badge
  document.getElementById('gemini-badge').textContent = 'Processing';
  document.getElementById('gemini-badge').style.background = 'rgba(245,158,11,0.15)';
  document.getElementById('gemini-badge').style.color = '#f59e0b';
  document.getElementById('gemini-badge').style.borderColor = 'rgba(245,158,11,0.3)';
  document.getElementById('gemini-note').textContent = 'Screening image and running YOLOv8 detection...';

  const steps = ['step-preprocess','step-detect','step-classify','step-ocr','step-evidence'];
  steps.forEach((id, i) => {
    setTimeout(() => {
      document.querySelectorAll('.pipeline-step').forEach(s => s.classList.remove('active'));
      document.getElementById(id).classList.add('active');
    }, i * 350);
  });

  // Convert image file to base64 data URL and send to backend for real YOLOv8 detection!
  const img = new Image();
  img.onload = function() {
    const canvas = document.createElement('canvas');
    canvas.width = img.width;
    canvas.height = img.height;
    const ctx = canvas.getContext('2d');
    ctx.drawImage(img, 0, 0);
    const dataURL = canvas.toDataURL('image/jpeg');
    
    const geminiKey = localStorage.getItem('gemini_api_key') || '';
    fetch(`${API_BASE}/api/detect`, {
      method: 'POST',
      headers: {
        'X-Gemini-Key': geminiKey
      },
      body: (() => { const fd = new FormData(); fd.append('file', dataURLToBlob(dataURL)); return fd; })()
    })
    .then(r => r.json())
    .then(data => {
      // Sync display with the end of the 1800ms screening animation
      const elapsed = Date.now() - startTime;
      const delay = Math.max(0, 1800 - elapsed);
      setTimeout(() => {
        showDetectionResult(dataURL, data.violations, '📷', sample.img.split('/').pop(), data.gemini_verified);
      }, delay);
    })
    .catch(() => {
      const elapsed = Date.now() - startTime;
      const delay = Math.max(0, 1800 - elapsed);
      setTimeout(() => {
        showToast('⚠️ Backend offline — showing mock results');
        showDetectionResult(dataURL, [
          { type: 'No-Helmet', conf: 0.91, x: 0.2, y: 0.2, w: 0.2, h: 0.25 }
        ], '🏍️', sample.img.split('/').pop(), null);
      }, delay);
    });
  };
  img.src = sample.img;
}

function loadVideoSample() {
  document.getElementById('result-placeholder').style.display = 'none';
  document.getElementById('result-content').style.display = 'none';
  document.getElementById('processing-badge').style.display = 'flex';

  const steps = ['step-preprocess','step-detect','step-classify','step-ocr','step-evidence'];
  steps.forEach((id, i) => {
    setTimeout(() => {
      document.querySelectorAll('.pipeline-step').forEach(s => s.classList.remove('active'));
      document.getElementById(id).classList.add('active');
    }, i * 350);
  });

  fetch('samples/traffic_sample.mp4')
    .then(res => res.blob())
    .then(blob => {
      const file = new File([blob], 'traffic_sample.mp4', { type: 'video/mp4' });
      runVideoDetection(file);
    });
}


function runDetection(imageData, filename) {
  const startTime = Date.now();
  
  // Show processing
  document.getElementById('result-placeholder').style.display = 'none';
  document.getElementById('result-content').style.display = 'none';
  document.getElementById('processing-badge').style.display = 'flex';

  // Reset Gemini badge
  document.getElementById('gemini-badge').textContent = 'Processing';
  document.getElementById('gemini-badge').style.background = 'rgba(245,158,11,0.15)';
  document.getElementById('gemini-badge').style.color = '#f59e0b';
  document.getElementById('gemini-badge').style.borderColor = 'rgba(245,158,11,0.3)';
  document.getElementById('gemini-note').textContent = 'Screening image and running YOLOv8 detection...';

  // Animate pipeline steps
  const steps = ['step-preprocess', 'step-detect', 'step-classify', 'step-ocr', 'step-evidence'];
  steps.forEach((id, i) => {
    setTimeout(() => {
      document.querySelectorAll('.pipeline-step').forEach(s => s.classList.remove('active'));
      document.getElementById(id).classList.add('active');
    }, i * 350);
  });

  const geminiKey = localStorage.getItem('gemini_api_key') || '';
  fetch(`${API_BASE}/api/detect`, {
    method: 'POST',
    headers: {
      'X-Gemini-Key': geminiKey
    },
    body: (() => { const fd = new FormData(); fd.append('file', dataURLToBlob(imageData)); return fd; })()
  })
  .then(r => r.json())
  .then(data => {
    const elapsed = Date.now() - startTime;
    const delay = Math.max(0, 1800 - elapsed);
    setTimeout(() => {
      showDetectionResult(imageData, data.violations, '🖼️', filename, data.gemini_verified);
    }, delay);
  })
  .catch(() => {
    const elapsed = Date.now() - startTime;
    const delay = Math.max(0, 1800 - elapsed);
    setTimeout(() => {
      showToast('⚠️ Backend offline — showing mock results');
      showDetectionResult(imageData, [
        { type: 'No-Helmet', conf: 0.91, x: 0.2, y: 0.2, w: 0.2, h: 0.25 }
      ], '🏍️', filename, null);
    }, delay);
  });
}

function showDetectionResult(imageData, violations, emoji, name, geminiVerified) {
  document.getElementById('processing-badge').style.display = 'none';
  document.querySelectorAll('.pipeline-step').forEach(s => s.classList.remove('active'));

  const canvas = document.getElementById('detection-canvas');
  const ctx    = canvas.getContext('2d');

  if (imageData) {
    const img = new Image();
    img.onload = () => {
      canvas.width  = img.naturalWidth  || img.width;
      canvas.height = img.naturalHeight || img.height;
      // Max display width
      const maxW = 560;
      if (canvas.width > maxW) {
        const scale = maxW / canvas.width;
        canvas.style.width  = maxW + 'px';
        canvas.style.height = Math.round(canvas.height * scale) + 'px';
      } else {
        canvas.style.width  = '';
        canvas.style.height = '';
      }
      ctx.drawImage(img, 0, 0);
      drawBoxes(ctx, canvas, violations);
    };
    img.src = imageData; // works for both dataURL and relative paths
  } else {
    canvas.width  = 600;
    canvas.height = 400;
    canvas.style.width  = '';
    canvas.style.height = '';
    ctx.fillStyle = '#0d1427';
    ctx.fillRect(0, 0, 600, 400);
    ctx.font = '80px serif';
    ctx.textAlign = 'center';
    ctx.fillText(emoji, 300, 200);
    ctx.font = '16px Inter, sans-serif';
    ctx.fillStyle = '#475569';
    ctx.fillText(`Sample: ${name}`, 300, 260);
    drawBoxes(ctx, canvas, violations);
  }

  // Show detection items
  const detectionsEl = document.getElementById('result-detections');
  detectionsEl.innerHTML = '';
  violations.forEach((v, i) => {
    const vInfo = VIOLATIONS[v.type] || { color: '#94a3b8', emoji: '⚠️', fine: 500 };
    const confVal = v.confidence || v.conf || 0;
    
    // Check if confidence is below 50% to waive fine
    const isBelow50 = confVal < 0.50;
    const fineText = isBelow50 ? `<span style="color:#f43f5e;text-decoration:line-through">₹${vInfo.fine}</span> <span style="font-size:10px;color:#94a3b8">(Waived: <50% Conf)</span>` : `₹${vInfo.fine}`;
    const fineColor = isBelow50 ? '#94a3b8' : '#10b981';

    detectionsEl.innerHTML += `
      <div class="detection-item" style="animation-delay:${i*0.1}s">
        <div style="font-size:20px">${vInfo.emoji}</div>
        <div>
          <div class="det-type" style="color:${vInfo.color}">${v.type}</div>
          <div style="font-size:11px;color:#475569">VSI Score: ${(4 + Math.random()*5).toFixed(1)}</div>
        </div>
        <div style="margin-left:auto;text-align:right">
          <div class="det-conf">${Math.round(confVal*100)}% confidence</div>
          <div style="font-size:11px;color:${fineColor};font-weight:600">Fine: ${fineText}</div>
        </div>
      </div>`;
  });

  // Render Gemini validation results
  const badgeEl = document.getElementById('gemini-badge');
  const noteEl  = document.getElementById('gemini-note');
  if (geminiVerified) {
    const isReal = geminiVerified.status !== "mock_verification";
    badgeEl.textContent = isReal ? "GEMINI VERIFIED" : "LOCAL RULE CHECK";
    badgeEl.style.background = isReal ? "rgba(16,185,129,0.15)" : "rgba(139,92,246,0.15)";
    badgeEl.style.color = isReal ? "#10b981" : "var(--violet)";
    badgeEl.style.borderColor = isReal ? "rgba(16,185,129,0.3)" : "rgba(139,92,246,0.3)";
    
    let note = geminiVerified.officer_note || '';
    if (geminiVerified.verifications && geminiVerified.verifications.length > 0) {
      const verDetails = geminiVerified.verifications.map(v => `${v.type}: ${v.status}`).join(', ');
      note += ` [${verDetails}]`;
    }
    noteEl.textContent = note;
  } else {
    badgeEl.textContent = "WAITING";
    badgeEl.style.background = "rgba(148,163,184,0.15)";
    badgeEl.style.color = "#94a3b8";
    badgeEl.style.borderColor = "rgba(148,163,184,0.3)";
    noteEl.textContent = "No verification performed. Key is missing.";
  }

  document.getElementById('result-content').style.display = 'block';
}


function drawBoxes(ctx, canvas, violations) {
  violations.forEach((v) => {
    const vInfo = VIOLATIONS[v.type] || { color: '#94a3b8' };
    const box = v.bbox || v;
    const x = box.x * canvas.width;
    const y = box.y * canvas.height;
    const w = box.w * canvas.width;
    const h = box.h * canvas.height;

    // Box
    ctx.strokeStyle = vInfo.color;
    ctx.lineWidth   = 2.5;
    ctx.shadowBlur  = 12;
    ctx.shadowColor = vInfo.color;
    ctx.strokeRect(x, y, w, h);
    ctx.shadowBlur  = 0;

    // Label bg
    const confidenceVal = v.confidence || v.conf || 0;
    const label = `${v.type} ${Math.round(confidenceVal * 100)}%`;
    ctx.font = 'bold 12px Inter, sans-serif';
    const textW = ctx.measureText(label).width;
    ctx.fillStyle = vInfo.color;
    ctx.fillRect(x - 1, y - 22, textW + 12, 20);

    // Label text
    ctx.fillStyle = 'white';
    ctx.fillText(label, x + 5, y - 6);
  });
}

function dataURLToBlob(dataURL) {
  const parts = dataURL.split(',');
  const mime  = parts[0].match(/:(.*?);/)[1];
  const bin   = atob(parts[1]);
  const arr   = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) arr[i] = bin.charCodeAt(i);
  return new Blob([arr], { type: mime });
}

// ── TOAST ────────────────────────────────
function showToast(msg, duration = 3000) {
  const existing = document.querySelector('.toast');
  if (existing) existing.remove();
  const toast = document.createElement('div');
  toast.className = 'toast';
  toast.textContent = msg;
  document.body.appendChild(toast);
  setTimeout(() => { toast.style.opacity = '0'; setTimeout(() => toast.remove(), 300); }, duration);
}

function saveGeminiKey(val) {
  localStorage.setItem('gemini_api_key', val);
  showToast("🔑 Gemini API Key saved locally!");
}
