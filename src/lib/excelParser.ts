import * as XLSX from 'xlsx';
import { SewingPlanRow, KnittingPlanRow, TrimsPlanRow, TrimsMaterialRecord } from './types';

/**
 * Normalizes Module strings e.g. "M7", "Module 07", "Line 7", "07", "M-07" -> "M07"
 */
export function normalizeModuleName(modStr?: any): string {
  if (!modStr) return '';
  const str = String(modStr).trim().toUpperCase();
  const digits = str.replace(/\D/g, '');
  if (digits) {
    const num = parseInt(digits, 10);
    return `M${String(num).padStart(2, '0')}`;
  }
  return str;
}

/**
 * Normalizes any Sales Order and Line Item variation into standard "cleanSo/cleanLi"
 */
export function normalizeSoLi(rawSoLi?: any, rawSo?: any, rawLi?: any): string {
  let combined = String(rawSoLi || '').trim();

  if (!combined && (rawSo !== undefined || rawLi !== undefined)) {
    const s = String(rawSo ?? '').trim();
    const l = String(rawLi ?? '').trim();
    if (s && l) {
      combined = `${s}/${l}`;
    } else if (s) {
      combined = s;
    }
  }

  if (!combined || combined === '-' || combined === 'N/A' || combined === 'undefined') {
    return '';
  }

  combined = combined.replace(/[:;\s]+$/, '').trim();

  const match = combined.match(/^([a-zA-Z0-9]+)[\/\-_:\s\.]+([a-zA-Z0-9]+)/);
  if (match) {
    let so = match[1].trim();
    let li = match[2].trim();

    const parsedSo = parseInt(so, 10);
    if (!isNaN(parsedSo) && /^\d+$/.test(so)) {
      so = String(parsedSo);
    }

    const parsedLi = parseInt(li, 10);
    if (!isNaN(parsedLi) && /^\d+$/.test(li)) {
      li = String(parsedLi);
    }

    return `${so}/${li}`;
  }

  const singleParsed = parseInt(combined, 10);
  if (!isNaN(singleParsed) && /^\d+$/.test(combined)) {
    return String(singleParsed);
  }

  return combined;
}

/**
 * Extracts key from any row object by checking all known column aliases
 */
export function extractRowSoLi(row: Record<string, any>): string {
  const combinedKeys = [
    'SO_LI', 'so_li', 'SO/LI', 'so/li', 'SOLI', 'soli', 'SO-LI', 'so-li',
    'SO_Li', 'So_Li', 'SO LI', 'so li', 'Sales Order / Line Item',
    'Sales Order / Line', 'SO_Item', 'SO / Item'
  ];
  for (const k of combinedKeys) {
    if (row[k] !== undefined && row[k] !== null && String(row[k]).trim() !== '') {
      const normalized = normalizeSoLi(row[k]);
      if (normalized) return normalized;
    }
  }

  const soKeys = [
    'Sales Order', 'Sales order', 'sales order', 'Sales Order No', 'Sales Order #',
    'SO', 'so', 'SO No', 'SO#', 'Order', 'Order No', 'Order#'
  ];
  const liKeys = [
    'Line Item', 'Line item', 'line item', 'Line Item No', 'Line Item #',
    'LI', 'li', 'LI No', 'LI#', 'Item', 'Item No', 'Item#', 'Line',
    'Sales order item', 'Sales Order Item', 'sales order item', 'SalesOrderItem', 'SO Item', 'SO_Item'
  ];

  let foundSo = '';
  let foundLi = '';

  for (const k of soKeys) {
    if (row[k] !== undefined && row[k] !== null && String(row[k]).trim() !== '') {
      foundSo = String(row[k]).trim();
      break;
    }
  }

  for (const k of liKeys) {
    if (row[k] !== undefined && row[k] !== null && String(row[k]).trim() !== '') {
      foundLi = String(row[k]).trim();
      break;
    }
  }

  if (foundSo || foundLi) {
    return normalizeSoLi('', foundSo, foundLi);
  }

  return '';
}

/**
 * Converts an Excel serial date number or date string/Date to ISO "YYYY-MM-DD"
 */
