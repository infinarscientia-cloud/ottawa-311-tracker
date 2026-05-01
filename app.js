/* Infinar Scientia — Ottawa 311 Tracker — app.js */

const ARCGIS_API =
  "https://services.arcgis.com/G6F8XLCl5KtAlZ2G/arcgis/rest/services/" +
  "Ottawa_311_Open_Data/FeatureServer/0/query";

let allRecords = [];
let chartInstance = null;

/* ── Fetch from ArcGIS REST ── */
async function fetchArcGIS() {
  const params = new URLSearchParams({
    where: "Opened_Date >= DATE '2024-01-01'",
    outFields: "Ward,Type,Status,Opened_Date,Closed_Date",
    f: "json",
    resultRecordCount: 2000,
    orderByFields: "Opened_Date DESC",
  });
  const res = await fetch(`${ARCGIS_API}?${params}`);
  if (!res.ok) throw new Error("ArcGIS API error: " + res.status);
  const data = await res.json();
  if (!data.features || data.features.length === 0) throw new Error("No features returned");
  return data.features.map((f) => f.attributes);
}

/* ── Field normalizer ── */
function getWard(r) {
  return (r["Ward"] || r["Ward | Quartier"] || r["ward"] || "").trim() || null;
}
function getType(r) {
  return (r["Type"] || r["Type | Type"] || r["type"] || "Unknown").trim();
}
function getStatus(r) {
  return (r["Status"] || r["Status | État"] || r["status"] || "").trim();
}
function getDays(r) {
  const o = r["Opened_Date"] || r["Opened Date"] || r["opened_date"];
  const c = r["Closed_Date"] || r["Closed Date"] || r["closed_date"];
  if (!o || !c) return null;
  const open = typeof o === "number" ? o : Date.parse(o);
  const close = typeof c === "number" ? c : Date.parse(c);
  if (isNaN(open) || isNaN(close) || close <= open) return null;
  const days = (close - open) / 86_400_000;
  return days > 0 && days < 730 ? days : null;
}

/* ── Aggregate by ward ── */
function aggregate(records, categoryFilter) {
  const wardMap = {};
  const types = new Set();

  for (const r of records) {
    const ward = getWard(r);
    const type = getType(r);
    if (!ward) continue;
    types.add(type);
    if (categoryFilter && type !== categoryFilter) continue;
    if (!wardMap[ward]) wardMap[ward] = { total: 0, count: 0, resolved: 0 };
    wardMap[ward].count++;
    const days = getDays(r);
    if (days !== null) {
      wardMap[ward].total += days;
      wardMap[ward].resolved++;
    }
  }
  return { wardMap, types };
}

/* ── Populate category filter ── */
function populateCatFilter(types) {
  const sel = document.getElementById("catFilter");
  const cur = sel.value;
  sel.innerHTML = '<option value="">All service types</option>';
  [...types].sort().forEach((t) => {
    const opt = document.createElement("option");
    opt.value = t;
    opt.textContent = t;
    if (t === cur) opt.selected = true;
    sel.appendChild(opt);
  });
}

/* ── Sort entries ── */
function sortEntries(entries, mode) {
  return [...entries].sort((a, b) => {
    if (mode === "volume") return b.count - a.count;
    if (mode === "ward") return a.ward.localeCompare(b.ward);
    return (a.avg ?? 9999) - (b.avg ?? 9999);
  });
}

/* ── Color by avg ── */
function barColor(avg) {
  if (avg === null) return "#444441";
  if (avg < 3) return "#4ade80";
  if (avg > 10) return "#f87171";
  return "#60a5fa";
}

/* ── Pill HTML ── */
function pill(avg) {
  if (avg === null) return '<span class="pill pill-none">no data</span>';
  if (avg < 3) return `<span class="pill pill-fast">${avg.toFixed(1)}d</span>`;
  if (avg > 10) return `<span class="pill pill-slow">${avg.toFixed(1)}d</span>`;
  return `<span class="pill pill-mid">${avg.toFixed(1)}d</span>`;
}

