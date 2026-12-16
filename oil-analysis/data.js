/*
 * 箱变油样检测数据
 *
 * 当前已导入 2022—2026 年报告，平台分列风机箱变、光伏箱变和主变。
 * 最终设备与取样数据由 imports/report-units-2022-2026.js 载入。
 * 参考指标：
 *   minimum 表示下限，maximum 表示上限；null 表示尚未录入。
 * 总烃含量未单独填写时，页面会按“甲烷 + 乙烯 + 乙烷 + 乙炔”自动计算。
 */
window.OIL_ANALYSIS_DATA = {
  meta: {
    title: '箱变油样检测',
    preview: true,
    previewLabel: '已导入 2022 年真实油样报告（68#、69#、70#箱变）；2023—2026 年数据与参考指标待补充',
    years: [2022, 2023, 2024, 2025, 2026],
    updatedAt: '2026-12-16',
    executionStandard: 'DL/T 722-2014'
  },

  items: [
    { id: 'color',             name: '色度',         unit: '号',       standardKey: 'color',             decimals: 1, color: '#2563eb' },
    { id: 'moisture',          name: '水分',         unit: 'mg/L',     standardKey: 'moisture',          decimals: 1, color: '#0891b2' },
    { id: 'breakdown',         name: '击穿电压',     unit: 'kV',       standardKey: 'breakdown',         decimals: 2, color: '#16a34a' },
    { id: 'dielectric',        name: '介质损耗因数', unit: '%',        standardKey: 'dielectric',        decimals: 5, color: '#7c3aed' },
    { id: 'hydrogen',          name: '氢气含量',     unit: 'μL/L',     standardKey: 'hydrogen',          decimals: 2, color: '#dc2626' },
    { id: 'carbonMonoxide',    name: '一氧化碳',     unit: 'μL/L',     standardKey: null,                 decimals: 2, color: '#d97706' },
    { id: 'carbonDioxide',     name: '二氧化碳',     unit: 'μL/L',     standardKey: null,                 decimals: 2, color: '#65a30d' },
    { id: 'methane',           name: '甲烷含量',     unit: 'μL/L',     standardKey: null,                 decimals: 2, color: '#0d9488' },
    { id: 'ethylene',          name: '乙烯含量',     unit: 'μL/L',     standardKey: null,                 decimals: 2, color: '#db2777' },
    { id: 'ethane',            name: '乙烷含量',     unit: 'μL/L',     standardKey: null,                 decimals: 2, color: '#ea580c' },
    { id: 'acetylene',         name: '乙炔含量',     unit: 'μL/L',     standardKey: 'acetylene',         decimals: 2, color: '#be123c' },
    { id: 'totalHydrocarbons', name: '总烃含量',     unit: 'μL/L',     standardKey: 'totalHydrocarbons',  decimals: 2, color: '#475569' }
  ],

  standards: {
    color:             { minimum: null, maximum: 2.0,  source: 'GB/T 7595-2017' },
    moisture:          { minimum: null, maximum: 35,   source: 'GB/T 7595-2017' },
    breakdown:         { minimum: 35,   maximum: null, source: 'GB/T 7595-2017' },
    dielectric:        { minimum: null, maximum: 0.040, source: 'GB/T 7595-2017' },
    hydrogen:          { minimum: null, maximum: 150,  source: 'DL/T 722-2014' },
    acetylene:         { minimum: null, maximum: 5,    source: 'DL/T 722-2014' },
    totalHydrocarbons: { minimum: null, maximum: 150,  source: 'DL/T 722-2014' }
  },

  units: [
    {
      id: 'dm-068',
      name: '68#箱变',
      brand: '东盟箱变',
      model: '35kV 箱变',
      samples: [
        {
          year: 2022,
          samplingDate: '2022-09-04',
          testDate: '2022-09-05',
          testUnit: '辽宁彰北风电场',
          voltageLevel: '35kV',
          reportTitle: '油中溶解气体分析报告',
          analysisResult: '合格',
          executionStandard: 'DL/T 722-2014',
          raw: { appearance: '透明' },
          values: {
            color: null,
            moisture: 10.0,
            breakdown: 78.09,
            dielectric: 0.264,
            hydrogen: 0.0,
            carbonMonoxide: 19.79,
            carbonDioxide: 818.23,
            methane: 1.45,
            ethylene: 0.30,
            ethane: 10.25,
            acetylene: 0.22,
            totalHydrocarbons: 12.22
          }
        }
      ]
    },
    {
      id: 'dm-069',
      name: '69#箱变',
      brand: '东盟箱变',
      model: '35kV 箱变',
      samples: [
        {
          year: 2022,
          samplingDate: '2022-09-04',
          testDate: '2022-09-05',
          testUnit: '辽宁彰北风电场',
          voltageLevel: '35kV',
          reportTitle: '油中溶解气体分析报告',
          analysisResult: '合格',
          executionStandard: 'DL/T 722-2014',
          raw: { appearance: '透明' },
          values: {
            color: null,
            moisture: 15.7,
            breakdown: 61.22,
            dielectric: 0.047,
            hydrogen: 0.0,
            carbonMonoxide: 31.32,
            carbonDioxide: 818.03,
            methane: 1.42,
            ethylene: 0.30,
            ethane: 9.90,
            acetylene: 0.00,
            totalHydrocarbons: 11.62
          }
        }
      ]
    },
    {
      id: 'dm-070',
      name: '70#箱变',
      brand: '东盟箱变',
      model: '35kV 箱变',
      samples: [
        {
          year: 2022,
          samplingDate: '2022-09-04',
          testDate: '2022-09-05',
          testUnit: '辽宁彰北风电场',
          voltageLevel: '35kV',
          reportTitle: '油中溶解气体分析报告',
          analysisResult: '合格',
          executionStandard: 'DL/T 722-2014',
          raw: { appearance: '透明' },
          values: {
            color: null,
            moisture: 12.6,
            breakdown: 72.63,
            dielectric: 0.419,
            hydrogen: 0.0,
            carbonMonoxide: 15.54,
            carbonDioxide: 878.67,
            methane: 1.39,
            ethylene: 0.14,
            ethane: 4.07,
            acetylene: 0.02,
            totalHydrocarbons: 5.62
          }
        }
      ]
    }
  ]
};

if (Array.isArray(window.OIL_REPORT_UNITS) && window.OIL_REPORT_UNITS.length) {
  window.OIL_ANALYSIS_DATA.units = window.OIL_REPORT_UNITS;
  window.OIL_ANALYSIS_DATA.meta.previewLabel =
    '已导入 2022—2026 年数据；平台分列 267 台风机箱变、44 台光伏箱变、4 台主变';
}
