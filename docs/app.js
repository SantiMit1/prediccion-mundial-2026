(function () {
  'use strict';

  var charts = {};
  var data = null;
  var roundById = {};
  var roundShortById = {};
  var matchById = {};
  var lastFocused = null;

  var state = {
    distScope: 'global',
    analysisScope: 'all',
    matchRound: 'all',
    query: ''
  };

  var OUTCOMES = ['1', 'X', '2'];
  var OUTCOME_NAMES = { '1': 'Equipo A', 'X': 'Empate', '2': 'Equipo B' };
  var OUTCOME_FULL = { '1': '1 · Equipo A', 'X': 'X · Empate', '2': '2 · Equipo B' };
  var MONTHS_SHORT = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];
  var MONTHS_LONG = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];

  var GLOBAL_BUCKETS = [
    { range: '0%-49%', min: 0, max: 49 },
    { range: '50%-59%', min: 50, max: 59 },
    { range: '60%-69%', min: 60, max: 69 },
    { range: '70%-79%', min: 70, max: 79 },
    { range: '80%-89%', min: 80, max: 89 },
    { range: '90%-100%', min: 90, max: 100 }
  ];

  var COLORS = {
    home: '#22c55e',
    draw: '#f59e0b',
    away: '#60a5fa',
    green: '#22c55e',
    greenLight: '#4ade80',
    gold: '#f5c451',
    grid: 'rgba(255, 255, 255, 0.06)',
    tick: '#9db3a9',
    muted: '#d5e3dc'
  };

  var CHART_FALLBACK_TEXT = 'No se pudo cargar Chart.js';
  var LOAD_ERROR_HTML = 'No se pudo cargar data.json. Serví la carpeta con <code>python -m http.server -d docs 8000</code> y abrí http://localhost:8000';

  /* ---------- Utilidades ---------- */

  var nfCache = {};

  function getNf(digits) {
    if (!nfCache[digits]) {
      nfCache[digits] = new Intl.NumberFormat('es-AR', {
        minimumFractionDigits: digits,
        maximumFractionDigits: digits
      });
    }
    return nfCache[digits];
  }

  function fmtInt(value) {
    return getNf(0).format(Number(value) || 0);
  }

  function fmtNum(value, digits) {
    var d = typeof digits === 'number' ? digits : 1;
    return getNf(d).format(Number(value) || 0);
  }

  function fmtPct(value, digits) {
    return fmtNum(value, typeof digits === 'number' ? digits : 1) + '%';
  }

  function fmtPct01(value01, digits) {
    return fmtPct((Number(value01) || 0) * 100, typeof digits === 'number' ? digits : 1);
  }

  function escapeHtml(value) {
    return String(value == null ? '' : value)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function normText(value) {
    var s = String(value == null ? '' : value).toLowerCase();
    if (typeof s.normalize === 'function') {
      s = s.normalize('NFD').replace(/[\u0300-\u036f]/g, '');
    }
    return s;
  }

  function clampPct(value) {
    var n = Number(value);
    if (!isFinite(n) || n < 0) return 0;
    if (n > 100) return 100;
    return n;
  }

  function parseYMD(value) {
    var parts = String(value == null ? '' : value).split('-');
    if (parts.length !== 3) return null;
    var y = parseInt(parts[0], 10);
    var m = parseInt(parts[1], 10);
    var d = parseInt(parts[2], 10);
    if (!y || !m || !d || m < 1 || m > 12 || d < 1 || d > 31) return null;
    return { y: y, m: m, d: d };
  }

  function fmtDateShort(value) {
    var p = parseYMD(value);
    if (!p) return String(value == null ? '' : value);
    return p.d + ' ' + MONTHS_SHORT[p.m - 1];
  }

  function fmtDateMedium(value) {
    var p = parseYMD(value);
    if (!p) return String(value == null ? '' : value);
    return p.d + ' ' + MONTHS_SHORT[p.m - 1] + ' ' + p.y;
  }

  function fmtDateLong(value) {
    var p = parseYMD(value);
    if (!p) return String(value == null ? '' : value);
    return p.d + ' de ' + MONTHS_LONG[p.m - 1] + ' de ' + p.y;
  }

  function fmtPeriod(period) {
    if (!period) return '';
    var start = parseYMD(period.start);
    var end = parseYMD(period.end);
    if (!start || !end) return '';
    if (start.y === end.y) {
      return fmtDateShort(period.start) + ' – ' + fmtDateMedium(period.end);
    }
    return fmtDateMedium(period.start) + ' – ' + fmtDateMedium(period.end);
  }

  function outcomeName(code) {
    var key = String(code);
    return OUTCOME_NAMES[key] || key;
  }

  function outcomeFull(code) {
    var key = String(code);
    return OUTCOME_FULL[key] || key;
  }

  function byId(id) {
    return document.getElementById(id);
  }

  function setText(id, text) {
    var el = byId(id);
    if (el) el.textContent = text;
  }

  /* ---------- Gráficos ---------- */

  function configureChartDefaults() {
    if (!window.Chart) return;
    var Chart = window.Chart;
    Chart.defaults.color = COLORS.tick;
    Chart.defaults.borderColor = COLORS.grid;
    Chart.defaults.font.family = "'Inter', system-ui, -apple-system, 'Segoe UI', sans-serif";
    Chart.defaults.font.size = 12;
    Chart.defaults.plugins.legend.labels.color = COLORS.muted;
    Chart.defaults.plugins.legend.labels.usePointStyle = true;
    Chart.defaults.plugins.legend.labels.boxWidth = 8;
    Chart.defaults.plugins.legend.labels.boxHeight = 8;
    Chart.defaults.plugins.legend.labels.padding = 16;
    Chart.defaults.plugins.tooltip.backgroundColor = 'rgba(8, 16, 13, 0.96)';
    Chart.defaults.plugins.tooltip.borderColor = 'rgba(255, 255, 255, 0.14)';
    Chart.defaults.plugins.tooltip.borderWidth = 1;
    Chart.defaults.plugins.tooltip.cornerRadius = 10;
    Chart.defaults.plugins.tooltip.padding = 12;
    Chart.defaults.plugins.tooltip.titleColor = '#f8fafc';
    Chart.defaults.plugins.tooltip.bodyColor = '#d5e3dc';
    Chart.defaults.plugins.tooltip.footerColor = '#9db3a9';
    Chart.defaults.plugins.tooltip.titleFont = { family: "'Outfit', 'Inter', sans-serif", weight: '600', size: 13 };
    Chart.defaults.plugins.tooltip.bodyFont = { family: "'Inter', system-ui, sans-serif", size: 12 };
  }

  function destroyChart(id) {
    if (charts[id]) {
      try {
        charts[id].destroy();
      } catch (err) {
        /* ignorar errores al destruir un gráfico previo */
      }
      delete charts[id];
    }
  }

  function showChartFallback(canvas) {
    canvas.hidden = true;
    canvas.style.display = 'none';
    var host = canvas.parentElement;
    if (!host) return;
    if (!host.querySelector('.chart-fallback')) {
      var div = document.createElement('div');
      div.className = 'chart-fallback';
      div.setAttribute('role', 'img');
      div.setAttribute('aria-label', CHART_FALLBACK_TEXT);
      div.textContent = CHART_FALLBACK_TEXT;
      host.appendChild(div);
    }
  }

  function mountChart(canvasId, config) {
    var canvas = byId(canvasId);
    if (!canvas) return;
    if (!window.Chart) {
      showChartFallback(canvas);
      return;
    }
    destroyChart(canvasId);
    try {
      charts[canvasId] = new window.Chart(canvas.getContext('2d'), config);
    } catch (err) {
      if (window.console && console.error) console.error('Error al crear el gráfico ' + canvasId + ':', err);
      showChartFallback(canvas);
    }
  }

  /* ---------- Hero / KPIs ---------- */

  function renderHero() {
    var s = data.summary;
    var rounds = data.rounds;

    setText('kpi-matches', fmtInt(s.matches));
    var periodText = '';
    if (rounds.length) {
      periodText = fmtInt(rounds.length) + ' rondas · ' + fmtDateShort(rounds[0].period.start) + ' – ' + fmtDateMedium(rounds[rounds.length - 1].period.end);
    }
    setText('kpi-matches-sub', periodText);

    setText('kpi-accuracy', fmtPct01(s.accuracy));
    setText('kpi-accuracy-sub', fmtInt(s.correct) + '/' + fmtInt(s.matches) + ' aciertos 1X2');

    setText('kpi-mae', fmtNum(s.mae.total, 2));
    setText('kpi-mae-sub', 'goles por partido · Equipo A ' + fmtNum(s.mae.home, 2) + ' · Equipo B ' + fmtNum(s.mae.away, 2));

    var confValues = data.matches.map(function (m) { return Number(m.pred_prob); }).filter(function (v) { return isFinite(v); });
    var confSum = confValues.reduce(function (acc, v) { return acc + v; }, 0);
    var confAvg = confValues.length ? confSum / confValues.length : 0;
    setText('kpi-confidence', fmtPct(confAvg, 1));
    setText('kpi-confidence-sub', 'probabilidad media del pick · ' + fmtInt(confValues.length) + ' partidos');
  }

  /* ---------- 01 · Rendimiento por ronda ---------- */

  function renderRoundCards() {
    var host = byId('rounds-cards');
    if (!host) return;
    host.innerHTML = data.rounds.map(function (r) {
      var s = r.summary;
      var acc = clampPct((Number(s.accuracy) || 0) * 100);
      return '<article class="round-card">' +
        '<div class="round-card-top">' +
          '<div>' +
            '<h3 class="round-name">' + escapeHtml(r.name) + '</h3>' +
            '<p class="round-period">' + escapeHtml(fmtPeriod(r.period)) + '</p>' +
          '</div>' +
          '<span class="round-acc" aria-label="Acierto ' + escapeHtml(fmtPct01(s.accuracy)) + '">' + escapeHtml(fmtPct01(s.accuracy)) + '</span>' +
        '</div>' +
        '<div class="round-progress" aria-hidden="true"><span style="width:' + acc.toFixed(1) + '%"></span></div>' +
        '<ul class="round-stats">' +
          '<li><span>Partidos</span><strong>' + fmtInt(s.matches) + '</strong></li>' +
          '<li><span>Aciertos</span><strong>' + fmtInt(s.correct) + '/' + fmtInt(s.matches) + '</strong></li>' +
          '<li><span>MAE total</span><strong>' + fmtNum(s.mae.total, 2) + '</strong></li>' +
        '</ul>' +
      '</article>';
    }).join('');
  }

  function renderAccuracyChart() {
    var rounds = data.rounds;
    var globalAcc = (Number(data.summary.accuracy) || 0) * 100;
    var barData = rounds.map(function (r) {
      return Math.round((Number(r.summary.accuracy) || 0) * 1000) / 10;
    });
    var lineData = rounds.map(function () {
      return Math.round(globalAcc * 10) / 10;
    });
    setText('legend-global-label', 'Global ' + fmtPct01(data.summary.accuracy));

    mountChart('accuracy-chart', {
      type: 'bar',
      data: {
        labels: rounds.map(function (r) { return r.short; }),
        datasets: [
          {
            type: 'bar',
            label: 'Acierto por ronda',
            data: barData,
            backgroundColor: 'rgba(34, 197, 94, 0.72)',
            hoverBackgroundColor: 'rgba(74, 222, 128, 0.95)',
            borderColor: 'rgba(74, 222, 128, 0.85)',
            borderWidth: 1,
            borderRadius: 8,
            maxBarThickness: 56,
            order: 2
          },
          {
            type: 'line',
            label: 'Global ' + fmtPct01(data.summary.accuracy),
            data: lineData,
            borderColor: COLORS.gold,
            backgroundColor: COLORS.gold,
            borderWidth: 2,
            borderDash: [6, 6],
            pointRadius: 0,
            pointHoverRadius: 4,
            pointStyle: 'line',
            fill: false,
            tension: 0,
            isGlobal: true,
            order: 1
          }
        ]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        interaction: { mode: 'index', intersect: false },
        plugins: {
          legend: { display: false },
          tooltip: {
            callbacks: {
              label: function (ctx) {
                if (ctx.dataset.isGlobal) {
                  return 'Global: ' + fmtPct01(data.summary.accuracy) + ' · ' + fmtInt(data.summary.correct) + '/' + fmtInt(data.summary.matches) + ' aciertos';
                }
                var r = rounds[ctx.dataIndex];
                if (!r) return '';
                return 'Acierto: ' + fmtPct01(r.summary.accuracy) + ' · ' + fmtInt(r.summary.correct) + '/' + fmtInt(r.summary.matches) + ' partidos';
              },
              footer: function (items) {
                if (!items || !items.length) return '';
                var r = rounds[items[0].dataIndex];
                return r ? r.name : '';
              }
            }
          }
        },
        scales: {
          x: {
            grid: { display: false },
            border: { display: false },
            ticks: { color: COLORS.tick, font: { size: 12, weight: '600' } }
          },
          y: {
            beginAtZero: true,
            max: 100,
            grid: { color: COLORS.grid },
            border: { display: false },
            ticks: {
              stepSize: 25,
              color: COLORS.tick,
              callback: function (value) { return fmtInt(value) + '%'; }
            }
          }
        }
      }
    });
  }

  /* ---------- 02 · Real vs. predicho ---------- */

  function buildPillsHtml(attr, items, activeValue) {
    return items.map(function (item) {
      return '<button type="button" class="pill" ' + attr + '="' + escapeHtml(item.value) + '" aria-pressed="' + (item.value === activeValue ? 'true' : 'false') + '">' + escapeHtml(item.label) + '</button>';
    }).join('');
  }

  function syncPressed(host, attr, value) {
    var buttons = host.querySelectorAll('button[' + attr + ']');
    for (var i = 0; i < buttons.length; i++) {
      buttons[i].setAttribute('aria-pressed', buttons[i].getAttribute(attr) === value ? 'true' : 'false');
    }
  }

  function setupDistControls() {
    var host = byId('dist-pills');
    if (!host) return;
    var items = [{ value: 'global', label: 'Global' }].concat(data.rounds.map(function (r) {
      return { value: r.id, label: r.short };
    }));
    host.innerHTML = buildPillsHtml('data-dist-scope', items, state.distScope);
    host.addEventListener('click', function (e) {
      var btn = e.target && e.target.closest ? e.target.closest('button[data-dist-scope]') : null;
      if (!btn) return;
      var value = btn.getAttribute('data-dist-scope') || 'global';
      if (value === state.distScope) return;
      state.distScope = value;
      syncPressed(host, 'data-dist-scope', value);
      renderDistribution();
    });
  }

  function renderDistribution() {
    var dist = data.summary.distribution;
    if (state.distScope !== 'global') {
      var round = roundById[state.distScope];
      if (round && round.distribution) dist = round.distribution;
    }
    var real = OUTCOMES.map(function (k) { return Number(dist.real[k]) || 0; });
    var pred = OUTCOMES.map(function (k) { return Number(dist.predicted[k]) || 0; });

    var summaryEl = byId('distribution-summary');
    if (summaryEl) {
      summaryEl.innerHTML = '<span class="dist-pair"><strong>Real</strong> · 1: ' + fmtInt(real[0]) + ' · X: ' + fmtInt(real[1]) + ' · 2: ' + fmtInt(real[2]) + '</span><span class="dist-sep" aria-hidden="true">/</span><span class="dist-pair"><strong>Predicho</strong> · 1: ' + fmtInt(pred[0]) + ' · X: ' + fmtInt(pred[1]) + ' · 2: ' + fmtInt(pred[2]) + '</span>';
    }

    mountChart('distribution-chart', {
      type: 'bar',
      data: {
        labels: ['Equipo A (1)', 'Empate (X)', 'Equipo B (2)'],
        datasets: [
          {
            label: 'Real',
            data: real,
            backgroundColor: 'rgba(203, 213, 225, 0.82)',
            hoverBackgroundColor: '#e2e8f0',
            borderColor: 'rgba(226, 232, 240, 0.65)',
            borderWidth: 1,
            borderRadius: 7,
            maxBarThickness: 46
          },
          {
            label: 'Predicho',
            data: pred,
            backgroundColor: 'rgba(34, 197, 94, 0.8)',
            hoverBackgroundColor: '#4ade80',
            borderColor: 'rgba(74, 222, 128, 0.85)',
            borderWidth: 1,
            borderRadius: 7,
            maxBarThickness: 46
          }
        ]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        interaction: { mode: 'index', intersect: false },
        plugins: {
          legend: { display: false },
          tooltip: {
            callbacks: {
              label: function (ctx) {
                var values = ctx.dataset.data || [];
                var total = 0;
                for (var i = 0; i < values.length; i++) total += Number(values[i]) || 0;
                var value = Number(ctx.raw) || 0;
                var pct = total > 0 ? (value / total) * 100 : 0;
                return ctx.dataset.label + ': ' + fmtInt(value) + ' partidos (' + fmtPct(pct, 1) + ')';
              }
            }
          }
        },
        scales: {
          x: {
            grid: { display: false },
            border: { display: false },
            ticks: { color: COLORS.tick, font: { size: 12, weight: '600' } }
          },
          y: {
            beginAtZero: true,
            grid: { color: COLORS.grid },
            border: { display: false },
            ticks: { precision: 0, color: COLORS.tick }
          }
        }
      }
    });
  }

  /* ---------- 03 · Análisis por ronda ---------- */

  function setupAnalysisControls() {
    var host = byId('analysis-pills');
    if (!host) return;
    var items = [{ value: 'all', label: 'Todas' }].concat(data.rounds.map(function (r) {
      return { value: r.id, label: r.short };
    }));
    host.innerHTML = buildPillsHtml('data-analysis-scope', items, state.analysisScope);
    host.addEventListener('click', function (e) {
      var btn = e.target && e.target.closest ? e.target.closest('button[data-analysis-scope]') : null;
      if (!btn) return;
      var value = btn.getAttribute('data-analysis-scope') || 'all';
      if (value === state.analysisScope) return;
      state.analysisScope = value;
      syncPressed(host, 'data-analysis-scope', value);
      renderAnalysis();
    });
  }

  function renderAnalysis() {
    renderAnalysisMeta();
    renderConfusion();
    renderConfidence();
  }

  function renderAnalysisMeta() {
    var scopeName = 'Todas las rondas';
    var s = data.summary;
    if (state.analysisScope !== 'all') {
      var round = roundById[state.analysisScope];
      if (round) {
        scopeName = round.name;
        s = round.summary;
      }
    }
    setText('analysis-scope-meta', scopeName + ' · ' + fmtInt(s.matches) + ' partidos · ' + fmtInt(s.correct) + '/' + fmtInt(s.matches) + ' aciertos (' + fmtPct01(s.accuracy) + ') · MAE total ' + fmtNum(s.mae.total, 2));
  }

  function getConfusion(scope) {
    var labels = ['1', 'X', '2'];
    var empty = function () {
      return labels.map(function () { return labels.map(function () { return 0; }); });
    };

    if (scope === 'all') {
      var matrix = empty();
      data.rounds.forEach(function (r) {
        var conf = r.confusion;
        if (!conf || !Array.isArray(conf.matrix)) return;
        var rLabels = (Array.isArray(conf.labels) && conf.labels.length === 3) ? conf.labels : labels;
        rLabels.forEach(function (rowLabel, i) {
          var gi = labels.indexOf(String(rowLabel));
          if (gi === -1) return;
          rLabels.forEach(function (colLabel, j) {
            var gj = labels.indexOf(String(colLabel));
            if (gj === -1) return;
            var row = conf.matrix[i] || [];
            matrix[gi][gj] += Number(row[j]) || 0;
          });
        });
      });
      return { labels: labels, matrix: matrix };
    }

    var round = roundById[scope];
    if (round && round.confusion && Array.isArray(round.confusion.matrix)) {
      var cLabels = (Array.isArray(round.confusion.labels) && round.confusion.labels.length === 3) ? round.confusion.labels.slice() : labels;
      return {
        labels: cLabels,
        matrix: round.confusion.matrix.map(function (row) {
          return row.map(function (v) { return Number(v) || 0; });
        })
      };
    }
    return { labels: labels, matrix: empty() };
  }

  function renderConfusion() {
    var host = byId('confusion-matrix');
    if (!host) return;

    var conf = getConfusion(state.analysisScope);
    var labels = conf.labels;
    var matrix = conf.matrix;
    var maxVal = 0;
    var total = 0;
    matrix.forEach(function (row) {
      row.forEach(function (value) {
        var v = Number(value) || 0;
        if (v > maxVal) maxVal = v;
        total += v;
      });
    });

    var scopeLabel = state.analysisScope === 'all'
      ? 'todas las rondas'
      : ((roundById[state.analysisScope] && roundById[state.analysisScope].name) || state.analysisScope);

    var headCells = labels.map(function (label) {
      return '<th scope="col">' + escapeHtml(outcomeFull(label)) + '</th>';
    }).join('');

    var bodyRows = matrix.map(function (row, i) {
      var rowLabel = labels[i];
      var cells = row.map(function (value, j) {
        var v = Number(value) || 0;
        var colLabel = labels[j];
        var diag = i === j;
        var ratio = maxVal > 0 ? v / maxVal : 0;
        var alpha = v === 0 ? 0.035 : (0.15 + 0.65 * ratio);
        var bg = diag
          ? 'rgba(34, 197, 94, ' + alpha.toFixed(3) + ')'
          : 'rgba(248, 113, 113, ' + alpha.toFixed(3) + ')';
        var pct = total > 0 ? fmtPct((v / total) * 100, 1) : fmtPct(0, 1);
        var title = outcomeFull(rowLabel) + ' real → ' + outcomeFull(colLabel) + ' predicho: ' + fmtInt(v) + ' partidos (' + pct + ')';
        return '<td class="cell' + (diag ? ' is-diag' : '') + (v === 0 ? ' is-zero' : '') + '" style="background:' + bg + '" title="' + escapeHtml(title) + '">' +
          '<span class="cell-value">' + fmtInt(v) + '</span>' +
          '<span class="cell-pct">' + pct + '</span>' +
        '</td>';
      }).join('');
      return '<tr><th scope="row">' + escapeHtml(outcomeFull(rowLabel)) + '</th>' + cells + '</tr>';
    }).join('');

    host.innerHTML =
      '<div class="matrix-axis matrix-axis-x" aria-hidden="true">Predicho →</div>' +
      '<div class="matrix-body">' +
        '<div class="matrix-axis matrix-axis-y" aria-hidden="true">Real →</div>' +
        '<div class="matrix-scroll">' +
          '<table class="confusion">' +
            '<caption class="sr-only">Matriz de confusión para ' + escapeHtml(scopeLabel) + ': filas resultado real, columnas resultado predicho. Total ' + fmtInt(total) + ' partidos.</caption>' +
            '<thead><tr><th scope="col"><span class="sr-only">Resultado real / predicho</span></th>' + headCells + '</tr></thead>' +
            '<tbody>' + bodyRows + '</tbody>' +
          '</table>' +
        '</div>' +
      '</div>';
  }

  function getConfidence(scope) {
    if (scope === 'all') {
      var items = [];
      GLOBAL_BUCKETS.forEach(function (bucket) {
        var upper = bucket.max >= 100 ? 100.0001 : bucket.max + 1;
        var inBucket = data.matches.filter(function (m) {
          var p = Number(m.pred_prob);
          return isFinite(p) && p >= bucket.min && p < upper;
        });
        if (!inBucket.length) return;
        var ok = 0;
        inBucket.forEach(function (m) { if (m.correct) ok += 1; });
        items.push({
          range: bucket.range,
          matches: inBucket.length,
          correct: ok,
          accuracy: ok / inBucket.length
        });
      });
      return items;
    }

    var round = roundById[scope];
    if (!round || !Array.isArray(round.confidence)) return [];
    return round.confidence.filter(function (c) {
      return c && Number(c.matches) > 0;
    }).map(function (c) {
      var matches = Number(c.matches) || 0;
      var correct = Number(c.correct) || 0;
      var accuracy = typeof c.accuracy === 'number' ? c.accuracy : (matches > 0 ? correct / matches : 0);
      return { range: String(c.range == null ? '' : c.range), matches: matches, correct: correct, accuracy: accuracy };
    });
  }

  function renderConfidence() {
    var host = byId('confidence-bars');
    if (!host) return;
    var items = getConfidence(state.analysisScope);
    if (!items.length) {
      host.innerHTML = '<p class="empty-note">Sin datos de confianza para esta selección.</p>';
      return;
    }
    host.innerHTML = items.map(function (c) {
      var acc = clampPct((Number(c.accuracy) || 0) * 100);
      var label = 'Confianza ' + c.range + ': ' + fmtPct01(c.accuracy) + ', ' + fmtInt(c.correct) + ' de ' + fmtInt(c.matches) + ' aciertos';
      return '<div class="conf-item">' +
        '<div class="conf-head">' +
          '<span class="conf-range">' + escapeHtml(c.range) + ' <span class="conf-n">n=' + fmtInt(c.matches) + '</span></span>' +
          '<span class="conf-val">' + fmtPct01(c.accuracy) + '</span>' +
        '</div>' +
        '<div class="conf-track" role="img" aria-label="' + escapeHtml(label) + '" title="' + escapeHtml(label) + '">' +
          '<span class="conf-fill" style="width:' + acc.toFixed(1) + '%"></span>' +
        '</div>' +
        '<span class="conf-sub">' + fmtInt(c.correct) + '/' + fmtInt(c.matches) + ' aciertos</span>' +
      '</div>';
    }).join('');
  }

  function renderMaeChart() {
    var rounds = data.rounds;
    mountChart('mae-chart', {
      type: 'bar',
      data: {
        labels: rounds.map(function (r) { return r.short; }),
        datasets: [
          {
            label: 'MAE Equipo A',
            data: rounds.map(function (r) { return Number(r.summary.mae.home) || 0; }),
            backgroundColor: 'rgba(34, 197, 94, 0.8)',
            hoverBackgroundColor: '#4ade80',
            borderRadius: 5,
            maxBarThickness: 26
          },
          {
            label: 'MAE Equipo B',
            data: rounds.map(function (r) { return Number(r.summary.mae.away) || 0; }),
            backgroundColor: 'rgba(96, 165, 250, 0.8)',
            hoverBackgroundColor: '#93c5fd',
            borderRadius: 5,
            maxBarThickness: 26
          },
          {
            label: 'MAE total',
            data: rounds.map(function (r) { return Number(r.summary.mae.total) || 0; }),
            backgroundColor: 'rgba(245, 196, 81, 0.82)',
            hoverBackgroundColor: '#fcd34d',
            borderRadius: 5,
            maxBarThickness: 26
          }
        ]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        interaction: { mode: 'index', intersect: false },
        plugins: {
          legend: { display: false },
          tooltip: {
            callbacks: {
              label: function (ctx) {
                return ctx.dataset.label + ': ' + fmtNum(ctx.raw, 2) + ' goles';
              },
              footer: function (items) {
                if (!items || !items.length) return '';
                var r = rounds[items[0].dataIndex];
                return r ? r.name : '';
              }
            }
          }
        },
        scales: {
          x: {
            grid: { display: false },
            border: { display: false },
            ticks: { color: COLORS.tick, font: { size: 12, weight: '600' } }
          },
          y: {
            beginAtZero: true,
            grid: { color: COLORS.grid },
            border: { display: false },
            title: { display: true, text: 'MAE (goles por partido)', color: COLORS.tick, font: { size: 11, weight: '600' } },
            ticks: {
              color: COLORS.tick,
              callback: function (value) { return fmtNum(value, 1); }
            }
          }
        }
      }
    });
  }

  /* ---------- 04 · Partidos ---------- */

  function setupMatchControls() {
    var host = byId('match-filters');
    if (host) {
      var items = [{ value: 'all', label: 'Todos' }].concat(data.rounds.map(function (r) {
        return { value: r.id, label: r.short };
      }));
      host.innerHTML = buildPillsHtml('data-filter-round', items, state.matchRound);
      host.addEventListener('click', function (e) {
        var btn = e.target && e.target.closest ? e.target.closest('button[data-filter-round]') : null;
        if (!btn) return;
        var value = btn.getAttribute('data-filter-round') || 'all';
        if (value === state.matchRound) return;
        state.matchRound = value;
        syncPressed(host, 'data-filter-round', value);
        renderMatches();
      });
    }

    var search = byId('team-search');
    if (search) {
      search.addEventListener('input', function () {
        state.query = search.value || '';
        renderMatches();
      });
    }

    var body = byId('matches-body');
    if (body) {
      body.addEventListener('click', function (e) {
        var row = e.target && e.target.closest ? e.target.closest('tr[data-match-id]') : null;
        if (!row) return;
        var id = row.getAttribute('data-match-id');
        var opener = row.querySelector('.match-open') || row;
        openModal(id, opener);
      });
    }
  }

  function filteredMatches() {
    var query = normText(state.query).trim();
    return data.matches.filter(function (m) {
      if (state.matchRound !== 'all' && m.round !== state.matchRound) return false;
      if (query) {
        var home = normText(m.home_team);
        var away = normText(m.away_team);
        if (home.indexOf(query) === -1 && away.indexOf(query) === -1) return false;
      }
      return true;
    });
  }

  function renderProbBar(probs) {
    var p = probs || {};
    var home = clampPct(p.home);
    var draw = clampPct(p.draw);
    var away = clampPct(p.away);
    var text = 'Equipo A ' + fmtPct(home, 1) + ', empate ' + fmtPct(draw, 1) + ', Equipo B ' + fmtPct(away, 1);
    return '<div class="prob-bar" role="img" aria-label="' + escapeHtml(text) + '" title="' + escapeHtml(text) + '">' +
      '<span class="prob-seg seg-1" style="width:' + home.toFixed(2) + '%"></span>' +
      '<span class="prob-seg seg-X" style="width:' + draw.toFixed(2) + '%"></span>' +
      '<span class="prob-seg seg-2" style="width:' + away.toFixed(2) + '%"></span>' +
    '</div>';
  }

  function renderOutcomeTag(code) {
    var key = OUTCOME_NAMES[String(code)] ? String(code) : 'X';
    return '<span class="tag tag-' + key + '">' + key + ' · ' + OUTCOME_NAMES[key] + '</span>';
  }

  function renderVerdict(correct) {
    return correct
      ? '<span class="verdict verdict-ok"><span aria-hidden="true">✓</span> Acierto</span>'
      : '<span class="verdict verdict-bad"><span aria-hidden="true">✗</span> Fallo</span>';
  }

  function renderMatchRow(m) {
    var id = escapeHtml(m.id);
    var home = escapeHtml(m.home_team);
    var away = escapeHtml(m.away_team);
    var dateShort = escapeHtml(fmtDateShort(m.date));
    var roundShort = escapeHtml(roundShortById[m.round] || m.round_name || m.round || '');
    return '<tr class="match-row" data-match-id="' + id + '">' +
      '<td class="col-date" data-label="Fecha">' + dateShort + '</td>' +
      '<td class="col-round" data-label="Ronda"><span class="tag tag-round">' + roundShort + '</span></td>' +
      '<td class="col-match" data-label="Partido"><button type="button" class="match-open" aria-label="Ver detalle de ' + home + ' vs. ' + away + ', ' + dateShort + '">' + home + ' <span class="vs">vs.</span> ' + away + '</button></td>' +
      '<td class="col-real" data-label="Marcador real"><span class="score-real">' + fmtInt(m.home_goals) + '–' + fmtInt(m.away_goals) + '</span></td>' +
      '<td class="col-exp" data-label="Esperado"><span class="lambda">λ ' + fmtNum(m.exp_home, 2) + ' – ' + fmtNum(m.exp_away, 2) + '</span></td>' +
      '<td class="col-probs" data-label="Prob. 1/X/2">' + renderProbBar(m.probs) + '</td>' +
      '<td class="col-pred" data-label="Predicho">' + renderOutcomeTag(m.predicted) + '</td>' +
      '<td class="col-ok" data-label="Acierto">' + renderVerdict(m.correct) + '</td>' +
    '</tr>';
  }

  function renderMatches() {
    var body = byId('matches-body');
    if (!body) return;
    var list = filteredMatches();
    var total = data.matches.length;
    setText('matches-count', 'Mostrando ' + fmtInt(list.length) + ' de ' + fmtInt(total) + ' partidos');
    if (!list.length) {
      body.innerHTML = '<tr class="empty-row"><td colspan="8">No hay partidos que coincidan con los filtros.</td></tr>';
      return;
    }
    body.innerHTML = list.map(renderMatchRow).join('');
  }

  /* ---------- Modal de detalle ---------- */

  function renderModalContent(m) {
    var home = escapeHtml(m.home_team);
    var away = escapeHtml(m.away_team);
    var predKey = OUTCOME_NAMES[String(m.predicted)] ? String(m.predicted) : 'X';
    var actualKey = OUTCOME_NAMES[String(m.actual)] ? String(m.actual) : 'X';
    var probs = m.probs || {};
    var expHome = Number(m.exp_home) || 0;
    var expAway = Number(m.exp_away) || 0;

    var probDefs = [
      { code: '1', label: home, key: 'home', cls: 'p1' },
      { code: 'X', label: 'Empate', key: 'draw', cls: 'pX' },
      { code: '2', label: away, key: 'away', cls: 'p2' }
    ];

    var probRows = probDefs.map(function (row) {
      var pct = clampPct(probs[row.key]);
      var isPick = row.code === predKey;
      return '<div class="modal-prob-row' + (isPick ? ' is-pick' : '') + '">' +
        '<span class="modal-prob-label">' + row.code + ' · ' + row.label + (isPick ? ' <span class="pick-badge">Elegido</span>' : '') + '</span>' +
        '<span class="modal-prob-track" aria-hidden="true"><span class="modal-prob-fill ' + row.cls + '" style="width:' + pct.toFixed(2) + '%"></span></span>' +
        '<span class="modal-prob-val">' + fmtPct(pct, 1) + '</span>' +
      '</div>';
    }).join('');

    return '<p class="modal-kicker"><span class="tag tag-round">' + escapeHtml(m.round_name || '') + '</span><span>' + escapeHtml(fmtDateLong(m.date)) + '</span></p>' +
      '<h2 class="modal-title" id="modal-title">' + home + ' <span class="vs">vs.</span> ' + away + '</h2>' +
      '<div class="modal-verdict ' + (m.correct ? 'ok' : 'bad') + '">' +
        (m.correct ? '<span aria-hidden="true">✓</span> Acierto del pronóstico 1X2' : '<span aria-hidden="true">✗</span> Fallo del pronóstico 1X2') +
      '</div>' +
      '<div class="modal-scores">' +
        '<div class="modal-score modal-score-real">' +
          '<span class="modal-score-label">Marcador real</span>' +
          '<span class="modal-score-main">' + fmtInt(m.home_goals) + ' – ' + fmtInt(m.away_goals) + '</span>' +
          '<span class="modal-score-sub">Resultado ' + actualKey + ' · ' + outcomeName(actualKey) + '</span>' +
        '</div>' +
        '<div class="modal-score">' +
          '<span class="modal-score-label">Resultado predicho</span>' +
          '<span class="modal-score-main pred-' + predKey + '">' + predKey + ' · ' + outcomeName(predKey) + '</span>' +
          '<span class="modal-score-sub">Elegido por el modelo</span>' +
        '</div>' +
      '</div>' +
      '<div class="modal-stats">' +
        '<div class="modal-stat"><span class="modal-stat-label">λ Equipo A</span><span class="modal-stat-value">' + fmtNum(expHome, 2) + '</span></div>' +
        '<div class="modal-stat"><span class="modal-stat-label">λ Equipo B</span><span class="modal-stat-value">' + fmtNum(expAway, 2) + '</span></div>' +
        '<div class="modal-stat"><span class="modal-stat-label">Prob. del pick</span><span class="modal-stat-value">' + fmtPct(clampPct(m.pred_prob), 1) + '</span></div>' +
      '</div>' +
      '<h3 class="modal-section-title">Probabilidades del modelo</h3>' +
      '<div class="modal-probs">' + probRows + '</div>';
  }

  function openModal(matchId, opener) {
    var modal = byId('match-modal');
    var content = byId('modal-content');
    var dialog = byId('modal-dialog');
    var m = matchById[matchId];
    if (!modal || !content || !m) return;

    lastFocused = opener || document.activeElement;
    content.innerHTML = renderModalContent(m);
    modal.hidden = false;
    document.body.classList.add('modal-open');
    if (dialog) dialog.scrollTop = 0;
    var closeBtn = byId('modal-close');
    if (closeBtn) closeBtn.focus();
  }

  function closeModal() {
    var modal = byId('match-modal');
    if (!modal || modal.hidden) return;
    modal.hidden = true;
    document.body.classList.remove('modal-open');
    var target = lastFocused;
    lastFocused = null;
    if (target && typeof target.focus === 'function' && document.contains(target)) {
      target.focus();
    }
  }

  function trapModalFocus(e) {
    var dialog = byId('modal-dialog');
    if (!dialog) return;
    var focusables = dialog.querySelectorAll('button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])');
    if (!focusables.length) {
      e.preventDefault();
      dialog.focus();
      return;
    }
    var first = focusables[0];
    var last = focusables[focusables.length - 1];
    var active = document.activeElement;
    if (e.shiftKey) {
      if (active === first || !dialog.contains(active)) {
        e.preventDefault();
        last.focus();
      }
    } else if (active === last || !dialog.contains(active)) {
      e.preventDefault();
      first.focus();
    }
  }

  function initModal() {
    var modal = byId('match-modal');
    var closeBtn = byId('modal-close');
    if (!modal) return;
    if (closeBtn) {
      closeBtn.addEventListener('click', closeModal);
    }
    modal.addEventListener('click', function (e) {
      var target = e.target;
      if (target === modal || (target && target.classList && target.classList.contains('modal-backdrop'))) {
        closeModal();
      }
    });
    document.addEventListener('keydown', function (e) {
      if (modal.hidden) return;
      if (e.key === 'Escape' || e.key === 'Esc') {
        e.preventDefault();
        closeModal();
        return;
      }
      if (e.key === 'Tab') {
        trapModalFocus(e);
      }
    });
  }

  /* ---------- Animaciones de entrada ---------- */

  function initReveals() {
    var reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reduce || !('IntersectionObserver' in window)) return;
    var els = document.querySelectorAll('.reveal');
    if (!els.length) return;

    var cleanedUp = false;
    var fallbackTimer = 0;

    function allRevealed() {
      for (var i = 0; i < els.length; i++) {
        if (!els[i].classList.contains('is-visible')) return false;
      }
      return true;
    }

    function cleanup() {
      if (cleanedUp) return;
      cleanedUp = true;
      observer.disconnect();
      if (fallbackTimer) {
        clearTimeout(fallbackTimer);
        fallbackTimer = 0;
      }
      window.removeEventListener('scroll', scheduleCheck);
      window.removeEventListener('resize', scheduleCheck);
      window.removeEventListener('orientationchange', scheduleCheck);
      window.removeEventListener('load', scheduleCheck);
    }

    function reveal(el) {
      if (el.classList.contains('is-visible')) return;
      el.classList.add('is-visible');
      observer.unobserve(el);
      if (allRevealed()) cleanup();
    }

    // threshold 0: los elementos más altos que el viewport nunca alcanzan
    // una proporción de intersección mayor que 0,05.
    var observer = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (entry.isIntersecting) reveal(entry.target);
      });
    }, { threshold: 0, rootMargin: '0px 0px -30px 0px' });

    function isInViewport(el) {
      var rect = el.getBoundingClientRect();
      var vh = window.innerHeight || document.documentElement.clientHeight || 0;
      return rect.top < vh - 30 && rect.bottom > 0;
    }

    function revealVisibleNow() {
      Array.prototype.forEach.call(els, function (el) {
        if (!el.classList.contains('is-visible') && isInViewport(el)) reveal(el);
      });
    }

    var checkScheduled = false;
    function scheduleCheck() {
      if (checkScheduled) return;
      checkScheduled = true;
      var run = function () {
        checkScheduled = false;
        revealVisibleNow();
      };
      if (window.requestAnimationFrame) {
        window.requestAnimationFrame(run);
      } else {
        setTimeout(run, 16);
      }
    }

    Array.prototype.forEach.call(els, function (el) {
      el.classList.add('js-reveal');
      observer.observe(el);
    });

    // Respaldo defensivo: si el observer no dispara o el layout cambia, revelar
    // únicamente lo que ya está en el viewport. Lo que está fuera sigue oculto
    // hasta scrollear (la animación se mantiene).
    scheduleCheck();
    fallbackTimer = setTimeout(revealVisibleNow, 200);
    window.addEventListener('scroll', scheduleCheck, { passive: true });
    window.addEventListener('resize', scheduleCheck);
    window.addEventListener('orientationchange', scheduleCheck);
    window.addEventListener('load', scheduleCheck);
  }

  /* ---------- Carga e inicialización ---------- */

  function showLoadError() {
    var el = byId('load-error');
    if (el) {
      el.innerHTML = LOAD_ERROR_HTML;
      el.hidden = false;
    }
    ['kpi-matches-sub', 'kpi-accuracy-sub', 'kpi-mae-sub', 'kpi-confidence-sub'].forEach(function (id) {
      setText(id, 'Sin datos disponibles');
    });
  }

  function showProcessError() {
    var el = byId('load-error');
    if (el) {
      el.textContent = 'Ocurrió un error al procesar los datos.';
      el.hidden = false;
    }
    ['kpi-matches-sub', 'kpi-accuracy-sub', 'kpi-mae-sub', 'kpi-confidence-sub'].forEach(function (id) {
      setText(id, 'Error al procesar los datos');
    });
  }

  function validateData(json) {
    if (!json || typeof json !== 'object' || !json.summary || !Array.isArray(json.rounds) || !Array.isArray(json.matches)) {
      throw new Error('Estructura de data.json inválida');
    }
  }

  function indexData() {
    roundById = {};
    roundShortById = {};
    matchById = {};
    data.rounds.forEach(function (r) {
      roundById[r.id] = r;
      roundShortById[r.id] = r.short;
    });
    data.matches.forEach(function (m) {
      matchById[m.id] = m;
    });
  }

  function initControls() {
    setupDistControls();
    setupAnalysisControls();
    setupMatchControls();
  }

  function renderAll() {
    renderHero();
    renderRoundCards();
    renderAccuracyChart();
    renderDistribution();
    renderAnalysis();
    renderMaeChart();
    renderMatches();
  }

  function init() {
    configureChartDefaults();
    initModal();
    initReveals();

    fetch('data.json', { cache: 'no-store' })
      .then(function (response) {
        if (!response.ok) throw new Error('HTTP ' + response.status);
        return response.json();
      })
      .then(function (json) {
        validateData(json);
        return json;
      })
      .catch(function (err) {
        if (window.console && console.error) console.error('No se pudo cargar data.json:', err);
        showLoadError();
        return null;
      })
      .then(function (json) {
        if (!json) return;
        try {
          data = json;
          indexData();
          initControls();
          renderAll();
        } catch (err) {
          if (window.console && console.error) console.error('Error al procesar los datos:', err);
          showProcessError();
        }
      });
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
