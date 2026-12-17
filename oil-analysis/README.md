# 箱变油样检测独立预览

当前目录已接入正式平台：在“机组台账”中选择任意箱变后，可点击“箱变油样检测”进入对应箱变的油样趋势页面。页面本身为静态文件，不依赖 CloudBase 写入权限。

## 已实现

- 一台箱变一个页签，可在顶部切换箱变
- 12 个检测项目总表
- 2022—2026 年趋势图
- 全部项目同图、单项目筛选、鼠标悬停显示实际数值
- 参考指标上限/下限虚线，以及总表自动判断
- 全设备指标筛查：选择任意检测项目、设备范围（全部 / 风机箱变 / 光伏箱变 / 主变）和年份区间
- 年度汇总趋势：按年显示平均值、中位数、最大值、最小值和参考指标
- 不满足设备清单：按越限程度排序，支持设备搜索，并显示每台设备的检测值和趋势小图
- 点击异常设备“查看设备”可直接切换到该设备对应指标的单台完整曲线
- 未配置参考指标的项目仅展示趋势，不误判合格或不合格
- 桌面端和手机端自适应

## 当前已导入

- 2022 来源：`2022年箱变油样报告2022.9.1.docx`
- 2023 来源：`2023年箱变油样报告.pdf`
- 2024 来源：`2024年94台箱变油样报告2024.8.19.pdf`
- 2025 来源：4 份补充报告（#1–#44、剩余遗漏、#89–#134及光伏36–38、#135–#267）
- 2026 来源：`2026年#1-#267箱变油样报告2026.6.30.pdf`
- 结构化结果：`imports/2022-word-extracted.json`、`imports/2023-pdf-extracted.json`、`imports/2024-pdf-extracted.json`、`imports/2025-pdf-extracted.json`、`imports/2026-pdf-extracted.json`
- 页面数据：`imports/report-units-2022-2026.js`
- 平台按三类独立命名：`风机1#箱变`、`光伏1#箱变`、`主变1#`，同类之间不混用
- 当前目录包含 267 台风机箱变、43 台光伏箱变、4 台主变压器
- 2022 年记录：267 条；原报告第 16 张表误重复 66#，已删除误重复项，保留 2022-08-28 原表记录
- 2023 年记录：268 条；161#箱变原箱变和 10 月新更换箱变各保留一条
- 2024 年记录：78 条风机箱变、12 条光伏箱变、4 条主变，共 94 条
- 2024 年报告未载明取样日期，取样日期留空，趋势按到样日期 `2024-08-19` 定位
- 2025 年记录：219 条风机箱变、3 条光伏箱变，共 222 条；采样日期为 `2025-08-01`、`08-04`、`08-05`、`08-07`
- 2026 年记录：271 条风机箱变、49 条光伏箱变、4 条主变，共 324 条；覆盖全部 267 个风机箱变编号和 44 个光伏箱变编号
- 2026 年报告表头的“采样日期”写入取样日期，日期范围为 `2026-06-16`、`06-20`、`06-23`、`06-30`；2026 年风机箱变缺少 `69、72、78、81、105、108、111、123、129、132、222`
- 报告里的 `<0.1`、`<2`、`小于1.0` 等按要求去掉符号，分别记为 `0.1`、`2`、`1.0`
- 2022 年报告缺少“色度”，保留为空值，不按 0 处理；2023、2024 年报告已包含色度
- `imports/2022-09-04.json` 作为 68#、69#、70#箱变的人工核对样张

## 后续报告录入规则

每份报告先保存为 `imports/YYYY-MM-DD.json`，字段保持与 2022 年文件一致：

- 顶部：取样日期、试验日期、试验单位、电压等级、分析结果
- 表格列：每台箱变名称
- 表格行：检测项目
- 交叉位置：对应检测数值

随后把该箱变当年数据追加到 `data.js` 对应 `samples` 数组。

对于 Word 报告，可复用：

```text
python tools/parse_oil_docx.py <报告.docx> oil-analysis/imports/<提取结果>.json
python tools/parse_oil_pdf.py <报告.pdf> oil-analysis/imports/<提取结果>.json
python tools/parse_oil_pdf_2024.py <2024报告.pdf> oil-analysis/imports/2024-pdf-extracted.json
python tools/parse_oil_pdf_2025.py oil-analysis/imports/2025-pdf-extracted.json <2025报告1.pdf> <2025报告2.pdf> <2025报告3.pdf> <2025报告4.pdf>
python tools/parse_oil_pdf_2026.py <2026报告.pdf> oil-analysis/imports/2026-pdf-extracted.json
python tools/build_oil_units_js.py oil-analysis/imports/report-units-2022-2026.js oil-analysis/imports/2022-word-extracted.json oil-analysis/imports/2023-pdf-extracted.json oil-analysis/imports/2024-pdf-extracted.json oil-analysis/imports/2025-pdf-extracted.json oil-analysis/imports/2026-pdf-extracted.json
node tools/build_oil_sample_workbook.mjs
```

## 参考指标填写

在 `data.js` 的 `standards` 中填写：

```js
color: { minimum: null, maximum: 某上限值, source: '标准来源' }
```

- `minimum`：下限，没有下限写 `null`
- `maximum`：上限，没有上限写 `null`
- 当前 7 项参考指标已按报告质量指标配置：色度 `≤2.0`、水分 `≤35`、击穿电压 `≥35`、介质损耗 `≤0.040`、氢气 `≤150`、乙炔 `≤5`、总烃 `≤150`
- 乙烷栏报告写法为“报告”，不设置参考线
