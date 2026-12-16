(() => {
  'use strict';

  const DATA = window.OIL_ANALYSIS_DATA;
  const SVG_NS = 'http://www.w3.org/2000/svg';
  const ITEMS = DATA.items;
  const ITEM_BY_ID = Object.fromEntries(ITEMS.map(item => [item.id, item]));
  const YEARS = [...DATA.meta.years].sort((a, b) => a - b);
  const STANDARD_ITEMS = ITEMS.filter(item => item.standardKey);

  const state = {
    unitId: DATA.units[0]?.id || '',
    selectedItem: 'all'
  };

  const el = {
    unitSearch: document.getElementById('unitSearch'),
    unitSelect: document.getElementById('unitSelect'),
    unitPrevBtn: document.getElementById('unitPrevBtn'),
    unitNextBtn: document.getElementById('unitNextBtn'),
    unitMeta: document.getElementById('unitMeta'),
    previewBanner: document.getElementById('previewBanner'),
    previewText: document.getElementById('previewText'),
    summaryGrid: document.getElementById('summaryGrid'),
    chartSubtitle: document.getElementById('chartSubtitle'),
    chartWrap: document.getElementById('chartWrap'),
    chart: document.getElementById('chart'),
    chartTooltip: document.getElementById('chartTooltip'),
    chartNote: document.getElementById('chartNote'),
    itemSelect: document.getElementById('itemSelect'),
    itemChips: document.getElementById('itemChips'),
    showAllBtn: document.getElementById('showAllBtn'),
    oilTableHead: document.getElementById('oilTableHead'),
    oilTableBody: document.getElementById('oilTableBody'),
    standardList: document.getElementById('standardList')
  };

  function escapeHtml(value) {
    return String(value)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function getUnit() {
    return DATA.units.find(unit => unit.id === state.unitId) || DATA.units[0];
  }

  function getSample(unit, year) {
    return [...(unit.samples || [])]
      .filter(sample => Number(sample.year) === Number(year))
      .sort((a, b) => getSampleDate(b).localeCompare(getSampleDate(a)))[0] || null;
  }

  function getSamples(unit) {
    return [...(unit.samples || [])].sort((a, b) =>
      getSampleDate(a).localeCompare(getSampleDate(b)));
  }

  function getSampleDate(sample) {
    return sample?.samplingDate || sample?.receivedDate || sample?.reportDate || '';
  }

  function getSampleMonth(sample) {
    const match = String(getSampleDate(sample)).match(/^\d{4}-(\d{1,2})/);
    const month = match ? Number(match[1]) : NaN;
    if (month >= 1 && month <= 12) return month;
    return 6.5;
  }

  function getSampleValue(sample, itemId) {
    if (!sample) return null;
    const values = sample.values || {};
    if (itemId === 'totalHydrocarbons' && (values.totalHydrocarbons === null || values.totalHydrocarbons === undefined)) {
      const parts = ['methane', 'ethylene', 'ethane', 'acetylene']
        .map(key => Number(values[key]))
        .filter(Number.isFinite);
      return parts.length ? parts.reduce((sum, value) => sum + value, 0) : null;
    }
    const rawValue = values[itemId];
    if (rawValue === null || rawValue === undefined || rawValue === '') return null;
    const value = Number(rawValue);
    return Number.isFinite(value) ? value : null;
  }

  function getValue(unit, itemId, year) {
    return getSampleValue(getSample(unit, year), itemId);
  }

  function formatNumber(value, decimals = 1) {
    if (!Number.isFinite(Number(value))) return '—';
    return Number(value).toFixed(decimals).replace(/(\.\d*?[1-9])0+$|\.0+$/, '$1');
  }

  function formatAxisNumber(value, range) {
    const decimals = range > 200 ? 0 : range > 20 ? 1 : 2;
    return Number(value).toFixed(decimals).replace(/\.?0+$/, '');
  }

  function getStandard(item) {
    if (!item || !item.standardKey) return { minimum: null, maximum: null, source: '' };
    const standard = DATA.standards[item.standardKey] || {};
    const minimum = Number.isFinite(Number(standard.minimum)) && standard.minimum !== null ? Number(standard.minimum) : null;
    const maximum = Number.isFinite(Number(standard.maximum)) && standard.maximum !== null ? Number(standard.maximum) : null;
    return { minimum, maximum, source: standard.source || '' };
  }

  function standardText(item) {
    const standard = getStandard(item);
    if (!item.standardKey) return '未设置';
    if (standard.minimum !== null && standard.maximum !== null) {
      return `${formatNumber(standard.minimum, item.decimals)}–${formatNumber(standard.maximum, item.decimals)} ${item.unit}`;
    }
    if (standard.minimum !== null) return `≥ ${formatNumber(standard.minimum, item.decimals)} ${item.unit}`;
    if (standard.maximum !== null) return `≤ ${formatNumber(standard.maximum, item.decimals)} ${item.unit}`;
    return '待录入';
  }

  function evaluateValue(item, value) {
    if (!Number.isFinite(Number(value))) return { key: 'pending', label: '无数据', detail: '该年度没有检测数据' };
    if (!item.standardKey) return { key: 'pending', label: '仅趋势', detail: '该项目暂未设置参考指标' };
    const standard = getStandard(item);
    if (standard.minimum === null && standard.maximum === null) {
      return { key: 'pending', label: '待指标', detail: '参考指标尚未录入，录入后自动判断' };
    }
    if (standard.minimum !== null && Number(value) < standard.minimum) {
      return {
        key: 'low',
        label: '低于下限',
        detail: `低于参考下限（${standardText(item)}）`
      };
    }
    if (standard.maximum !== null && Number(value) > standard.maximum) {
      return {
        key: 'high',
        label: '高于上限',
        detail: `高于参考上限（${standardText(item)}）`
      };
    }
    return { key: 'ok', label: '符合指标', detail: `符合参考指标（${standardText(item)}）` };
  }

  function getLatestSample(unit) {
    return [...(unit.samples || [])].sort((a, b) => {
      const byYear = Number(b.year) - Number(a.year);
      return byYear || getSampleDate(b).localeCompare(getSampleDate(a));
    })[0] || null;
  }

  function getGlobalLatestYear() {
    const years = DATA.units.flatMap(unit => (unit.samples || []).map(sample => Number(sample.year)));
    return years.length ? Math.max(...years) : null;
  }

  function configuredStandardCount() {
    return STANDARD_ITEMS.filter(item => {
      const standard = getStandard(item);
      return standard.minimum !== null || standard.maximum !== null;
    }).length;
  }

  function initUnitSelect() {
    const requested = new URLSearchParams(window.location.search).get('unit');
    if (requested && DATA.units.some(unit => unit.id === requested)) state.unitId = requested;
    if (!requested) {
      const latestYear = getGlobalLatestYear();
      const preferred = DATA.units.find(unit => {
        const years = new Set((unit.samples || []).map(sample => Number(sample.year)));
        return years.size >= 3 && years.has(latestYear);
      }) || DATA.units.find(unit =>
        (unit.samples || []).some(sample => Number(sample.year) === latestYear)
      );
      if (preferred) state.unitId = preferred.id;
    }
    populateUnitSelect('');
    el.unitSelect.value = state.unitId;
  }

  function matchingUnits(query) {
    const raw = String(query || '').trim();
    if (!raw) return DATA.units;
    let matches = DATA.units;
    const lower = raw.replace(/\s+/g, '').toLowerCase();
    if (/[^\d#]/.test(lower)) {
      matches = matches.filter(unit =>
        `${unit.name} ${unit.brand || ''} ${unit.model || ''}`
          .replace(/\s+/g, '').toLowerCase().includes(lower));
    }
    const digits = raw.replace(/\D/g, '');
    if (digits) {
      return matches.filter(unit => String(unit.number ?? unit.name).includes(digits));
    }
    return matches;
  }

  function populateUnitSelect(query, autoSelect = false) {
    const matches = matchingUnits(query);
    if (!matches.length) {
      el.unitSelect.innerHTML = '<option value="">未找到匹配箱变</option>';
      updateUnitNavButtons();
      return matches;
    }
    const groupDefs = [
      { kind: 'wind', label: '风机箱变' },
      { kind: 'pv', label: '光伏箱变' },
      { kind: 'main', label: '主变压器' }
    ];
    el.unitSelect.innerHTML = groupDefs.map(group => {
      const items = matches.filter(unit => (unit.assetKind || 'wind') === group.kind);
      if (!items.length) return '';
      return `<optgroup label="${group.label}">` + items.map(unit =>
        `<option value="${escapeHtml(unit.id)}">${escapeHtml(unit.name)}</option>`
      ).join('') + '</optgroup>';
    }).join('');
    if (autoSelect || !matches.some(unit => unit.id === state.unitId)) {
      state.unitId = matches[0].id;
    }
    el.unitSelect.value = state.unitId;
    updateUnitNavButtons();
    return matches;
  }

  function updateUnitNavButtons() {
    const options = [...el.unitSelect.options].filter(option => option.value);
    const index = options.findIndex(option => option.value === state.unitId);
    el.unitPrevBtn.disabled = index <= 0;
    el.unitNextBtn.disabled = index < 0 || index >= options.length - 1;
  }

  function moveUnit(direction) {
    const options = [...el.unitSelect.options].filter(option => option.value);
    const currentIndex = options.findIndex(option => option.value === state.unitId);
    const nextIndex = currentIndex + direction;
    if (nextIndex < 0 || nextIndex >= options.length) return;
    state.unitId = options[nextIndex].value;
    el.unitSelect.value = state.unitId;
    updateUnitNavButtons();
    renderUnitViews();
  }

  function renderUnitViews() {
    renderUnitMeta();
    renderSummary();
    renderChart();
    renderTable();
  }

  function initItemSelect() {
    el.itemSelect.innerHTML = '<option value="all">全部检测项目</option>' +
      ITEMS.map(item => `<option value="${escapeHtml(item.id)}">${escapeHtml(item.name)}</option>`).join('');
  }

  function renderPreviewBanner() {
    el.previewBanner.classList.toggle('hidden', !DATA.meta.preview);
    el.previewText.textContent = DATA.meta.previewLabel || '当前为预览数据';
  }

  function renderUnitMeta() {
    const unit = getUnit();
    const sortedSamples = [...(unit.samples || [])].sort((a, b) => Number(a.year) - Number(b.year));
    const sampleYears = sortedSamples.map(sample => Number(sample.year));
    const span = sampleYears.length ? `${sampleYears[0]}—${sampleYears[sampleYears.length - 1]}` : '无数据';
    const latest = sortedSamples[sortedSamples.length - 1];
    const sampleText = latest?.samplingDate
      ? ` · ${latest.samplingDate} 取样${latest.analysisResult ? ` · ${latest.analysisResult}` : ''}`
      : latest?.receivedDate
        ? ` · ${latest.receivedDate} 到样（取样日期未载明）${latest.analysisResult ? ` · ${latest.analysisResult}` : ''}`
        : '';
    const latestReportYear = getGlobalLatestYear();
    const excludedText = latestReportYear && !sampleYears.includes(latestReportYear)
      ? ` · 未纳入 ${latestReportYear} 年报告`
      : '';
    el.unitMeta.textContent = `${unit.brand} · ${unit.model || '型号未填'} · 已有 ${sampleYears.length} 年数据（${span}）${sampleText}${excludedText}`;
  }

  function renderSummary() {
    const unit = getUnit();
    const latest = getLatestSample(unit);
    const samples = unit.samples || [];
    const yearSet = new Set(samples.map(sample => Number(sample.year)));
    const latestEvaluation = latest
      ? ITEMS.filter(item => item.standardKey).map(item => evaluateValue(item, getValue(unit, item.id, latest.year)))
          .filter(result => result.key === 'high' || result.key === 'low').length
      : 0;
    const items = [
      {
        label: '数据年份',
        value: yearSet.size ? `${Math.min(...yearSet)}—${Math.max(...yearSet)}` : '—',
        hint: `${yearSet.size} 个年度`
      },
      {
        label: '检测项目',
        value: `${ITEMS.length} 项`,
        hint: '理化指标 + 溶解气体'
      },
      {
        label: '参考指标',
        value: `${configuredStandardCount()} / ${STANDARD_ITEMS.length}`,
        hint: configuredStandardCount() ? '已配置项目将在曲线中标线' : '等待录入参考指标'
      },
      {
        label: '最新检测',
        value: latest ? `${latest.year} 年` : '—',
        hint: latest ? (configuredStandardCount()
          ? (latestEvaluation ? `${latestEvaluation} 项触发参考指标` : '配置指标均未越限')
          : '参考指标尚未配置') : '暂无检测数据'
      }
    ];
    el.summaryGrid.innerHTML = items.map(item => `
      <div class="summary-item">
        <div class="summary-label">${escapeHtml(item.label)}</div>
        <div class="summary-value">${escapeHtml(item.value)}</div>
        <div class="summary-hint">${escapeHtml(item.hint)}</div>
      </div>
    `).join('');
  }

  function setSelectedItem(itemId) {
    state.selectedItem = itemId === 'all' || ITEM_BY_ID[itemId] ? itemId : 'all';
    el.itemSelect.value = state.selectedItem;
    el.showAllBtn.classList.toggle('active', state.selectedItem === 'all');
    renderChips();
    renderChart();
    renderTable();
  }

  function renderChips() {
    const allChip = `<button type="button" class="item-chip ${state.selectedItem === 'all' ? 'active' : ''}" data-item="all">
      <span class="chip-dot" style="background:#64748b"></span>全部项目
    </button>`;
    const chips = ITEMS.map(item => `
      <button type="button" class="item-chip ${state.selectedItem === item.id ? 'active' : ''}" data-item="${escapeHtml(item.id)}">
        <span class="chip-dot" style="background:${item.color}"></span>${escapeHtml(item.name)}
      </button>
    `).join('');
    el.itemChips.innerHTML = allChip + chips;
  }

  function smoothPath(points) {
    if (!points.length) return '';
    if (points.length === 1) return `M ${points[0].x.toFixed(2)} ${points[0].y.toFixed(2)}`;
    let d = `M ${points[0].x.toFixed(2)} ${points[0].y.toFixed(2)}`;
    for (let i = 0; i < points.length - 1; i++) {
      const p0 = points[i - 1] || points[i];
      const p1 = points[i];
      const p2 = points[i + 1];
      const p3 = points[i + 2] || p2;
      const cp1x = p1.x + (p2.x - p0.x) / 6;
      const cp1y = p1.y + (p2.y - p0.y) / 6;
      const cp2x = p2.x - (p3.x - p1.x) / 6;
      const cp2y = p2.y - (p3.y - p1.y) / 6;
      d += ` C ${cp1x.toFixed(2)} ${cp1y.toFixed(2)}, ${cp2x.toFixed(2)} ${cp2y.toFixed(2)}, ${p2.x.toFixed(2)} ${p2.y.toFixed(2)}`;
    }
    return d;
  }

  function chartDimensions() {
    const width = Math.max(1180, Math.floor(el.chartWrap.clientWidth || 1180));
    const height = 540;
    return {
      width,
      height,
      left: 78,
      right: 28,
      top: 28,
      bottom: 78
    };
  }

  function formatLogTick(value) {
    if (value >= 1000) return String(Math.round(value));
    if (value >= 10) return String(Math.round(value));
    if (value >= 1) return String(Number(value.toFixed(1)));
    if (value >= 0.1) return String(Number(value.toFixed(2)));
    return String(Number(value.toFixed(3)));
  }

  function renderChart() {
    const unit = getUnit();
    const selected = state.selectedItem === 'all' ? null : ITEM_BY_ID[state.selectedItem];
    const dims = chartDimensions();
    const plotWidth = dims.width - dims.left - dims.right;
    const plotHeight = dims.height - dims.top - dims.bottom;
    const firstYear = Math.min(...YEARS);
    const lastYear = Math.max(...YEARS);
    const totalMonths = (lastYear - firstYear + 1) * 12;
    const xForMonthIndex = index =>
      dims.left + (totalMonths === 1 ? plotWidth / 2 : index * plotWidth / (totalMonths - 1));
    const xForSample = (year, sample) => {
      const month = getSampleMonth(sample);
      const monthIndex = (Number(year) - firstYear) * 12 + (month - 1);
      return xForMonthIndex(monthIndex);
    };

    let domainMin = 0;
    let domainMax = 100;
    let tickMarks = [];
    let axisTitle = '各项目独立缩放（相对趋势）';
    let overviewMode = 'normalized';
    let limitLines = [];

    const series = [];
    const unitSamples = getSamples(unit);
    if (selected) {
      const sampleValues = unitSamples.map(sample => ({
        sample,
        value: getSampleValue(sample, selected.id)
      }));
      const valid = sampleValues.map(entry => entry.value).filter(Number.isFinite);
      const standard = getStandard(selected);
      const domainValues = [...valid];
      if (standard.minimum !== null) domainValues.push(standard.minimum);
      if (standard.maximum !== null) domainValues.push(standard.maximum);
      if (!domainValues.length) domainValues.push(0, 1);
      let min = Math.min(...domainValues);
      let max = Math.max(...domainValues);
      if (min === max) {
        const offset = Math.abs(min) * 0.2 || 1;
        min -= offset;
        max += offset;
      }
      const pad = (max - min) * 0.13;
      domainMin = min - pad;
      domainMax = max + pad;
      if (domainMin > 0 && domainMin < (max - min) * 0.15) domainMin = 0;
      const yForValue = value => dims.top + (domainMax - value) / (domainMax - domainMin) * plotHeight;
      tickMarks = Array.from({ length: 5 }, (_, index) => {
        const value = domainMin + (domainMax - domainMin) * index / 4;
        return {
          value,
          y: yForValue(value),
          label: formatAxisNumber(value, domainMax - domainMin)
        };
      });
      axisTitle = `检测值（${selected.unit}）`;
      if (standard.maximum !== null) {
        limitLines.push({
          value: standard.maximum,
          kind: 'max',
          label: `上限 ≤ ${formatNumber(standard.maximum, selected.decimals)}`,
          y: yForValue(standard.maximum)
        });
      }
      if (standard.minimum !== null) {
        limitLines.push({
          value: standard.minimum,
          kind: 'min',
          label: `下限 ≥ ${formatNumber(standard.minimum, selected.decimals)}`,
          y: yForValue(standard.minimum)
        });
      }
      series.push({
        item: selected,
        points: sampleValues.map(({ sample, value }) => {
          if (!Number.isFinite(value)) return null;
          return {
            x: xForSample(sample.year, sample),
            y: yForValue(value),
            value,
            year: Number(sample.year),
            month: getSampleMonth(sample),
            samplingDate: sample.samplingDate || '',
            receivedDate: sample.receivedDate || '',
            note: sample.raw?.note || ''
          };
        }).filter(Boolean)
      });
    } else {
      const dataYears = [...new Set(unitSamples
        .filter(sample => ITEMS.some(item => Number.isFinite(getSampleValue(sample, item.id))))
        .map(sample => Number(sample.year)))];
      if (dataYears.length >= 1) {
        overviewMode = 'log';
        const floor = 0.01;
        const rawValues = ITEMS.flatMap(item =>
          YEARS.map(year => getValue(unit, item.id, year))).filter(Number.isFinite);
        const positives = rawValues.filter(value => value > 0);
        const minPositive = positives.length ? Math.min(...positives) : floor;
        const maxPositive = rawValues.length ? Math.max(...rawValues) : 1;
        const logMin = Math.min(-2, Math.floor(Math.log10(Math.max(minPositive, floor))) - 0.2);
        const logMax = Math.max(1, Math.ceil(Math.log10(Math.max(maxPositive, 1))) + 0.2);
        const yForLog = value => dims.top + (logMax - Math.log10(Math.max(value, floor))) / (logMax - logMin) * plotHeight;
        let exponents = [];
        for (let exp = Math.ceil(logMin); exp <= Math.floor(logMax); exp++) exponents.push(exp);
        if (exponents.length < 3) {
          exponents = Array.from({ length: 5 }, (_, index) =>
            logMin + (logMax - logMin) * index / 4);
          tickMarks = exponents.map(exp => {
            const value = Math.pow(10, exp);
            return { value, y: yForLog(value), label: formatLogTick(value) };
          });
        } else {
          tickMarks = exponents.map(exp => {
            const value = Math.pow(10, exp);
            return { value, y: yForLog(value), label: formatLogTick(value) };
          });
        }
        axisTitle = '对数刻度（各项目单位不同）';
        for (const item of ITEMS) {
          const points = unitSamples.map(sample => {
            const value = getSampleValue(sample, item.id);
            if (!Number.isFinite(value)) return null;
            return {
              x: xForSample(sample.year, sample),
              y: yForLog(value),
              value,
              year: Number(sample.year),
              month: getSampleMonth(sample),
              samplingDate: sample.samplingDate || '',
              receivedDate: sample.receivedDate || '',
              note: sample.raw?.note || ''
            };
          }).filter(Boolean);
          series.push({ item, points });
        }
      } else {
        tickMarks = [0, 25, 50, 75, 100].map(percent => ({
          value: percent,
          y: dims.top + (1 - percent / 100) * plotHeight,
          label: `${percent}%`
        }));
        for (const item of ITEMS) {
          const sampleValues = unitSamples.map(sample => getSampleValue(sample, item.id));
          const valid = sampleValues.filter(value => Number.isFinite(value));
          if (!valid.length) {
            series.push({ item, points: [] });
            continue;
          }
          const min = Math.min(...valid);
          const max = Math.max(...valid);
          const span = max - min;
          const points = sampleValues.map((value, index) => {
            if (!Number.isFinite(value)) return null;
            const sample = unitSamples[index];
            const normalized = span === 0 ? 0.5 : (value - min) / span;
            return {
              x: xForSample(sample.year, sample),
              y: dims.top + (1 - normalized) * plotHeight,
              value,
              year: Number(sample.year),
              month: getSampleMonth(sample),
              samplingDate: sample.samplingDate || '',
              receivedDate: sample.receivedDate || '',
              note: sample.raw?.note || ''
            };
          }).filter(Boolean);
          series.push({ item, points });
        }
      }
    }

    const gridLines = tickMarks.map((tick, index) => {
      const y = tick.y;
      return `
        <line x1="${dims.left}" y1="${y.toFixed(2)}" x2="${dims.width - dims.right}" y2="${y.toFixed(2)}"
          stroke="#dde6ed" stroke-width="1" ${index === 0 ? '' : 'stroke-dasharray="3 5"'} />
        <text x="${dims.left - 12}" y="${(y + 4).toFixed(2)}" text-anchor="end"
          fill="#6d8294" font-size="11.5">${escapeHtml(tick.label)}</text>
      `;
    }).join('');

    const referenceBands = limitLines.map(line => {
      const plotBottom = dims.top + plotHeight;
      if (line.kind === 'max') {
        return `
          <rect x="${dims.left}" y="${dims.top}" width="${plotWidth}"
            height="${Math.max(0, line.y - dims.top).toFixed(2)}" fill="#dc2626" fill-opacity="0.055" />
          <rect x="${dims.left}" y="${line.y.toFixed(2)}" width="${plotWidth}"
            height="${Math.max(0, plotBottom - line.y).toFixed(2)}" fill="#16a34a" fill-opacity="0.065" />
        `;
      }
      return `
        <rect x="${dims.left}" y="${dims.top}" width="${plotWidth}"
          height="${Math.max(0, line.y - dims.top).toFixed(2)}" fill="#16a34a" fill-opacity="0.065" />
        <rect x="${dims.left}" y="${line.y.toFixed(2)}" width="${plotWidth}"
          height="${Math.max(0, plotBottom - line.y).toFixed(2)}" fill="#dc2626" fill-opacity="0.055" />
      `;
    }).join('');

    const yearMarkup = [];
    const monthMarkup = [];
    for (let year = firstYear; year <= lastYear; year++) {
      const yearOffset = (year - firstYear) * 12;
      const firstMonthX = xForMonthIndex(yearOffset);
      const lastMonthX = xForMonthIndex(yearOffset + 11);
      if (year > firstYear) {
        const boundaryX = xForMonthIndex(yearOffset - 0.5);
        yearMarkup.push(`
          <line x1="${boundaryX.toFixed(2)}" y1="${dims.top}" x2="${boundaryX.toFixed(2)}" y2="${dims.top + plotHeight}"
            stroke="#d4e0e9" stroke-width="1.2" />
        `);
      }
      const centerX = (firstMonthX + lastMonthX) / 2;
      yearMarkup.push(`
        <text class="axis-year-label" x="${centerX.toFixed(2)}" y="${dims.height - 13}"
          text-anchor="middle" fill="#324c63" font-size="12.5" font-weight="800">${year}年</text>
      `);
      for (let month = 1; month <= 12; month++) {
        const monthX = xForMonthIndex(yearOffset + month - 1);
        const isQuarter = month === 1 || month === 4 || month === 7 || month === 10;
        monthMarkup.push(`
          <line x1="${monthX.toFixed(2)}" y1="${dims.top + plotHeight}" x2="${monthX.toFixed(2)}"
            y2="${dims.top + plotHeight + (isQuarter ? 8 : 5)}" stroke="#91a6b7" stroke-width="1" />
          <text class="axis-month-label" x="${monthX.toFixed(2)}" y="${dims.top + plotHeight + 23}"
            text-anchor="middle" fill="${month === 9 ? '#1769b5' : '#7b8f9f'}"
            font-size="${month === 9 ? 9.4 : 8.5}" font-weight="${month === 9 ? 800 : 500}">${month}月</text>
        `);
      }
    }
    const xLabels = yearMarkup.join('') + monthMarkup.join('');

    const limitMarkup = limitLines.map(line => {
      const color = line.kind === 'max' ? '#d83b3b' : '#16834b';
      const labelWidth = 94;
      return `
        <line x1="${dims.left}" y1="${line.y.toFixed(2)}" x2="${dims.width - dims.right}" y2="${line.y.toFixed(2)}"
          stroke="${color}" stroke-width="1.4" stroke-dasharray="7 5" />
        <g>
          <rect x="${dims.left - labelWidth - 3}" y="${(line.y - 11).toFixed(2)}" width="${labelWidth}" height="22"
            rx="5" fill="${color}" />
          <text x="${dims.left - 12}" y="${(line.y + 4).toFixed(2)}" text-anchor="end"
            fill="#ffffff" font-size="10.5" font-weight="700">${escapeHtml(line.label)}</text>
        </g>
      `;
    }).join('');

    const seriesMarkup = series.map(entry => {
      const { item, points } = entry;
      const path = smoothPath(points);
      const pointsMarkup = points.map(point => {
        const evaluation = evaluateValue(item, point.value);
        const violating = evaluation.key === 'high' || evaluation.key === 'low';
        return `
          <g class="point-group" data-item="${escapeHtml(item.id)}">
            <circle cx="${point.x.toFixed(2)}" cy="${point.y.toFixed(2)}" r="${violating ? 9 : 7}"
              fill="${violating ? '#dc2626' : item.color}" opacity="${violating ? 0.18 : 0.1}" />
            <circle class="data-point" cx="${point.x.toFixed(2)}" cy="${point.y.toFixed(2)}" r="4.3"
              fill="${violating ? '#fee2e2' : '#ffffff'}"
              stroke="${violating ? '#dc2626' : item.color}" stroke-width="${violating ? 3.2 : 2.6}" />
            <circle class="point-hit" cx="${point.x.toFixed(2)}" cy="${point.y.toFixed(2)}" r="14"
              fill="transparent" tabindex="0" role="button"
              data-item="${escapeHtml(item.id)}" data-year="${point.year}"
              data-month="${point.month}"
              data-sampling-date="${escapeHtml(point.samplingDate || '')}"
              data-received-date="${escapeHtml(point.receivedDate || '')}"
              data-note="${escapeHtml(point.note || '')}"
              data-value="${point.value}" data-x="${point.x.toFixed(2)}" data-y="${point.y.toFixed(2)}"
              aria-label="${escapeHtml(item.name)} ${point.year}年 ${formatNumber(point.value, item.decimals)} ${escapeHtml(item.unit)}" />
          </g>
        `;
      }).join('');
      return `
        <g class="series-group" data-series="${escapeHtml(item.id)}">
          <path d="${path}" fill="none" stroke="${item.color}" stroke-width="${selected ? 3.2 : 2.4}"
            stroke-linecap="round" stroke-linejoin="round" opacity="${selected ? 1 : 0.88}" />
          ${pointsMarkup}
        </g>
      `;
    }).join('');

    const emptyMarkup = series.every(entry => !entry.points.length)
      ? `<text x="${dims.width / 2}" y="${dims.height / 2}" text-anchor="middle" fill="#7c8f9f" font-size="14">暂无可用检测数据</text>`
      : '';

    el.chart.style.width = `${dims.width}px`;
    el.chart.style.height = `${dims.height}px`;
    el.chart.innerHTML = `
      <svg viewBox="0 0 ${dims.width} ${dims.height}" width="${dims.width}" height="${dims.height}" aria-label="箱变油样检测趋势图">
        <rect x="${dims.left}" y="${dims.top}" width="${plotWidth}" height="${plotHeight}" fill="#ffffff" />
        ${referenceBands}
        ${gridLines}
        ${xLabels}
        <line x1="${dims.left}" y1="${dims.top}" x2="${dims.left}" y2="${dims.top + plotHeight}" stroke="#9eb1c1" stroke-width="1.2" />
        <line x1="${dims.left}" y1="${dims.top + plotHeight}" x2="${dims.width - dims.right}" y2="${dims.top + plotHeight}" stroke="#9eb1c1" stroke-width="1.2" />
        <text x="15" y="${dims.top + plotHeight / 2}" transform="rotate(-90 15 ${dims.top + plotHeight / 2})"
          text-anchor="middle" fill="#6a7f91" font-size="11.5">${escapeHtml(axisTitle)}</text>
        ${limitMarkup}
        ${seriesMarkup}
        ${emptyMarkup}
      </svg>
    `;
    bindChartEvents();
    renderChartNote(selected, overviewMode);
  }

  function renderChartNote(selected, overviewMode = 'normalized') {
    const unit = getUnit();
    if (!selected) {
      el.chartSubtitle.textContent = '全部项目同图显示；采用对数纵轴保留不同数量级，点击项目查看实际数值和参考指标。';
      el.chartNote.textContent = '全部项目包含不同检测单位，总览统一使用对数刻度，只用于观察各项目自身变化趋势，不能直接把不同项目的高度当成同一单位数值比较。鼠标移到数据点可查看实际检测值、单位、取样日期和箱变名称。';
      return;
    }
    const standard = getStandard(selected);
    if (!selected.standardKey) {
      el.chartSubtitle.textContent = `${selected.name}近五年变化曲线；数据点按实际取样月份定位，该项目目前没有参考指标。`;
      el.chartNote.textContent = '该项目未纳入参考指标配置，仅显示检测数值变化趋势。';
      return;
    }
    if (standard.minimum === null && standard.maximum === null) {
      el.chartSubtitle.textContent = `${selected.name}近五年变化曲线；数据点按实际取样月份定位，参考指标尚未录入。`;
      el.chartNote.textContent = `当前正在查看 ${unit.name} 的${selected.name}曲线。参考指标录入后，图表会自动增加红色上限线和绿色下限线。`;
      return;
    }
    const parts = [];
    if (standard.maximum !== null) parts.push(`红色虚线为上限（≤ ${formatNumber(standard.maximum, selected.decimals)} ${selected.unit}）`);
    if (standard.minimum !== null) parts.push(`绿色虚线为下限（≥ ${formatNumber(standard.minimum, selected.decimals)} ${selected.unit}）`);
    el.chartSubtitle.textContent = `${selected.name}近五年变化曲线；数据点按实际取样月份定位，已标出参考指标。`;
    el.chartNote.textContent = `${parts.join('，')}。浅绿色为符合指标区域，浅红色为越限区域；越限数据点会用红圈标出，并在总表中自动标记。`;
  }

  function bindChartEvents() {
    const hits = el.chart.querySelectorAll('.point-hit');
    const hide = () => {
      el.chartTooltip.classList.remove('visible');
      el.chart.querySelectorAll('.point-group.active').forEach(group => group.classList.remove('active'));
    };
    hits.forEach(hit => {
      const show = event => {
        const item = ITEM_BY_ID[hit.dataset.item];
        if (!item) return;
        const value = Number(hit.dataset.value);
        const result = evaluateValue(item, value);
        const statusClass = result.key === 'high' ? 'high' : result.key === 'low' ? 'low' : result.key === 'ok' ? 'ok' : 'pending';
        const dateText = hit.dataset.samplingDate
          ? ` · 取样日期 ${escapeHtml(hit.dataset.samplingDate)}`
          : hit.dataset.receivedDate
            ? ` · 到样日期 ${escapeHtml(hit.dataset.receivedDate)}（取样日期未载明）`
            : '';
        const unitLabel = hit.dataset.note
          ? `${getUnit().name} · ${hit.dataset.note}`
          : getUnit().name;
        el.chartTooltip.innerHTML = `
          <div class="tooltip-title">${escapeHtml(hit.dataset.year)} 年${dateText} · ${escapeHtml(unitLabel)}</div>
          <div class="tooltip-main">
            <span class="chip-dot" style="background:${item.color}"></span>
            <span>${escapeHtml(item.name)}</span>
          </div>
          <div class="tooltip-value">${escapeHtml(formatNumber(value, item.decimals))} <span class="unit-text">${escapeHtml(item.unit)}</span></div>
          <div class="tooltip-status">
            <span class="status-pill ${statusClass}">${escapeHtml(result.label)}</span>
            <span> ${escapeHtml(result.detail)}</span>
          </div>
        `;
        el.chartTooltip.classList.add('visible');
        hideActive();
        hit.closest('.point-group')?.classList.add('active');
        positionTooltip(hit, event);
      };
      const move = event => positionTooltip(hit, event);
      hit.addEventListener('pointerenter', show);
      hit.addEventListener('pointermove', move);
      hit.addEventListener('pointerleave', hide);
      hit.addEventListener('focus', show);
      hit.addEventListener('blur', hide);
    });
  }

  function hideActive() {
    el.chart.querySelectorAll('.point-group.active').forEach(group => group.classList.remove('active'));
  }

  function positionTooltip(hit, event) {
    const wrapRect = el.chartWrap.getBoundingClientRect();
    const hitRect = hit.getBoundingClientRect();
    const clientX = Number.isFinite(event?.clientX) && event.clientX > 0
      ? event.clientX
      : hitRect.left + hitRect.width / 2;
    const clientY = Number.isFinite(event?.clientY) && event.clientY > 0
      ? event.clientY
      : hitRect.top + hitRect.height / 2;
    const tipWidth = 268;
    const tipHeight = 128;
    let left = clientX - wrapRect.left + el.chartWrap.scrollLeft + 14;
    let top = clientY - wrapRect.top + 14;
    if (left + tipWidth > el.chartWrap.scrollLeft + wrapRect.width - 8) {
      left = clientX - wrapRect.left + el.chartWrap.scrollLeft - tipWidth - 14;
    }
    if (top + tipHeight > wrapRect.height - 8) top = clientY - wrapRect.top - tipHeight - 12;
    el.chartTooltip.style.left = `${Math.max(8, left)}px`;
    el.chartTooltip.style.top = `${Math.max(8, top)}px`;
  }

  function renderTable() {
    const unit = getUnit();
    el.oilTableHead.innerHTML = `
      <tr>
        <th>检测项目</th>
        <th>单位</th>
        <th>参考指标</th>
        ${YEARS.map(year => `<th>${year}</th>`).join('')}
        <th>状态</th>
      </tr>
    `;
    el.oilTableBody.innerHTML = ITEMS.map(item => {
      const values = YEARS.map(year => getValue(unit, item.id, year));
      const validEntries = values.map((value, index) => ({ value, year: YEARS[index] }))
        .filter(entry => Number.isFinite(entry.value));
      const latest = validEntries[validEntries.length - 1] || null;
      const evaluation = latest ? evaluateValue(item, latest.value) : { key: 'pending', label: '无数据' };
      const standard = getStandard(item);
      const configured = standard.minimum !== null || standard.maximum !== null;
      return `
        <tr data-item-id="${escapeHtml(item.id)}" class="${state.selectedItem === item.id ? 'active' : ''}">
          <td>
            <span class="item-cell">
              <span class="chip-dot" style="background:${item.color}"></span>
              ${escapeHtml(item.name)}
            </span>
          </td>
          <td class="unit-text">${escapeHtml(item.unit)}</td>
          <td class="${configured ? '' : 'unit-text'}">${escapeHtml(standardText(item))}</td>
          ${values.map(value => `<td>${Number.isFinite(value) ? escapeHtml(formatNumber(value, item.decimals)) : '—'}</td>`).join('')}
          <td><span class="status-pill ${evaluation.key}">${escapeHtml(evaluation.label)}</span></td>
        </tr>
      `;
    }).join('');
  }

  function renderStandards() {
    el.standardList.innerHTML = STANDARD_ITEMS.map(item => {
      const standard = getStandard(item);
      const configured = standard.minimum !== null || standard.maximum !== null;
      return `
        <button type="button" class="standard-item" data-item-id="${escapeHtml(item.id)}">
          <span class="standard-name">
            <span class="chip-dot" style="background:${item.color}"></span>
            ${escapeHtml(item.name)}
          </span>
          <span class="standard-value ${configured ? 'configured' : ''}">${escapeHtml(standardText(item))}</span>
        </button>
      `;
    }).join('') + `
      <div class="standards-foot">
        只有列入参考指标的项目才会在纵坐标上绘制限值线。未设置指标的项目仍会显示变化趋势。
      </div>
    `;
  }

  function bindStaticEvents() {
    el.unitSelect.addEventListener('change', () => {
      state.unitId = el.unitSelect.value;
      updateUnitNavButtons();
      renderUnitViews();
    });

    el.unitPrevBtn.addEventListener('click', () => moveUnit(-1));
    el.unitNextBtn.addEventListener('click', () => moveUnit(1));

    el.unitSearch.addEventListener('input', () => {
      const query = el.unitSearch.value;
      const matches = populateUnitSelect(query, Boolean(query.trim()));
      if (matches.length) renderUnitViews();
    });

    el.itemSelect.addEventListener('change', () => setSelectedItem(el.itemSelect.value));
    el.showAllBtn.addEventListener('click', () => setSelectedItem('all'));

    el.itemChips.addEventListener('click', event => {
      const button = event.target.closest('[data-item]');
      if (button) setSelectedItem(button.dataset.item);
    });

    el.oilTableBody.addEventListener('click', event => {
      const row = event.target.closest('tr[data-item-id]');
      if (!row) return;
      setSelectedItem(row.dataset.itemId);
      document.querySelector('.chart-panel')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    });

    el.standardList.addEventListener('click', event => {
      const button = event.target.closest('[data-item-id]');
      if (button) {
        setSelectedItem(button.dataset.itemId);
        document.querySelector('.chart-panel')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }
    });

    let resizeTimer = null;
    window.addEventListener('resize', () => {
      clearTimeout(resizeTimer);
      resizeTimer = setTimeout(renderChart, 140);
    });
  }

  function init() {
    if (!DATA || !Array.isArray(ITEMS) || !Array.isArray(DATA.units)) {
      document.body.innerHTML = '<div style="padding:24px;color:#b91c1c">油样检测数据配置有误，无法加载。</div>';
      return;
    }
    const backLink = document.getElementById('backToPlatform');
    if (backLink && document.referrer) {
      try {
        const referrer = new URL(document.referrer);
        if (referrer.origin === window.location.origin) backLink.href = referrer.href;
      } catch {
        /* Keep the default platform path when referrer parsing fails. */
      }
    }
    initUnitSelect();
    initItemSelect();
    bindStaticEvents();
    renderPreviewBanner();
    renderUnitMeta();
    renderSummary();
    renderChips();
    renderStandards();
    setSelectedItem('all');
  }

  init();
})();