export function parseExcelDate(val: any): string {
  if (!val || val === '-' || val === ' ' || val === 'N/A') return '';
  if (val instanceof Date) {
    if (isNaN(val.getTime())) return '';
    const y = val.getFullYear();
    const m = String(val.getMonth() + 1).padStart(2, '0');
    const d = String(val.getDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
  }
  const num = Number(val);
  if (!isNaN(num) && num > 30000 && num < 65000) {
    const utc_days = Math.floor(num - 25569);
    const utc_value = utc_days * 86400;
    const date = new Date(utc_value * 1000);
    const y = date.getUTCFullYear();
    const m = String(date.getUTCMonth() + 1).padStart(2, '0');
    const d = String(date.getUTCDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
  }
  const str = String(val).trim();
  
  // Handle DD-MMM format manually to avoid 2001 bug
  const match = str.match(/^([0-9]{1,2})[-/\s]([a-zA-Z]{3})/i);
  if (match) {
    const day = parseInt(match[1], 10);
    const monthNames = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'];
    const mIdx = monthNames.indexOf(match[2].toLowerCase());
    if (mIdx >= 0) {
      const y = new Date().getFullYear();
      const m = String(mIdx + 1).padStart(2, '0');
      const d = String(day).padStart(2, '0');
      return `${y}-${m}-${d}`;
    }
  }

  const parsed = new Date(str);
  if (!isNaN(parsed.getTime())) {
    if (parsed.getFullYear() < 2010) {
      parsed.setFullYear(new Date().getFullYear());
    }
    const y = parsed.getFullYear();
    const m = String(parsed.getMonth() + 1).padStart(2, '0');
    const d = String(parsed.getDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
  }
  return str;
}

/**
 * 1. Parse Pre Work Sewing Plan file
 * Supports both:
 *   - Long format: columns "Date", "Qty" per row
 *   - Wide format: date columns as headers (e.g. "9/23/2026", "10/1/2026") with qty as cell values
 */
export function parseSewingPlanWorkbook(workbook: XLSX.WorkBook): {
  rows: SewingPlanRow[];
  sheetUsed: string;
  totalSkipped: number;
} {
  // To make this completely foolproof for future months regardless of sheet naming,
  // we will try parsing all sheets (except summaries/pivots) and pick the one that yields the most valid rows.
  let bestSheet = '';
  let bestRows: SewingPlanRow[] = [];
  let bestSkipped = 0;

  for (const sheetName of workbook.SheetNames) {
    const lower = sheetName.toLowerCase();
    if (lower.includes('summary') || lower.includes('pivot') || lower.includes('sah')) {
      continue;
    }

    const worksheet = workbook.Sheets[sheetName];
    if (!worksheet) continue;

    const rawRows: any[] = XLSX.utils.sheet_to_json(worksheet, { defval: '' });
    if (rawRows.length === 0) continue;

    const { rows, totalSkipped } = extractSewingRowsFromRaw(rawRows, sheetName);
    
    if (rows.length > bestRows.length) {
      bestRows = rows;
      bestSheet = sheetName;
      bestSkipped = totalSkipped;
    }
  }

  // Fallback to first sheet if nothing worked
  if (bestRows.length === 0 && workbook.SheetNames.length > 0) {
    bestSheet = workbook.SheetNames[0];
    const ws = workbook.Sheets[bestSheet];
    const rawRows = ws ? XLSX.utils.sheet_to_json(ws, { defval: '' }) : [];
    const { rows, totalSkipped } = extractSewingRowsFromRaw(rawRows, bestSheet);
    bestRows = rows;
    bestSkipped = totalSkipped;
  }

  return { rows: bestRows, sheetUsed: bestSheet || 'Unknown', totalSkipped: bestSkipped };
}

function extractSewingRowsFromRaw(rawRows: any[], sheetName: string): { rows: SewingPlanRow[]; totalSkipped: number } {
  const rows: SewingPlanRow[] = [];
  let totalSkipped = 0;

  // ─── Detect if this is WIDE FORMAT ───
  const allKeys = Object.keys(rawRows[0] || {});
  const dateColumns: { key: string; isoDate: string }[] = [];
  for (const key of allKeys) {
    const parsed = parseExcelDate(key);
    // Accept if parsed looks like a real YYYY-MM-DD and year is reasonable
    if (parsed && /^\d{4}-\d{2}-\d{2}$/.test(parsed)) {
      const yr = parseInt(parsed.substring(0, 4), 10);
      if (yr >= 2020 && yr <= 2035) {
        dateColumns.push({ key, isoDate: parsed });
      }
    }
  }

  const isWideFormat = dateColumns.length >= 3; 

  let lastModuleName = 'M01';

  if (isWideFormat) {
    // ─── WIDE FORMAT PARSING ───
    // Each row is one SO_LI; each date-column cell is the planned qty for that date.
    for (const r of rawRows) {
      // Track module
      const moduleRaw = r['Module'] ?? r['Module#'] ?? r['module'] ?? r['Line'] ?? r['Line#'] ?? r['Module No'] ?? r['Sewing Line'] ?? r['Line Name'];
      if (moduleRaw !== undefined && moduleRaw !== null && String(moduleRaw).trim() !== '') {
        lastModuleName = normalizeModuleName(String(moduleRaw)) || lastModuleName;
      }
      const moduleNo = lastModuleName;

      const so_li = extractRowSoLi(r);
      if (!so_li) {
        totalSkipped++;
        continue;
      }

      const customer = String(r['Customer'] ?? r['customer'] ?? r['Buyer'] ?? '').trim();
      const style = String(r['Style'] ?? r['style'] ?? r['Style#'] ?? r['Product'] ?? '').trim();
      const productType = String(r['Produt Type'] ?? r['Product Type'] ?? r['Cat'] ?? r['Category'] ?? '').trim();
      const cw = String(r['CW'] ?? r['Color way'] ?? r['Color'] ?? '').trim();
      const smv = Number(r['SMV'] ?? 0) || 0;

      // For each date column, if the cell has a positive qty, emit one row
      let emittedForThisRow = 0;
      for (const { key, isoDate } of dateColumns) {
        const cellVal = r[key];
        if (cellVal === '' || cellVal === '-' || cellVal === undefined || cellVal === null) continue;
        const qty = typeof cellVal === 'number' ? cellVal : parseFloat(String(cellVal).replace(/,/g, ''));
        if (isNaN(qty) || qty <= 0) continue;

        rows.push({
          module: moduleNo,
          customer,
          style,
          productType,
          cw,
          so_li,
          smv,
          plannedDate: isoDate,
          qty,
          sah: smv > 0 ? Math.round((qty * smv) / 60 * 100) / 100 : 0,
        });
        emittedForThisRow++;
      }

      if (emittedForThisRow === 0) {
        totalSkipped++;
      }
    }
  } else {
    // ─── LONG FORMAT PARSING (original logic) ───
    for (const r of rawRows) {
      // 1. Always update lastModuleName first
      const moduleRaw = r['Module'] ?? r['Module#'] ?? r['module'] ?? r['Line'] ?? r['Line#'] ?? r['Module No'] ?? r['Sewing Line'] ?? r['Line Name'];
      if (moduleRaw !== undefined && moduleRaw !== null && String(moduleRaw).trim() !== '') {
        lastModuleName = normalizeModuleName(String(moduleRaw)) || lastModuleName;
      }
      const moduleNo = lastModuleName;

      // 2. Check if row has actual qty
      const rawQty = r['Qty'] ?? r['qty'] ?? r['QTY'] ?? r['Planned Qty'] ?? r['Sew Qty'] ?? r['Quantity'];
      if (rawQty === '-' || rawQty === '' || rawQty === undefined || rawQty === null) {
        totalSkipped++;
        continue;
      }

      const qty = typeof rawQty === 'number' ? rawQty : parseFloat(String(rawQty).replace(/,/g, ''));
      if (isNaN(qty) || qty <= 0) {
        totalSkipped++;
        continue;
      }

      const so_li = extractRowSoLi(r);
      const plannedDate = parseExcelDate(r['Date'] ?? r['date'] ?? r['Planned Date'] ?? r['Sewing Date'] ?? r['PSD']);

      if (!so_li || !plannedDate) {
        totalSkipped++;
        continue;
      }

      rows.push({
        module: moduleNo,
        customer: String(r['Customer'] ?? r['customer'] ?? r['Buyer'] ?? '').trim(),
        style: String(r['Style'] ?? r['style'] ?? r['Style#'] ?? r['Product'] ?? '').trim(),
        productType: String(r['Produt Type'] ?? r['Product Type'] ?? r['Cat'] ?? r['Category'] ?? '').trim(),
        cw: String(r['CW'] ?? r['Color way'] ?? r['Color'] ?? '').trim(),
        so_li,
        smv: Number(r['SMV'] ?? 0) || 0,
        plannedDate,
        qty,
        sah: Number(r['SAH'] ?? 0) || 0,
      });
    }
  }

  return { rows, totalSkipped };
}


/**
 * 2. Parse Knitting WIP file
 */
export function parseKnittingWipWorkbook(workbook: XLSX.WorkBook): {
  rows: KnittingPlanRow[];
  sheetUsed: string;
  totalRawRows: number;
} {
  // Test all sheets and pick the one with the most rows
  let sheetName = workbook.SheetNames[0] || 'Sheet1';
  let maxRows = 0;
  for (const s of workbook.SheetNames) {
    const ws = workbook.Sheets[s];
    if (!ws) continue;
    const testRows = XLSX.utils.sheet_to_json(ws, { header: 1, defval: '' });
    if (testRows.length > maxRows) {
      maxRows = testRows.length;
      sheetName = s;
    }
  }

  const worksheet = workbook.Sheets[sheetName];
  if (!worksheet) {
    throw new Error(`Could not find sheet in Knitting WIP file.`);
  }

  const rawRows: any[] = XLSX.utils.sheet_to_json(worksheet, { defval: '' });
  const map = new Map<string, KnittingPlanRow>();

  // Check if sheet contains a "Bal to QC" column
  const hasBalToQcHeader = rawRows.slice(0, 20).some(r => {
    return Object.keys(r).some(k => {
      const clean = k.toLowerCase().replace(/[\s_\-\/().]/g, '');
      return clean.includes('baltoqc') || clean.includes('balancetoqc') || clean.includes('balqc');
    });
  });

  // Helper to extract numeric values using multiple aliases & case/whitespace normalization
  const getNum = (r: Record<string, any>, aliases: string[]): number => {
    for (const a of aliases) {
      if (r[a] !== undefined && r[a] !== null && String(r[a]).trim() !== '') {
        const str = String(r[a]).replace(/,/g, '').trim();
        if (str === '-' || str === 'N/A' || str === 'nil' || str === 'None') return 0;
        const num = Number(str);
        if (!isNaN(num)) return num;
      }
    }
    const rKeys = Object.keys(r);
    for (const a of aliases) {
      const cleanA = a.toLowerCase().replace(/[\s_\-\/()]/g, '');
      for (const k of rKeys) {
        if (k.toLowerCase().replace(/[\s_\-\/()]/g, '') === cleanA) {
          if (r[k] !== undefined && r[k] !== null && String(r[k]).trim() !== '') {
            const str = String(r[k]).replace(/,/g, '').trim();
            if (str === '-' || str === 'N/A' || str === 'nil' || str === 'None') return 0;
            const num = Number(str);
            if (!isNaN(num)) return num;
          }
        }
      }
    }
    return 0;
  };

  for (const r of rawRows) {
    const so_li = extractRowSoLi(r);
    if (!so_li) continue;

    const parts = so_li.split('/');
    const cleanSo = parts[0] || so_li;
    const cleanLi = parts[1] || '';

    const smWipAliases = [
      'SM WIP', 'SM_WIP', 'SMWIP', 'SM-WIP', 'Supermarket WIP', 'Supermarket_WIP',
      'Super Market WIP', 'SupermarketWIP', 'Supermarket', 'Super Market',
      'SM WIP (Pcs)', 'SM WIP (PCS)', 'SM WIP Qty', 'SM_WIP_QTY', 'SM', 'SM Qty'
    ];
    let smWip = getNum(r, smWipAliases);
    if (smWip === 0) {
      const hasSmHeader = Object.keys(r).some(k => {
        const clean = k.toLowerCase().replace(/[\s_\-\/()]/g, '');
        return clean.includes('smwip') || clean.includes('supermarket');
      });
      if (!hasSmHeader) {
        smWip = getNum(r, ['WIP Qty', 'WIP', 'Knitting WIP', 'Knit WIP', 'WIP Total']);
      }
    }
    const orderQty = getNum(r, [
      'Order Qty', 'Order Qty + Scrap', 'Total Qty', 'OrderQty', 'Order_Qty', 'Order Quantity'
    ]);
    const knitQtyAliases = [
      'Knit Qty', 'Knitted Qty', 'Knitting Qty', 'Knit', 'Actual Knit', 'Total Knit', 'Knit_Qty',
      'Knitting WIP', 'Knit WIP', 'Knitted WIP', 'Knitting_WIP', 'Knit_WIP',
      'WIP Qty', 'WIP', 'WIP Total', 'Total Knitted', 'Knitted', 'Knit Prod', 'Production'
    ];
    const knitQty = getNum(r, knitQtyAliases);
    const balToQcAliases = [
      'Bal to QC', 'Bal To QC', 'BAL TO QC', 'Bal to qc', 'Balance to QC', 'Balance To QC',
      'Bal_to_QC', 'Bal_To_QC', 'BalToQC', 'Bal to QC Qty', 'Balance to QC Qty',
      'Bal to QC (Pcs)', 'Bal to QC (PCS)', 'Bal to QC pcs', 'Bal QC', 'Balance QC',
      'Bal. to QC', 'Bal to Q.C', 'Bal to Q.C.', 'QC Bal', 'QC Balance'
    ];
    let balToQc = getNum(r, balToQcAliases);
    if (balToQc === 0 && hasBalToQcHeader) {
      const balKey = Object.keys(r).find(k => {
        const clean = k.toLowerCase().replace(/[\s_\-\/().]/g, '');
        return clean.includes('baltoqc') || clean.includes('balancetoqc') || clean.includes('balqc');
      });
      if (balKey && r[balKey] !== undefined && r[balKey] !== null && String(r[balKey]).trim() !== '') {
        const str = String(r[balKey]).replace(/,/g, '').trim();
        const num = Number(str);
        if (!isNaN(num)) balToQc = num;
      }
    }
    const pkinQty = getNum(r, ['PKIN Qty', 'PKIN', 'Pkin', 'PKIN_Qty']);
    const qcQty = getNum(r, ['QC Qty', 'QC', 'Qc', 'QC_Qty']);
    const shippedQty = getNum(r, ['Shipped Qty', 'Shipped', 'Ship Qty']);

    if (!map.has(so_li)) {
      map.set(so_li, {
        so_li,
        salesOrder: cleanSo,
        lineItem: cleanLi,
        smWipTotal: 0,
        orderQtyTotal: 0,
        knitQtyTotal: 0,
        balToQcTotal: hasBalToQcHeader ? 0 : undefined,
        pkinQtyTotal: 0,
        qcQtyTotal: 0,
        shippedQtyTotal: 0,
        sizeCount: 0,
      });
    }

    const item = map.get(so_li)!;
    item.smWipTotal += smWip;
    item.orderQtyTotal += orderQty;
    item.knitQtyTotal += knitQty;
    if (hasBalToQcHeader) {
      item.balToQcTotal = (item.balToQcTotal || 0) + balToQc;
    }
    item.pkinQtyTotal = (item.pkinQtyTotal || 0) + pkinQty;
    item.qcQtyTotal = (item.qcQtyTotal || 0) + qcQty;
    item.shippedQtyTotal = (item.shippedQtyTotal || 0) + shippedQty;
    item.sizeCount += 1;
  }

  return {
    rows: Array.from(map.values()),
    sheetUsed: sheetName,
    totalRawRows: rawRows.length,
  };
}

/**
 * Helper to parse "Trim readiness status" Module-Date Matrix Sheet
 */
export function parseTrimReadinessMatrixSheet(worksheet: XLSX.WorkSheet, currentYear: number = new Date().getFullYear()): TrimsPlanRow[] {
  const rawTable: any[][] = XLSX.utils.sheet_to_json(worksheet, { header: 1, defval: '' });
  const rows: TrimsPlanRow[] = [];
  
  let headerRowIdx = -1;
  let moduleColIdx = 0;

  for (let i = 0; i < Math.min(10, rawTable.length); i++) {
    const row = rawTable[i];
    if (Array.isArray(row)) {
      for (let j = 0; j < row.length; j++) {
        const val = String(row[j] || '').trim().toLowerCase();
        if (val.includes('module') || val === 'line' || val === 'module no') {
          headerRowIdx = i;
          moduleColIdx = j;
          break;
        }
      }
      if (headerRowIdx >= 0) break;
    }
  }

  if (headerRowIdx < 0) return [];

  const headerRow = rawTable[headerRowIdx];
  const dateCols: { colIdx: number; dateStr: string }[] = [];

  for (let j = moduleColIdx + 1; j < headerRow.length; j++) {
    const rawHeader = String(headerRow[j] || '').trim();
    if (!rawHeader || rawHeader.toLowerCase().includes('remark') || rawHeader.toLowerCase().includes('comment')) continue;

    const dStr = parseExcelDate(rawHeader);
    if (dStr) {
      dateCols.push({ colIdx: j, dateStr: dStr });
    } else {
      const match = rawHeader.match(/^([0-9]{1,2})[-/\s]([a-zA-Z]{3})/i);
      if (match) {
        const day = parseInt(match[1], 10);
        const monthNames = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'];
        const mIdx = monthNames.indexOf(match[2].toLowerCase());
        if (mIdx >= 0) {
          const d = new Date(currentYear, mIdx, day);
          dateCols.push({ colIdx: j, dateStr: d.toISOString().split('T')[0] });
        }
      }
    }
  }

  for (let i = headerRowIdx + 1; i < rawTable.length; i++) {
    const row = rawTable[i];
    if (!row || row.length === 0) continue;

    const rawMod = String(row[moduleColIdx] || '').trim();
    if (!rawMod || rawMod.toLowerCase().includes('total')) continue;

    const moduleNo = normalizeModuleName(rawMod);
    if (!moduleNo) continue;

    let hasAnyReady = false;
    for (const dc of dateCols) {
      const cellVal = row[dc.colIdx];
      const cellStr = String(cellVal || '').trim();
      const cellNum = Number(cellVal);

      let cellStatus = 'NO';
      if ((!isNaN(cellNum) && cellNum > 0) || cellStr.toLowerCase() === 'plan' || cellStr.toLowerCase() === 'ok' || cellStr.toLowerCase() === 'green') {
        cellStatus = 'GREEN';
        hasAnyReady = true;
      } else if (cellStr !== '') {
        cellStatus = cellStr; // Could be 'Not plan', etc.
      } else {
        cellStatus = 'NO'; // Blank means not ready for that date
      }

      rows.push({
        soli: `MODULE_${moduleNo}_${dc.dateStr}`,
        module: moduleNo,
        customer: '',
        product: '',
        cw: '',
        status: cellStatus,
        psd: dc.dateStr,
        ped: dc.dateStr,
        sheetName: 'Trim readiness status',
      });
    }

    if (hasAnyReady || moduleNo) {
      rows.push({
        soli: `MODULE_MASTER_${moduleNo}`,
        module: moduleNo,
        customer: '',
        product: '',
        cw: '',
        status: hasAnyReady ? 'GREEN' : 'NO',
        psd: '',
        ped: '',
        sheetName: 'Trim readiness status',
      });
    }
  }

  return rows;
}

/**
 * Helper to discover and score dated sheets in Trims workbook
 */
export function discoverTrimsDatedSheets(workbook: XLSX.WorkBook): {
  sheetName: string;
  parsedDate: string | null;
  score: number;
  isRecommended: boolean;
}[] {
  const today = new Date();
  const currentYear = today.getFullYear();

  const results = workbook.SheetNames.map((name) => {
    const lower = name.toLowerCase().trim();
    if (lower.includes('pivot')) {
      return { sheetName: name, parsedDate: null, score: 999999, isRecommended: false };
    }

    let parsedDate: Date | null = null;
    const dotMatch = lower.match(/(?:plan\s*(?:summary|sum)\s*)([0-9]{1,2})[._]([0-9]{1,2})/i);
    const monthWordMatch = lower.match(/(?:plan\s*(?:summary|sum)\s*)([0-9]{1,2})\s*([a-z]{3})/i);

    if (monthWordMatch) {
      const day = parseInt(monthWordMatch[1], 10);
      const monthStr = monthWordMatch[2];
      const monthNames = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'];
      const mIdx = monthNames.indexOf(monthStr);
      if (mIdx >= 0) {
        parsedDate = new Date(currentYear, mIdx, day);
      }
    } else if (dotMatch) {
      const num1 = parseInt(dotMatch[1], 10);
      const num2 = parseInt(dotMatch[2], 10);
      let day = num1;
      let month = num2;
      if (num2 > 12) {
        month = num1;
        day = num2;
      }
      parsedDate = new Date(currentYear, month - 1, day);
    }

    let diffMs = 999999999;
    if (parsedDate && !isNaN(parsedDate.getTime())) {
      diffMs = Math.abs(today.getTime() - parsedDate.getTime());
    }

    return {
      sheetName: name,
      parsedDate: parsedDate && !isNaN(parsedDate.getTime()) ? parsedDate.toISOString().split('T')[0] : null,
      score: diffMs,
      isRecommended: false,
    };
  });

  const candidates = results.filter((r) => r.parsedDate !== null);
  if (candidates.length > 0) {
    candidates.sort((a, b) => a.score - b.score);
    candidates[0].isRecommended = true;
    return candidates;
  }

  const fallback = results.filter((r) => !r.sheetName.toLowerCase().includes('pivot'));
  if (fallback.length > 0) {
    fallback[0].isRecommended = true;
  }
  return results;
}

/**
 * 3. Parse Trims Readiness file
 */
export function parseTrimsReadinessWorkbook(
  workbook: XLSX.WorkBook,
  selectedSheetName?: string
): {
  rows: TrimsPlanRow[];
  sheetUsed: string;
  availableSheets: ReturnType<typeof discoverTrimsDatedSheets>;
  totalRawRows: number;
} {
  const availableSheets = discoverTrimsDatedSheets(workbook);
  const recommended = availableSheets.find((s) => s.isRecommended)?.sheetName;
  const targetSheet = selectedSheetName || recommended || workbook.SheetNames[0];

  const rows: TrimsPlanRow[] = [];
  const seenSoli = new Set<string>();
  let totalRawCount = 0;

  // 1. Parse matrix sheet if present
  for (const s of workbook.SheetNames) {
    const lower = s.toLowerCase();
    if (lower.includes('readiness status') || lower.includes('trim readiness') || lower === 'status') {
      const matrixSheet = workbook.Sheets[s];
      if (matrixSheet) {
        const matrixRows = parseTrimReadinessMatrixSheet(matrixSheet);
        for (const mr of matrixRows) {
          if (!seenSoli.has(mr.soli)) {
            seenSoli.add(mr.soli);
            rows.push(mr);
          }
        }
      }
    }
  }

  // 2. Scan all item detail sheets
  const sheetsToScan = [targetSheet];
  for (const s of workbook.SheetNames) {
    if (!sheetsToScan.includes(s) && !s.toLowerCase().includes('pivot') && !s.toLowerCase().includes('readiness status')) {
      sheetsToScan.push(s);
    }
  }

  for (const sheetName of sheetsToScan) {
    const worksheet = workbook.Sheets[sheetName];
    if (!worksheet) continue;

    const rawTable: any[][] = XLSX.utils.sheet_to_json(worksheet, { header: 1, defval: '' });
    totalRawCount += rawTable.length;

    let headerRowIdx = 0;
    for (let i = 0; i < Math.min(10, rawTable.length); i++) {
      const r = rawTable[i];
      if (
        Array.isArray(r) &&
        r.some((cell) => {
          const str = String(cell).trim().toLowerCase();
          return str.includes('module') || str.includes('status') || str.includes('so') || str.includes('soli');
        })
      ) {
        headerRowIdx = i;
        break;
      }
    }

    const headerRow = (rawTable[headerRowIdx] || []).map((h) => String(h || '').trim());
    const headerMap: Record<string, number> = {};
    headerRow.forEach((h, idx) => {
      if (h) headerMap[h.toLowerCase()] = idx;
    });

    const getColVal = (row: any[], aliases: string[]) => {
      for (const a of aliases) {
        const idx = headerMap[a.toLowerCase()];
        if (idx !== undefined && row[idx] !== undefined) return row[idx];
      }
      return '';
    };

    for (let i = headerRowIdx + 1; i < rawTable.length; i++) {
      const row = rawTable[i];
      if (!row || row.length === 0) continue;

      const rowObj: Record<string, any> = {};
      headerRow.forEach((h, idx) => {
        if (h) rowObj[h] = row[idx];
      });

      const soli = extractRowSoLi(rowObj);
      if (!soli) continue;

      let rawStatus = String(
        getColVal(row, [
          'Status', 'Trims Status', 'Status (OK/NO)', 'Readiness', 'Allocation',
          'Trim Status', 'Allocation Status', 'Trim Readiness', 'RMW Status', 'RMW',
          'Color', 'Trim', 'Trims'
        ])
      ).trim().toUpperCase();

      if (
        rawStatus.includes('RED') ||
        rawStatus.includes('NO') ||
        rawStatus.includes('FAIL') ||
        rawStatus.includes('SHORT') ||
        rawStatus.includes('NOT') ||
        rawStatus.includes('HOLD') ||
        rawStatus.includes('DELAY')
      ) {
        rawStatus = 'NO';
      } else {
        rawStatus = 'OK';
      }

      const psd = parseExcelDate(getColVal(row, ['PSD', 'Plan Sewing Date', 'Planned Date', 'Start Date']));
      const ped = parseExcelDate(getColVal(row, ['PED', 'Plan End Date', 'Trims Date', 'Delivery Date']));
      const daysLate = Number(getColVal(row, ['Days Late', 'Late Days', 'Delay'])) || 0;

      const rawModule = String(getColVal(row, ['Module', 'Module No', 'Module#', 'Module #', 'Line', 'Line No', 'Line#'])).trim();
      const moduleNo = normalizeModuleName(rawModule);
      const customer = String(getColVal(row, ['Customer', 'Buyer'])).trim();
      const product = String(getColVal(row, ['Product', 'Style', 'Item'])).trim();
      const cw = String(getColVal(row, ['CW', 'Color'])).trim();
      const totalQty = Number(getColVal(row, ['Total QTY', 'Total Qty', 'Qty'])) || 0;

      if (!seenSoli.has(soli)) {
        seenSoli.add(soli);
        rows.push({
          soli,
          module: moduleNo || rawModule,
          customer,
          product,
          cw,
          status: rawStatus || 'OK',
          psd,
          ped,
          daysLate,
          rmComments: String(getColVal(row, ['RM Comments', 'RM Comment'])).trim(),
          merchComments: String(getColVal(row, ['Merch comments', 'Merch Comments'])).trim(),
          totalQty,
          sheetName,
        });
      }
    }
  }

  return {
    rows,
    sheetUsed: targetSheet,
    availableSheets,
    totalRawRows: totalRawCount,
  };
}

/**
 * 4. Parse Trims Material Master / SAP Issue Sheet
 */
export function parseTrimsMaterialsWorkbook(workbook: XLSX.WorkBook): {
  rows: TrimsMaterialRecord[];
  sheetUsed: string;
  totalRawRows: number;
  uniqueSoLis: number;
} {
  const sheetName = workbook.SheetNames[0] || 'Sheet1';
  const worksheet = workbook.Sheets[sheetName];
  if (!worksheet) {
    throw new Error(`Could not find sheet in Trims Materials file.`);
  }

  const rawRows: any[] = XLSX.utils.sheet_to_json(worksheet, { defval: '' });
  const rows: TrimsMaterialRecord[] = [];
  const seenSet = new Set<string>();
  const soliSet = new Set<string>();

  for (const r of rawRows) {
    // 1. Extract SO and LI
    let so = r['Sales Order'] ?? r['sales order'] ?? r['Sales order'] ?? r['SO'] ?? r['Order'];
    let li = r['Sales order item'] ?? r['Sales Order Item'] ?? r['Item'] ?? r['Line item'] ?? r['LI'];

    const so_li = normalizeSoLi(r['SO_LI'] ?? r['so_li'] ?? '', so, li);
    if (!so_li) continue;

    // 2. Extract Material Code
    const material = String(
      r['Material'] ?? r['material'] ?? r['Material Code'] ?? r['Material Number'] ?? r['Material#'] ?? ''
    ).trim();
    if (!material) continue;

    // 3. Extract Material Description
    const description = String(
      r['Material Description'] ?? r['material description'] ?? r['Description'] ?? r['Item Description'] ?? ''
    ).trim();

    // Deduplicate same material for same SO_LI
    const key = `${so_li}__${material}`;
    if (seenSet.has(key)) continue;
    seenSet.add(key);
    soliSet.add(so_li);

    rows.push({
      so_li,
      material,
      description: description || material,
    });
  }

  return {
    rows,
    sheetUsed: sheetName,
    totalRawRows: rawRows.length,
    uniqueSoLis: soliSet.size,
  };
}