/* ── Render metrics ── */
function renderMetrics(entries) {
  const withData = entries.filter((e) => e.avg !== null);
  const total = entries.reduce((s, e) => s + e.count, 0);
  const cityAvg = withData.length
    ? withData.reduce((s, e) => s + e.avg, 0) / withData.length
    : null;
  const fastest = withData.length
    ? withData.reduce((a, b) => (a.avg < b.avg ? a : b))
    : null;
  const slowest = withData.length
    ? withData.reduce((a, b) => (a.avg > b.avg ? a : b))
    : null;

  document.getElementById("metricsGrid").innerHTML = `
    <div class="metric-card">
      <div class="metric-label">Requests sampled</div>
      <div class="metric-value">${total.toLocaleString()}</div>
      <div class="metric-sub">2024–present</div>
    </div>
    <div class="metric-card">
      <div class="metric-label">City-wide avg</div>
      <div class="metric-value">${cityAvg ? cityAvg.toFixed(1) + "d" : "—"}</div>
      <div class="metric-sub">days to resolve</div>
    </div>
    <div class="metric-card">
      <div class="metric-label">Fastest ward</div>
      <div class="metric-value" style="font-size:1.4rem">${fastest ? fastest.ward : "—"}</div>
      <div class="metric-sub">${fastest ? fastest.avg.toFixed(1) + " days avg" : ""}</div>
    </div>
    <div class="metric-card">
      <div class="metric-label">Slowest ward</div>
      <div class="metric-value" style="font-size:1.4rem">${slowest ? slowest.ward : "—"}</div>
      <div class="metric-sub">${slowest ? slowest.avg.toFixed(1) + " days avg" : ""}</div>
    </div>
  `;
}

/* ── Render chart ── */
function renderChart(sorted) {
  const labels = sorted.map((e) => e.ward);
  const data = sorted.map((e) => (e.avg !== null ? parseFloat(e.avg.toFixed(1)) : 0));
  const colors = sorted.map((e) => barColor(e.avg));

  const h = Math.max(400, labels.length * 30 + 80);
  const container = document.querySelector(".chart-container");
  container.style.minHeight = h + "px";

  if (chartInstance) chartInstance.destroy();
  const canvas = document.getElementById("wardChart");
  chartInstance = new Chart(canvas, {
    type: "bar",
    data: {
      labels,
      datasets: [
        {
          label: "Avg. days to resolve",
          data,
          backgroundColor: colors,
          borderRadius: 4,
          borderSkipped: false,
        },
      ],
    },
    options: {
      indexAxis: "y",
      responsive: true,
      maintainAspectRatio: false,
      plugins: {
        legend: { display: false },
        tooltip: {
          backgroundColor: "#1c1c1c",
          borderColor: "rgba(255,255,255,0.1)",
          borderWidth: 1,
          titleColor: "#f0ede8",
          bodyColor: "#888680",
          padding: 12,
          callbacks: {
            label: (ctx) => {
              const e = sorted[ctx.dataIndex];
              return [
                ` ${e.avg !== null ? e.avg.toFixed(1) + " days avg" : "no resolved data"}`,
                ` ${e.count.toLocaleString()} requests`,
              ];
            },
          },
        },
      },
      scales: {
        x: {
          beginAtZero: true,
          grid: { color: "rgba(255,255,255,0.05)" },
          ticks: {
            color: "#555350",
            font: { family: "'DM Mono', monospace", size: 11 },
            callback: (v) => v + "d",
          },
        },
        y: {
          grid: { display: false },
          ticks: {
            color: "#888680",
            font: { family: "'DM Sans', sans-serif", size: 12 },
          },
        },
      },
    },
  });
}

/* ── Render table ── */
function renderTable(sorted) {
  const maxCount = Math.max(...sorted.map((e) => e.count));
  const tbody = document.getElementById("wardTableBody");
  tbody.innerHTML = sorted
    .map(
      (e) => `
    <tr>
      <td>${e.ward}</td>
      <td style="font-family:'DM Mono',monospace">${e.avg !== null ? e.avg.toFixed(1) + " days" : "—"}</td>
      <td>
        <div class="bar-wrap">
          <div class="bar-bg">
            <div class="bar-fill" style="width:${Math.round((e.count / maxCount) * 100)}%"></div>
          </div>
          <span class="bar-num">${e.count.toLocaleString()}</span>
        </div>
      </td>
      <td>${pill(e.avg)}</td>
    </tr>
  `
    )
    .join("");
}

/* ── Full render pass ── */
function renderAll() {
  const cat = document.getElementById("catFilter").value;
  const sort = document.getElementById("sortMode").value;
  const { wardMap, types } = aggregate(allRecords, cat);

  populateCatFilter(types);

  const entries = Object.entries(wardMap).map(([ward, d]) => ({
    ward,
    avg: d.resolved > 0 ? d.total / d.resolved : null,
    count: d.count,
  }));

  const sorted = sortEntries(entries, sort);
  renderMetrics(entries);
  renderChart(sorted);
  renderTable(sorted);
}

/* ── Sample fallback data ── */
function loadSampleData() {
  const wards = [
    ["Rideau-Vanier (12)", 15, 220, 180],
    ["Somerset (14)", 5, 310, 290],
    ["Kitchissippi (15)", 3, 270, 260],
    ["Capital (17)", 18, 190, 150],
    ["Gloucester-Southgate (10)", 4, 290, 275],
    ["Barrhaven West (3)", 2, 180, 175],
    ["Alta Vista (18)", 11, 240, 200],
    ["Stittsville (6)", 2.5, 160, 155],
    ["Bay (7)", 7, 200, 185],
    ["Orléans West (2)", 13, 210, 170],
    ["College (8)", 6, 230, 215],
    ["Knoxdale-Merivale (9)", 8, 220, 200],
    ["Riverside South (22)", 3, 140, 135],
    ["Osgoode (20)", 22, 130, 110],
    ["West Carleton-March (5)", 9, 150, 130],
    ["Rideau-Jock (21)", 14, 160, 130],
    ["Beacon Hill-Cyrville (11)", 6, 195, 180],
    ["Kanata North (4)", 4, 210, 200],
  ];

  // synthesize fake records
  const now = Date.now();
  allRecords = [];
  const types = ["Roads and Transportation", "Parking Control", "Water and the Environment", "By-Law Services", "Garbage and Recycling"];
  wards.forEach(([ward, avgDays, count]) => {
    for (let i = 0; i < count; i++) {
      const opened = now - Math.random() * 365 * 86_400_000;
      const closed = opened + (avgDays + (Math.random() - 0.5) * avgDays) * 86_400_000;
      allRecords.push({
        Ward: ward,
        Type: types[Math.floor(Math.random() * types.length)],
        Status: "Resolved",
        Opened_Date: opened,
        Closed_Date: closed,
      });
    }
  });

  document.getElementById("heroMeta").textContent =
    "⚠ Showing sample data — live API rate-limited from browser. Deploy to a server for live data.";
  document.getElementById("footerDate").textContent = "Sample data · " + new Date().toLocaleDateString("en-CA");
}

/* ── Bootstrap ── */
async function init() {
  document.getElementById("footerDate").textContent = new Date().toLocaleDateString("en-CA");

  try {
    const records = await fetchArcGIS();
    allRecords = records;
    const total = records.length;
    document.getElementById("heroMeta").textContent =
      `${total.toLocaleString()} requests loaded from open.ottawa.ca · Updated ${new Date().toLocaleDateString("en-CA")}`;
    document.getElementById("footerDate").textContent = "Live data · " + new Date().toLocaleDateString("en-CA");
  } catch (err) {
    console.warn("Live data unavailable, using sample:", err.message);
    loadSampleData();
  }

  renderAll();

  document.getElementById("catFilter").addEventListener("change", renderAll);
  document.getElementById("sortMode").addEventListener("change", renderAll);
}

init();
