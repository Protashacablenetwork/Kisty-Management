import express from 'express';
import path from 'path';
import fs from 'fs';
import { createServer as createViteServer } from 'vite';
import { initializeApp } from 'firebase/app';
import { getFirestore, doc, getDoc, setDoc, setLogLevel } from 'firebase/firestore';

const ROOT_DIR = process.cwd();

// Silence Firestore internal verbose logs
try {
  setLogLevel('silent');
} catch {}

// Initialize Firebase for optional cloud backup
let firestoreDb: any = null;
try {
  const configPath = path.join(ROOT_DIR, 'firebase-applet-config.json');
  if (fs.existsSync(configPath)) {
    const config = JSON.parse(fs.readFileSync(configPath, 'utf8'));
    const fbApp = initializeApp(config);
    if (config.firestoreDatabaseId && config.firestoreDatabaseId.trim()) {
      firestoreDb = getFirestore(fbApp, config.firestoreDatabaseId.trim());
    } else {
      firestoreDb = getFirestore(fbApp);
    }
  }
} catch (e) {
  console.warn('[Server] Firebase init warning:', e);
}

const DATA_DIR = path.join(ROOT_DIR, 'data');
const STORE_FILE = path.join(DATA_DIR, 'somiti_store.json');

// Ensure data directory exists
if (!fs.existsSync(DATA_DIR)) {
  fs.mkdirSync(DATA_DIR, { recursive: true });
}

const CONFIG_FILE = path.join(DATA_DIR, 'google_config.json');

interface GoogleConfig {
  googleSheetUrl: string;
  googleAppsScriptUrl: string;
  updatedAt?: number;
  updatedBy?: string;
}

function readGoogleConfig(): GoogleConfig {
  try {
    if (fs.existsSync(CONFIG_FILE)) {
      const raw = fs.readFileSync(CONFIG_FILE, 'utf8');
      const parsed = JSON.parse(raw);
      return {
        googleSheetUrl: parsed.googleSheetUrl || '',
        googleAppsScriptUrl: parsed.googleAppsScriptUrl || '',
        updatedAt: parsed.updatedAt || 0,
        updatedBy: parsed.updatedBy || ''
      };
    }
  } catch {}

  // Fallback: check somiti_store.json if config file does not exist yet
  try {
    if (fs.existsSync(STORE_FILE)) {
      const storeRaw = fs.readFileSync(STORE_FILE, 'utf8');
      const storeParsed = JSON.parse(storeRaw);
      if (storeParsed.settings && (storeParsed.settings.googleSheetUrl || storeParsed.settings.googleAppsScriptUrl)) {
        const fallbackConfig: GoogleConfig = {
          googleSheetUrl: storeParsed.settings.googleSheetUrl || '',
          googleAppsScriptUrl: storeParsed.settings.googleAppsScriptUrl || '',
          updatedAt: Date.now(),
          updatedBy: 'system-migration'
        };
        // Persist to config file
        try {
          fs.writeFileSync(CONFIG_FILE, JSON.stringify(fallbackConfig, null, 2), 'utf8');
        } catch {}
        return fallbackConfig;
      }
    }
  } catch {}

  return { googleSheetUrl: '', googleAppsScriptUrl: '', updatedAt: 0, updatedBy: '' };
}

function writeGoogleConfig(config: Partial<GoogleConfig>, isExplicitAction = false): GoogleConfig {
  try {
    const current = readGoogleConfig();
    let newSheetUrl = current.googleSheetUrl;
    let newScriptUrl = current.googleAppsScriptUrl;

    if (isExplicitAction) {
      if (config.googleSheetUrl !== undefined) newSheetUrl = config.googleSheetUrl.trim();
      if (config.googleAppsScriptUrl !== undefined) newScriptUrl = config.googleAppsScriptUrl.trim();
    } else {
      if (config.googleSheetUrl && config.googleSheetUrl.trim() !== '') {
        newSheetUrl = config.googleSheetUrl.trim();
      }
      if (config.googleAppsScriptUrl && config.googleAppsScriptUrl.trim() !== '') {
        newScriptUrl = config.googleAppsScriptUrl.trim();
      }
    }

    const updated: GoogleConfig = {
      googleSheetUrl: newSheetUrl,
      googleAppsScriptUrl: newScriptUrl,
      updatedAt: config.updatedAt || Date.now(),
      updatedBy: config.updatedBy || current.updatedBy || 'admin'
    };

    fs.writeFileSync(CONFIG_FILE, JSON.stringify(updated, null, 2), 'utf8');

    // Also persist to Firestore cloud document so links survive container rebuilds & cache clears
    if (firestoreDb) {
      try {
        const configDoc = doc(firestoreDb, 'somiti_app', 'google_config');
        setDoc(configDoc, updated, { merge: true }).catch((err) => {
          console.warn('[Firestore] google_config sync warning:', err);
        });
      } catch (fsErr) {
        console.warn('[Firestore] setDoc error for google_config:', fsErr);
      }
    }

    return updated;
  } catch (err) {
    console.warn('[Server] Failed writing google_config.json:', err);
    return readGoogleConfig();
  }
}

interface SomitiStoreData {
  members: any[];
  collections: any[];
  settings: any;
  users: any[];
  bannerConfig?: any;
  savingsTransactions?: any[];
  dpsTransactions?: any[];
  cashClosings?: any[];
  deletedMemberIds?: string[];
  deletedCollectionIds?: string[];
  updatedAt: number;
}

const DEFAULT_MEMBERS: any[] = [];

const DEFAULT_COLLECTIONS: any[] = [];

const DEFAULT_STORE: SomitiStoreData = {
  members: [],
  collections: [],
  settings: {
    somitiName: 'দশ তারা সমবায় সমিতি',
    tagline: 'কিস্তি ম্যানেজমেন্ট',
    collectorName: 'মোঃ শিপন',
    phone: '01982-972228',
    address: 'টানা ব্রীজ আনন্দ বাজার, ইসলামপুর,জামালপুর',
    themeColor: 'blue',
    isDarkMode: false,
    googleSheetUrl: 'https://docs.google.com/spreadsheets/d/1A0dZ1EfdNap_CWDMgzvyimBEn6hzCv6vw_zq-b6Vjng/export?format=csv',
    googleAppsScriptUrl: 'https://script.google.com/macros/s/AKfycbyYKgD2EcV6zXeLXQC7guJSqEzj638ypb5WaDls6exgGmyF4L1SW8_u2TWJHtQK_8LTzw/exec',
    lastSyncedAt: ''
  },
  users: [
    {
      id: 'usr-admin',
      username: 'admin',
      password: 'admin812',
      name: 'ম্যানেজার (অ্যাডমিন)',
      phone: '01711223344',
      role: 'admin',
      isOnline: true,
      lastActive: new Date().toISOString(),
      createdAt: '2026-01-01'
    },
    {
      id: 'usr-collector1',
      username: 'shipon',
      password: '123456',
      name: 'মোঃ শিপন (ফিল্ড অফিসার)',
      phone: '01812345678',
      role: 'user',
      isOnline: false,
      lastActive: new Date().toISOString(),
      createdAt: '2026-01-10'
    },
    {
      id: 'usr-viewer1',
      username: 'viewer',
      password: '123456',
      name: 'সাধারণ পর্যবেক্ষক (ভিউয়ার)',
      phone: '01900000000',
      role: 'viewer',
      isOnline: false,
      lastActive: new Date().toISOString(),
      createdAt: '2026-02-01'
    }
  ],
  savingsTransactions: [],
  dpsTransactions: [],
  cashClosings: [],
  deletedMemberIds: [],
  deletedCollectionIds: [],
  updatedAt: Date.now()
};

function isOldTestRecord(m: any): boolean {
  if (!m) return true;
  const idStr = String(m?.id || '').trim();
  const nameStr = String(m?.name || '').trim();
  if (!idStr && !nameStr) return true;

  const combined = (idStr + ' ' + nameStr).toLowerCase();
  if (
    combined.includes('font-family') ||
    combined.includes('color:') ||
    combined.includes('background') ||
    combined.includes('light-dark') ||
    combined.includes('rgba(') ||
    combined.includes('border:') ||
    combined.includes('sessionstorage') ||
    combined.includes('postmessage') ||
    combined.includes('warmup') ||
    combined.includes('helvetica') ||
    combined.includes('arial') ||
    combined.includes('persists') ||
    combined.includes('reload') ||
    combined.includes('iframe') ||
    combined.includes('issue during') ||
    idStr.startsWith('//') ||
    idStr.includes(';') ||
    idStr.includes('{') ||
    idStr.includes('}') ||
    nameStr.includes(';') ||
    nameStr.includes('{') ||
    nameStr.includes('}') ||
    nameStr.startsWith('#')
  ) {
    return true;
  }

  // If row has broken standalone diacritics without consonant, skip as garbage
  if (/^[়্া-ৌঁ-ঃ]/.test(nameStr) && !idStr) return true;

  // Filter out legacy dummy demo members Mel24456...
  if (/^mel24456\d*/i.test(idStr)) return true;

  // Filter out leftover ghost demo IDs from old test sheet
  const OLD_DEMO_IDS = [
    'sel001', 'sel0003', 'sel0004', 'sel0005', 'sel0006', 'sel0007', 'sel0008', 'sel0009', 'sel0010'
  ];

  if (OLD_DEMO_IDS.includes(idStr.toLowerCase()) || nameStr === 'া্বাব') {
    return true;
  }

  // Authentic members from user's Google Sheet
  if (/^sel\d+/i.test(idStr) && nameStr.length > 0) return false;

  if (/^178971\d+$/i.test(idStr)) return true;
  if (['test_dummy', 'dummy_member'].includes(idStr.toLowerCase())) return true;
  return false;
}

function isOldTestCollectionRecord(c: any): boolean {
  if (!c) return true;
  const idStr = String(c?.id || '').trim();
  const memIdStr = String(c?.memberId || '').trim();
  const nameStr = String(c?.memberName || '').trim();
  const recStr = String(c?.receiptNo || '').trim();

  // Filter out legacy Mel244 collections
  if (memIdStr.toLowerCase().startsWith('mel244') || idStr.toLowerCase().includes('mel244') || recStr.toLowerCase().includes('mel244')) {
    return true;
  }

  // Filter out old demo members collections
  const OLD_DEMO_IDS = [
    'sel001', 'sel0003', 'sel0004', 'sel0005', 'sel0006', 'sel0007', 'sel0008', 'sel0009', 'sel0010'
  ];

  if (OLD_DEMO_IDS.includes(memIdStr.toLowerCase()) || nameStr === 'া্বাব') {
    return true;
  }

  // Valid collections
  if (memIdStr.toLowerCase().startsWith('sel')) {
    return false;
  }

  const combined = `${idStr} ${memIdStr} ${nameStr} ${recStr}`.toLowerCase();
  if (
    combined.includes('font-family') ||
    combined.includes('color:') ||
    combined.includes('light-dark') ||
    combined.includes('background') ||
    combined.includes('{') ||
    combined.includes('}') ||
    combined.includes(';') ||
    /^178971\d+$/i.test(idStr)
  ) {
    return true;
  }
  return false;
}

function isValidGoogleSheetCsv(text: string): boolean {
  if (!text || typeof text !== 'string') return false;
  const trimmed = text.trim();
  if (
    trimmed.startsWith('<') ||
    trimmed.includes('<!DOCTYPE') ||
    trimmed.includes('<html') ||
    trimmed.includes('<head>') ||
    trimmed.includes('<body') ||
    trimmed.includes('<script') ||
    trimmed.includes('<style>') ||
    trimmed.includes('warmup_start_time') ||
    trimmed.includes('font-family:') ||
    trimmed.includes('light-dark(')
  ) {
    return false;
  }
  if (!trimmed.includes(',')) return false;
  const firstLine = trimmed.split('\n')[0] || '';
  return /memberid|id|name|নাম|ফোন|phone|ঋণ|loan|ঠিকানা|address|join|taka|sl|ক্রমিক|কোড|amount|তাকা/i.test(firstLine);
}

function parseJoinDate(rawDate: string): { joinMonth: number; joinYear: number } {
  let joinMonth = 4; // May default
  let joinYear = 2026;

  if (!rawDate) return { joinMonth, joinYear };

  const normalized = rawDate.replace(/[০-৯]/g, (d) => '০১২৩৪৫৬৭৮৯'.indexOf(d).toString()).trim();
  const lower = normalized.toLowerCase();

  const isoMatch = normalized.match(/^(\d{4})-(\d{1,2})/);
  if (isoMatch) {
    const yr = parseInt(isoMatch[1], 10);
    const mo = parseInt(isoMatch[2], 10) - 1;
    if (!isNaN(yr) && yr >= 2020) joinYear = yr;
    if (!isNaN(mo) && mo >= 0 && mo <= 11) joinMonth = mo;
    return { joinMonth, joinYear };
  }

  const monthAbbrs = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'];
  for (let i = 0; i < monthAbbrs.length; i++) {
    if (lower.startsWith(monthAbbrs[i]) || lower.includes(monthAbbrs[i])) {
      joinMonth = i;
      break;
    }
  }

  const bnMonths = ['জানু', 'ফেব্রু', 'মার্চ', 'এপ্রিল', 'মে', 'জুন', 'জুলাই', 'আগস্ট', 'সেপ্টে', 'অক্টো', 'নভে', 'ডিসে'];
  for (let i = 0; i < bnMonths.length; i++) {
    if (lower.includes(bnMonths[i])) {
      joinMonth = i;
      break;
    }
  }

  const yrMatch = normalized.match(/\b(20[2-4][0-9])\b/);
  if (yrMatch) {
    joinYear = parseInt(yrMatch[1], 10);
  }

  return { joinMonth, joinYear };
}

function getApproxDateForMonthKey(monthKey: string): string {
  const match = monthKey.match(/([a-zA-Z]+|\S+)\s+(\d{4})/);
  if (match) {
    const moName = match[1].toLowerCase();
    const yr = match[2];
    const monthAbbrs = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'];
    const idx = monthAbbrs.findIndex(m => moName.startsWith(m));
    if (idx !== -1) {
      return `${yr}-${String(idx + 1).padStart(2, '0')}-01`;
    }
  }
  return '2026-06-01';
}

function normalizeGoogleSheetCsvUrl(rawUrl: string): string {
  let url = (rawUrl || '').trim();
  if (!url || url.includes('13-pQ1jv8DACdfRLnfOVrBAkCCNV3Bz5L5OllWMad2s4')) return '';

  const standardMatch = url.match(/\/spreadsheets\/d\/([a-zA-Z0-9-_]+)/);
  if (standardMatch && !url.includes('/spreadsheets/d/e/')) {
    const sheetId = standardMatch[1];
    if (!sheetId.startsWith('2PACX-')) {
      return `https://docs.google.com/spreadsheets/d/${sheetId}/export?format=csv`;
    }
  }

  if (url.includes('/spreadsheets/d/2PACX-') && !url.includes('/spreadsheets/d/e/2PACX-')) {
    url = url.replace('/spreadsheets/d/2PACX-', '/spreadsheets/d/e/2PACX-');
  }

  if (url.includes('/pub') && !url.includes('output=csv')) {
    url += (url.includes('?') ? '&' : '?') + 'output=csv';
  }

  return url;
}

function parseCSV(text: string): string[][] {
  const normalized = text.replace(/\r\n/g, '\n').replace(/\r/g, '\n');
  const lines = normalized.split('\n').map((l) => l.trim()).filter(Boolean);
  const rows: string[][] = [];

  for (const line of lines) {
    const row: string[] = [];
    let current = '';
    let inQuotes = false;
    for (let i = 0; i < line.length; i++) {
      const c = line[i];
      if (c === '"') {
        inQuotes = !inQuotes;
      } else if (c === ',' && !inQuotes) {
        row.push(current.trim());
        current = '';
      } else {
        current += c;
      }
    }
    row.push(current.trim());
    rows.push(row);
  }
  return rows;
}

const MONTH_NAMES_EN = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December'
];

function normalizeMonthKey(raw: string): string {
  if (!raw) return '';
  const normalized = String(raw).replace(/[০-৯]/g, (d) => '০১২৩৪৫৬৭৮৯'.indexOf(d).toString()).trim();
  const lower = normalized.toLowerCase();
  
  let monthIdx = -1;
  const monthAbbrs = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'];
  for (let i = 0; i < monthAbbrs.length; i++) {
    if (lower.includes(monthAbbrs[i])) {
      monthIdx = i;
      break;
    }
  }
  if (monthIdx === -1) {
    const bnMonths = ['জানু', 'ফেব্রু', 'মার্চ', 'এপ্রিল', 'মে', 'জুন', 'জুলাই', 'আগস্ট', 'সেপ্টে', 'অক্টো', 'নভে', 'ডিসে'];
    for (let i = 0; i < bnMonths.length; i++) {
      if (lower.includes(bnMonths[i])) {
        monthIdx = i;
        break;
      }
    }
  }
  
  let year = 2026;
  const yrMatch = normalized.match(/\b(20[2-4][0-9])\b/);
  if (yrMatch) {
    year = parseInt(yrMatch[1], 10);
  }
  
  if (monthIdx !== -1) {
    return `${MONTH_NAMES_EN[monthIdx]} ${year}`;
  }
  return raw.trim();
}

function parseServerGoogleSheetCsv(csvText: string): { members: any[]; collections: any[] } {
  if (!isValidGoogleSheetCsv(csvText)) {
    return { members: [], collections: [] };
  }

  const parsed = parseCSV(csvText);
  if (parsed.length === 0) {
    return { members: [], collections: [] };
  }

  const headers = parsed[0] || [];
  console.log('[Server] CSV Headers parsed:', headers);
  let startRow = 1;

  let idIdx = headers.findIndex((h) => /memberid|id|আইডি|কোড|ক্রমিক|sl|sel/i.test(h));
  let nameIdx = headers.findIndex((h) => /name|নাম|গ্রাহক|সদস্য|ব্যক্তি/i.test(h));
  let phoneIdx = headers.findIndex((h) => /phone|মোবাইল|ফোন|মোবাইল নং|contact/i.test(h));
  let addressIdx = headers.findIndex((h) => /address|ঠিকানা|গ্রাম|এলাকা|স্থান/i.test(h));
  let joinIdx = headers.findIndex((h) => /join|তারিখ|মাস|ভর্তি|গ্রহন|সময়/i.test(h));
  let takaIdx = headers.findIndex((h) => /loan|taka|টাকা|পরিমাণ|ঋণ|মূলধন|এমাউন্ট/i.test(h));
  let photoIdx = headers.findIndex((h) => /photo|ছবি|পিকচার|image|img/i.test(h));

  if (nameIdx === -1 && parsed.length > 0) {
    const firstRow = parsed[0];
    if (firstRow && firstRow.some((cell) => /[ক-হঅ-ঔা-ৌংঃঁ]/i.test(cell) || /sel|m-/i.test(cell))) {
      startRow = 0;
      nameIdx = 1;
      idIdx = 0;
      takaIdx = 2;
    } else {
      nameIdx = 1;
      idIdx = 0;
    }
  }

  const monthCols: { index: number; headerName: string }[] = [];
  for (let i = 0; i < headers.length; i++) {
    const h = headers[i].trim();
    if (/\b20[2-4][0-9]\b/.test(h) || /january|february|march|april|may|june|july|august|september|october|november|december|জানুয়ারি|ফেব্রুয়ারি|মার্চ|এপ্রিল|মে|জুন|জুলাই|আগস্ট|সেপ্টেম্বর|অক্টোবর|নভেম্বর|ডিসেম্বর/i.test(h)) {
      monthCols.push({ index: i, headerName: normalizeMonthKey(h) });
    }
  }

  const members: any[] = [];
  const collections: any[] = [];

  for (let r = startRow; r < parsed.length; r++) {
    const row = parsed[r];
    if (!row || row.length === 0) continue;

    const rawId = (idIdx !== -1 && row[idIdx]) ? row[idIdx].trim() : (row[0] || `Sel${String(r).padStart(4, '0')}`);
    let name = (nameIdx !== -1 && row[nameIdx]) ? row[nameIdx].trim() : '';
    if (!name && row.length > 1) {
      name = row[1] || row[0] || '';
    }
    if (!name && !rawId) continue;
    if (!name && rawId) {
      name = `সদস্য ${rawId}`;
    }
    if (isOldTestRecord({ id: rawId, name })) continue;

    let phone = (phoneIdx !== -1 && row[phoneIdx]) ? row[phoneIdx].trim() : (row.find(c => /^(01[3-9]\d{8}|1[3-9]\d{8})$/.test(c)) || '');
    if (/^1[3-9]\d{8}$/.test(phone)) {
      phone = '0' + phone;
    }
    const address = (addressIdx !== -1 && row[addressIdx]) ? row[addressIdx].trim() : '';
    const rawJoin = (joinIdx !== -1 && row[joinIdx]) ? row[joinIdx].trim() : 'May 2026';
    const { joinMonth, joinYear } = parseJoinDate(rawJoin);

    let taka = 0;
    if (takaIdx !== -1 && row[takaIdx]) {
      const normalizedTaka = String(row[takaIdx]).replace(/[০-৯]/g, (d) => '০১২৩৪৫৬৭৮৯'.indexOf(d).toString());
      const parsedTaka = parseInt(normalizedTaka.replace(/[^0-9]/g, ''), 10);
      if (!isNaN(parsedTaka) && parsedTaka > 0) taka = parsedTaka;
    } else {
      const numCell = row.find(c => {
        const normalized = String(c).replace(/[০-৯]/g, (d) => '০১২৩৪৫৬৭৮৯'.indexOf(d).toString());
        const n = parseInt(normalized.replace(/[^0-9]/g, ''), 10);
        return !isNaN(n) && n >= 5000;
      });
      if (numCell) {
        const normalized = String(numCell).replace(/[০-৯]/g, (d) => '০১২৩৪৫৬৭৮৯'.indexOf(d).toString());
        const parsedTaka = parseInt(normalized.replace(/[^0-9]/g, ''), 10);
        if (!isNaN(parsedTaka) && parsedTaka > 0) taka = parsedTaka;
      }
    }

    const photo = (photoIdx !== -1 && row[photoIdx]) ? row[photoIdx].trim() : '';

    const months: Record<string, number | null> = {};

    monthCols.forEach(({ index, headerName }) => {
      const rawVal = row[index];
      if (rawVal && rawVal.trim()) {
        const normalizedVal = String(rawVal).replace(/[০-৯]/g, (d) => '০১২৩৪৫৬৭৮৯'.indexOf(d).toString());
        const num = parseInt(normalizedVal.replace(/[^0-9]/g, ''), 10);
        if (!isNaN(num) && num > 0) {
          months[headerName] = (months[headerName] || 0) + num;


        }
      }
    });

    const nextMonthDate = new Date(joinYear, joinMonth + 1, 1);
    const startMonth = nextMonthDate.getMonth();
    const startYear = nextMonthDate.getFullYear();

    members.push({
      id: rawId,
      name,
      phone,
      address,
      joinMonth,
      joinYear,
      startMonth,
      startYear,
      joinDate: rawJoin,
      taka,
      profitRate: 0.20,
      tenureMonths: 10,
      photo: photo || undefined,
      months,
      notes: 'গুগল স্প্রেডশিট সদস্য'
    });
  }

  return sanitizeMembersAndCollections(members, collections);
}

function sanitizeMembersAndCollections(members: any[], collections: any[]): { members: any[]; collections: any[] } {
  const seenMemberIds = new Set<string>();
  const uniqueMembers: any[] = [];
  (members || []).forEach((m, idx) => {
    if (!m) return;
    let id = m.id !== undefined && m.id !== null && String(m.id).trim() !== '' ? String(m.id).trim() : `Sel${String(idx + 1).padStart(4, '0')}`;
    let uniqueId = id;
    let counter = 1;
    while (seenMemberIds.has(uniqueId)) {
      uniqueId = `${id}_${counter}`;
      counter++;
    }
    seenMemberIds.add(uniqueId);
    uniqueMembers.push({ ...m, id: uniqueId });
  });

  const seenCollectionIds = new Set<string>();
  const uniqueCollections: any[] = [];
  (collections || []).forEach((c, idx) => {
    if (!c) return;
    let id = c.id && String(c.id).trim() !== '' ? String(c.id).trim() : `col-${c.memberId || idx}-${idx}`;
    let uniqueId = id;
    let counter = 1;
    while (seenCollectionIds.has(uniqueId)) {
      uniqueId = `${id}_${counter}`;
      counter++;
    }
    seenCollectionIds.add(uniqueId);
    uniqueCollections.push({ ...c, id: uniqueId });
  });

  return { members: uniqueMembers, collections: uniqueCollections };
}

function readStore(): SomitiStoreData {
  try {
    if (fs.existsSync(STORE_FILE)) {
      const raw = fs.readFileSync(STORE_FILE, 'utf8');
      const data = JSON.parse(raw);
      const delMemberSet = new Set((data.deletedMemberIds || []).map((id: any) => String(id).toLowerCase().trim().replace(/^#/, '')));
      const delColSet = new Set((data.deletedCollectionIds || []).map((id: any) => String(id).toLowerCase().trim().replace(/^#/, '')));

      let rawMembers = Array.isArray(data.members) ? data.members : DEFAULT_STORE.members;
      let rawCollections = Array.isArray(data.collections) ? data.collections : DEFAULT_STORE.collections;

      // Filter out deleted members and old dummy test records
      rawMembers = rawMembers.filter((m: any) => {
        const mId = String(m.id || '').toLowerCase().trim().replace(/^#/, '');
        const mName = String(m.name || '').toLowerCase().trim();
        if (delMemberSet.has(mId) || (mName && delMemberSet.has(mName))) return false;
        if (isOldTestRecord(m)) return false;
        return true;
      });

      rawCollections = rawCollections.filter((c: any) => {
        const cId = String(c.id || '').toLowerCase().trim().replace(/^#/, '');
        const cRec = String(c.receiptNo || '').toLowerCase().trim().replace(/^#/, '');
        const cMemId = String(c.memberId || '').toLowerCase().trim().replace(/^#/, '');
        const cMemName = String(c.memberName || '').toLowerCase().trim();
        if (delColSet.has(cId) || (cRec && delColSet.has(cRec))) return false;
        if (delMemberSet.has(cMemId) || (cMemName && delMemberSet.has(cMemName))) return false;
        if (isOldTestCollectionRecord(c)) return false;
        return true;
      });

      const loadedSettings = { ...(data.settings || DEFAULT_STORE.settings), isDarkMode: false };
      const gConfig = readGoogleConfig();
      if (gConfig.googleSheetUrl) {
        loadedSettings.googleSheetUrl = gConfig.googleSheetUrl;
      }
      if (gConfig.googleAppsScriptUrl) {
        loadedSettings.googleAppsScriptUrl = gConfig.googleAppsScriptUrl;
      }
      if (loadedSettings) {
        if (loadedSettings.googleSheetUrl === undefined) {
          loadedSettings.googleSheetUrl = gConfig.googleSheetUrl || '';
        }
        if (loadedSettings.googleAppsScriptUrl === undefined) {
          loadedSettings.googleAppsScriptUrl = gConfig.googleAppsScriptUrl || '';
        }
        if (!loadedSettings.address || loadedSettings.address.includes('দত্তপাড়া')) {
          loadedSettings.address = 'টানা ব্রীজ আনন্দ বাজার, ইসলামপুর,জামালপুর';
        }
        if (!loadedSettings.phone || loadedSettings.phone.includes('০১৯০৬')) {
          loadedSettings.phone = '01982-972228';
        }
      }

      const sanitized = sanitizeMembersAndCollections(rawMembers, rawCollections);

      return {
        members: sanitized.members,
        collections: sanitized.collections,
        settings: loadedSettings,
        users: Array.isArray(data.users) && data.users.length > 0 ? data.users : DEFAULT_STORE.users,
        bannerConfig: data.bannerConfig || undefined,
        savingsTransactions: Array.isArray(data.savingsTransactions) ? data.savingsTransactions : DEFAULT_STORE.savingsTransactions,
        dpsTransactions: Array.isArray(data.dpsTransactions) ? data.dpsTransactions : DEFAULT_STORE.dpsTransactions,
        cashClosings: Array.isArray(data.cashClosings) ? data.cashClosings : DEFAULT_STORE.cashClosings,
        deletedMemberIds: Array.from(delMemberSet) as string[],
        deletedCollectionIds: Array.from(delColSet) as string[],
        updatedAt: typeof data.updatedAt === 'number' ? data.updatedAt : Date.now()
      };
    }
  } catch (err) {
    console.error('[Server] Failed reading somiti_store.json:', err);
  }
  return { ...DEFAULT_STORE, updatedAt: Date.now() };
}

function writeStore(data: Partial<SomitiStoreData>): SomitiStoreData {
  const current = readStore();

  const mergedDelMembers = Array.from(new Set([
    ...(current.deletedMemberIds || []),
    ...(data.deletedMemberIds || []).map(String)
  ]));
  const mergedDelCollections = Array.from(new Set([
    ...(current.deletedCollectionIds || []),
    ...(data.deletedCollectionIds || []).map(String)
  ]));

  const delMemberSet = new Set(mergedDelMembers.map((id) => String(id).toLowerCase().trim().replace(/^#/, '')));
  const delColSet = new Set(mergedDelCollections.map((id) => String(id).toLowerCase().trim().replace(/^#/, '')));

  const rawMembers = Array.isArray(data.members) ? data.members : current.members;
  const rawCollections = Array.isArray(data.collections) ? data.collections : current.collections;

  const cleanMembers = rawMembers.filter((m: any) => {
    const mId = String(m.id || '').toLowerCase().trim().replace(/^#/, '');
    const mName = String(m.name || '').toLowerCase().trim();
    if (delMemberSet.has(mId) || (mName && delMemberSet.has(mName))) return false;
    if (isOldTestRecord(m)) return false;
    return true;
  });

  const cleanCollections = rawCollections.filter((c: any) => {
    const cId = String(c.id || '').toLowerCase().trim().replace(/^#/, '');
    const cRec = String(c.receiptNo || '').toLowerCase().trim().replace(/^#/, '');
    const cMemId = String(c.memberId || '').toLowerCase().trim().replace(/^#/, '');
    const cMemName = String(c.memberName || '').toLowerCase().trim();
    if (delColSet.has(cId) || (cRec && delColSet.has(cRec))) return false;
    if (delMemberSet.has(cMemId) || (cMemName && delMemberSet.has(cMemName))) return false;
    if (isOldTestCollectionRecord(c)) return false;
    return true;
  });

  const isExplicitConfigUpdate = Boolean((data as any).explicitConfigUpdate);
  const gConfig = readGoogleConfig();

  let updatedSettings = data.settings ? { ...current.settings, ...data.settings, isDarkMode: false } : { ...current.settings, isDarkMode: false };

  // CRITICAL RULE: Unless explicitConfigUpdate is explicitly requested by Admin, NEVER erase saved URLs
  if (!isExplicitConfigUpdate) {
    if (gConfig.googleSheetUrl && (!updatedSettings.googleSheetUrl || updatedSettings.googleSheetUrl.trim() === '')) {
      updatedSettings.googleSheetUrl = gConfig.googleSheetUrl;
    }
    if (gConfig.googleAppsScriptUrl && (!updatedSettings.googleAppsScriptUrl || updatedSettings.googleAppsScriptUrl.trim() === '')) {
      updatedSettings.googleAppsScriptUrl = gConfig.googleAppsScriptUrl;
    }
  }

  if (data.settings) {
    const sheetVal = data.settings.googleSheetUrl !== undefined ? String(data.settings.googleSheetUrl).trim() : undefined;
    const scriptVal = data.settings.googleAppsScriptUrl !== undefined ? String(data.settings.googleAppsScriptUrl).trim() : undefined;

    if (isExplicitConfigUpdate) {
      writeGoogleConfig({
        googleSheetUrl: sheetVal !== undefined ? sheetVal : current.settings.googleSheetUrl,
        googleAppsScriptUrl: scriptVal !== undefined ? scriptVal : current.settings.googleAppsScriptUrl
      }, true);
    } else {
      // Non-explicit background sync: only update if new non-empty string provided
      if ((sheetVal && sheetVal !== '') || (scriptVal && scriptVal !== '')) {
        writeGoogleConfig({
          googleSheetUrl: sheetVal && sheetVal !== '' ? sheetVal : undefined,
          googleAppsScriptUrl: scriptVal && scriptVal !== '' ? scriptVal : undefined
        }, false);
      }
    }
  }

  const updated: SomitiStoreData = {
    members: cleanMembers,
    collections: cleanCollections,
    settings: updatedSettings,
    users: Array.isArray(data.users) && data.users.length > 0 ? data.users : current.users,
    bannerConfig: data.bannerConfig !== undefined ? data.bannerConfig : current.bannerConfig,
    savingsTransactions: Array.isArray(data.savingsTransactions) ? data.savingsTransactions : (current.savingsTransactions || []),
    dpsTransactions: Array.isArray(data.dpsTransactions) ? data.dpsTransactions : (current.dpsTransactions || []),
    cashClosings: Array.isArray(data.cashClosings) ? data.cashClosings : (current.cashClosings || []),
    deletedMemberIds: mergedDelMembers,
    deletedCollectionIds: mergedDelCollections,
    updatedAt: Date.now()
  };

  try {
    fs.writeFileSync(STORE_FILE, JSON.stringify(updated, null, 2), 'utf8');
  } catch (err) {
    console.error('[Server] Failed writing somiti_store.json:', err);
  }

  // Attempt background sync to Firestore if configured
  if (firestoreDb) {
    try {
      const somitiDoc = doc(firestoreDb, 'somiti_app', 'main_data');
      setDoc(
        somitiDoc,
        {
          members: updated.members,
          collections: updated.collections,
          settings: updated.settings,
          users: updated.users,
          deletedMemberIds: updated.deletedMemberIds,
          deletedCollectionIds: updated.deletedCollectionIds,
          updatedAt: new Date(updated.updatedAt).toISOString()
        },
        { merge: true }
      ).catch(() => {
        // Non-blocking quota handling
      });
    } catch {}
  }

  return updated;
}

// Initial bootstrap from Firestore if store file does not exist yet
async function bootstrapStore() {
  if (!fs.existsSync(STORE_FILE) && firestoreDb) {
    try {
      console.log('[Server] Checking Firestore for initial seed data...');
      const somitiDoc = doc(firestoreDb, 'somiti_app', 'main_data');
      const snap = await getDoc(somitiDoc);
      if (snap.exists()) {
        const fsData = snap.data();
        const delMemberSet = new Set((fsData.deletedMemberIds || []).map(String));
        const delColSet = new Set((fsData.deletedCollectionIds || []).map(String));

        const rawMembers = Array.isArray(fsData.members) ? fsData.members : DEFAULT_STORE.members;
        const rawCollections = Array.isArray(fsData.collections) ? fsData.collections : DEFAULT_STORE.collections;

        const initialStore: SomitiStoreData = {
          members: rawMembers.filter((m: any) => !delMemberSet.has(String(m.id))),
          collections: rawCollections.filter((c: any) => !delColSet.has(String(c.id)) && !delMemberSet.has(String(c.memberId))),
          settings: fsData.settings || DEFAULT_STORE.settings,
          users: Array.isArray(fsData.users) ? fsData.users : DEFAULT_STORE.users,
          deletedMemberIds: Array.from(delMemberSet) as string[],
          deletedCollectionIds: Array.from(delColSet) as string[],
          updatedAt: fsData.updatedAt ? new Date(fsData.updatedAt).getTime() : Date.now()
        };
        fs.writeFileSync(STORE_FILE, JSON.stringify(initialStore, null, 2), 'utf8');
        console.log('[Server] Successfully bootstrapped store from Firestore data.');
        return;
      }
    } catch (e) {
      console.warn('[Server] Firestore bootstrap skipped:', e);
    }
    // Fallback write default store
    fs.writeFileSync(STORE_FILE, JSON.stringify(DEFAULT_STORE, null, 2), 'utf8');
  }
}

async function syncGoogleSheetOnServer(rawUrl?: string): Promise<SomitiStoreData> {
  const current = readStore();
  const targetUrl = normalizeGoogleSheetCsvUrl(rawUrl !== undefined ? rawUrl : current.settings.googleSheetUrl);
  if (!targetUrl) {
    return current;
  }
  try {
    console.log('[Server] Fetching Google Sheet CSV from:', targetUrl);
    const response = await fetch(targetUrl, {
      headers: {
        'Accept': 'text/csv, text/plain, */*',
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64)'
      },
      redirect: 'follow'
    });

    if (response.ok) {
      const csvText = await response.text();
      const parsed = parseServerGoogleSheetCsv(csvText);
      if (parsed.members.length > 0) {
        console.log(`[Server] Parsed ${parsed.members.length} members from Google Sheet CSV.`);
        const current = readStore();
        const delMemberSet = new Set((current.deletedMemberIds || []).map((id: any) => String(id).toLowerCase().trim().replace(/^#/, '')));
        const delColSet = new Set((current.deletedCollectionIds || []).map((id: any) => String(id).toLowerCase().trim().replace(/^#/, '')));

        const sheetMemMap = new Map<string, any>();
        parsed.members.forEach((sm) => {
          sheetMemMap.set(String(sm.id).toLowerCase().trim().replace(/^#/, ''), sm);
        });

        // Merge with existing members
        const mergedMembers: any[] = [];
        parsed.members.forEach((sm) => {
          const smId = String(sm.id || '').toLowerCase().trim().replace(/^#/, '');
          const smName = String(sm.name || '').toLowerCase().trim();
          if (delMemberSet.has(smId) || (smName && delMemberSet.has(smName))) return;

          const existing = current.members.find(
            (m) => String(m.id).toLowerCase().trim().replace(/^#/, '') === smId || String(m.name || '').toLowerCase().trim() === smName
          );
          const combinedMonths: Record<string, number | null> = { ...(sm.months || {}) };
          if (existing?.months) {
            Object.entries(existing.months).forEach(([mKey, mVal]) => {
              if (combinedMonths[mKey] === undefined || combinedMonths[mKey] === null) {
                combinedMonths[mKey] = mVal as number | null;
              }
            });
          }
          mergedMembers.push({
            ...sm,
            photo: sm.photo || existing?.photo,
            months: combinedMonths
          });
        });

        // Add any newly created non-test members that are not in sheet yet
        current.members.forEach((m) => {
          const mId = String(m.id || '').toLowerCase().trim().replace(/^#/, '');
          const mName = String(m.name || '').toLowerCase().trim();
          if (!delMemberSet.has(mId) && (!mName || !delMemberSet.has(mName)) && !isOldTestRecord(m)) {
            const inSheet = sheetMemMap.has(mId) || mergedMembers.some((sm) => String(sm.name || '').toLowerCase().trim() === mName);
            if (!inSheet) {
              mergedMembers.push(m);
            }
          }
        });

        const mergedCols = (parsed.collections || []).filter((c: any) => {
          const cId = String(c.id || '').toLowerCase().trim().replace(/^#/, '');
          const cRec = String(c.receiptNo || '').toLowerCase().trim().replace(/^#/, '');
          const cMemId = String(c.memberId || '').toLowerCase().trim().replace(/^#/, '');
          if (delColSet.has(cId) || (cRec && delColSet.has(cRec)) || delMemberSet.has(cMemId)) return false;
          return true;
        });

        const parsedColKeys = new Set(mergedCols.map((c) => String(c.receiptNo || c.id).toLowerCase().trim().replace(/^#/, '')));
        (current.collections || []).forEach((c) => {
          const cId = String(c.id || '').toLowerCase().trim().replace(/^#/, '');
          const cRec = String(c.receiptNo || '').toLowerCase().trim().replace(/^#/, '');
          const cMemId = String(c.memberId || '').toLowerCase().trim().replace(/^#/, '');
          if (!delColSet.has(cId) && (!cRec || !delColSet.has(cRec)) && !delMemberSet.has(cMemId) && !isOldTestCollectionRecord(c) && !parsedColKeys.has(cRec) && !parsedColKeys.has(cId)) {
            mergedCols.push(c);
          }
        });

        const updated = writeStore({
          members: mergedMembers,
          collections: mergedCols
        });
        return updated;
      }
    }
  } catch (err) {
    console.warn('[Server] Sync Google Sheet warning:', err);
  }
  return readStore();
}

async function startServer() {
  const app = express();
  const PORT = process.env.PORT ? parseInt(process.env.PORT, 10) : 3000;

  app.use(express.json({ limit: '15mb' }));

  // 1. Health check - responds immediately for Cloud Run container healthchecks
  app.get('/api/health', (_req, res) => {
    res.json({ status: 'ok', serverTime: Date.now() });
  });

  // 2. Get Somiti Data (used by all clients)
  app.get('/api/somiti', (_req, res) => {
    const data = readStore();
    res.json(data);
  });

  // 3. Version / Timestamp check for fast polling across clients
  app.get('/api/somiti/version', (_req, res) => {
    const data = readStore();
    res.json({ updatedAt: data.updatedAt });
  });

  // 4. Save Somiti Data (instant update across all clients)
  app.post('/api/somiti', (req, res) => {
    const {
      members,
      collections,
      settings,
      users,
      bannerConfig,
      savingsTransactions,
      dpsTransactions,
      cashClosings,
      deletedMemberIds,
      deletedCollectionIds
    } = req.body;
    console.log('[API] /api/somiti received settings:', settings);
    if (
      !members &&
      !collections &&
      !settings &&
      !users &&
      !savingsTransactions &&
      !dpsTransactions &&
      !cashClosings &&
      !deletedMemberIds &&
      !deletedCollectionIds
    ) {
      res.status(400).json({ error: 'No data provided' });
      return;
    }
    const updated = writeStore({
      members,
      collections,
      settings,
      users,
      bannerConfig,
      savingsTransactions,
      dpsTransactions,
      cashClosings,
      deletedMemberIds,
      deletedCollectionIds
    });
    res.json({ success: true, updatedAt: updated.updatedAt });
  });

  // 5. Atomic Delete Member Endpoint
  app.delete('/api/somiti/members/:id', (req, res) => {
    const memberId = String(req.params.id);
    const { memberName } = req.body || req.query || {};
    const current = readStore();
    const newDelMembers = [
      ...(current.deletedMemberIds || []),
      memberId,
      ...(memberName ? [String(memberName)] : [])
    ];
    const updated = writeStore({
      members: current.members.filter((m: any) => String(m.id) !== memberId && (!memberName || String(m.name) !== String(memberName))),
      collections: current.collections.filter((c: any) => String(c.memberId) !== memberId && (!memberName || String(c.memberName) !== String(memberName))),
      deletedMemberIds: newDelMembers
    });
    res.json({ success: true, updatedAt: updated.updatedAt, data: updated });
  });

  // 6. Atomic Delete Collection Endpoint
  app.delete('/api/somiti/collections/:id', (req, res) => {
    const collectionId = String(req.params.id);
    const { updatedMembers, receiptNo } = req.body || req.query || {};
    const current = readStore();
    const newDelCols = [
      ...(current.deletedCollectionIds || []),
      collectionId,
      ...(receiptNo ? [String(receiptNo)] : [])
    ];
    const updated = writeStore({
      members: Array.isArray(updatedMembers) ? updatedMembers : current.members,
      collections: current.collections.filter((c: any) => String(c.id) !== collectionId && String(c.receiptNo) !== collectionId && (!receiptNo || String(c.receiptNo) !== String(receiptNo))),
      deletedCollectionIds: newDelCols
    });
    res.json({ success: true, updatedAt: updated.updatedAt, data: updated });
  });

  // 7. Atomic Delete User Endpoint
  app.delete('/api/somiti/users/:id', (req, res) => {
    const userId = String(req.params.id);
    const current = readStore();
    const updated = writeStore({
      users: current.users.filter((u: any) => String(u.id) !== userId)
    });
    res.json({ success: true, updatedAt: updated.updatedAt, data: updated });
  });

  // 8. Reset Somiti Data
  app.post('/api/somiti/reset', (_req, res) => {
    const resetData = { ...DEFAULT_STORE, updatedAt: Date.now() };
    fs.writeFileSync(STORE_FILE, JSON.stringify(resetData, null, 2), 'utf8');
    res.json({ success: true, updatedAt: resetData.updatedAt });
  });

  // 9. Google Sheet CSV Proxy - solves client-side browser CORS completely
  app.get('/api/google-sheet/csv', async (req, res) => {
    try {
      const rawUrl = (req.query.url as string) || readStore().settings.googleSheetUrl;
      if (!rawUrl) {
        return res.status(400).json({ error: 'No Google Sheet URL configured' });
      }
      const csvUrl = normalizeGoogleSheetCsvUrl(rawUrl);
      const response = await fetch(csvUrl, {
        headers: {
          'Accept': 'text/csv, text/plain, */*',
          'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64)'
        },
        redirect: 'follow'
      });

      if (!response.ok) {
        return res.status(response.status).json({ error: `Google Sheets responded with ${response.statusText}` });
      }

      const csvText = await response.text();
      if (!isValidGoogleSheetCsv(csvText)) {
        return res.status(422).json({ error: 'Received invalid Google Sheet CSV format or HTML page' });
      }
      res.setHeader('Content-Type', 'text/plain; charset=utf-8');
      res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
      res.send(csvText);
    } catch (err: any) {
      console.warn('[Server] Google Sheet CSV proxy error:', err);
      res.status(500).json({ error: err.message || String(err) });
    }
  });

  // 10. Direct Sync with Google Sheet CSV
  app.all('/api/google-sheet/sync', async (req, res) => {
    try {
      const targetUrl = (req.query.url as string) || (req.body && req.body.url) || readStore().settings.googleSheetUrl;
      if (!targetUrl) {
        return res.status(400).json({ error: 'গুগল শিট লিংক কনফিগার করা হয়নি।' });
      }
      const synced = await syncGoogleSheetOnServer(targetUrl);
      res.json({
        success: true,
        memberCount: synced.members.length,
        collectionCount: synced.collections.length,
        data: synced
      });
    } catch (err: any) {
      res.status(500).json({ error: err.message || String(err) });
    }
  });

  // 11. Google Apps Script Proxy - solves client-side browser CORS for Apps Script Web App
  app.all('/api/apps-script/proxy', async (req, res) => {
    try {
      const currentStore = readStore();
      const scriptUrl =
        (req.query.url as string) ||
        (req.body && req.body.url) ||
        currentStore.settings.googleAppsScriptUrl;
      if (!scriptUrl || !scriptUrl.startsWith('http')) {
        return res.status(400).json({ error: 'গুগল অ্যাপস স্ক্রিপ্ট লিংক কনফিগার করা নেই' });
      }

      if (req.method === 'GET') {
        const params = new URLSearchParams();
        Object.entries(req.query).forEach(([k, v]) => {
          if (k !== 'url' && v !== undefined) params.set(k, String(v));
        });
        const targetUrl = scriptUrl + (scriptUrl.includes('?') ? '&' : '?') + params.toString();

        const response = await fetch(targetUrl, {
          headers: {
            'Accept': 'application/json, text/plain, */*',
            'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64)'
          },
          redirect: 'follow'
        });

        const text = await response.text();
        res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
        try {
          const json = JSON.parse(text);
          return res.json(json);
        } catch {
          res.setHeader('Content-Type', 'text/plain; charset=utf-8');
          return res.send(text);
        }
      } else {
        const postPayload = { ...(req.body || {}) };
        delete (postPayload as any).url;
        const response = await fetch(scriptUrl, {
          method: 'POST',
          headers: {
            'Content-Type': 'text/plain;charset=utf-8',
            'User-Agent': 'Mozilla/5.0'
          },
          body: JSON.stringify(postPayload),
          redirect: 'follow'
        });
        const text = await response.text();
        try {
          const json = JSON.parse(text);
          return res.json(json);
        } catch {
          return res.send(text);
        }
      }
    } catch (err: any) {
      console.warn('[Server] Google Apps Script proxy error:', err);
      res.status(500).json({ error: err.message || String(err) });
    }
  });

  // 12. Admin Google Config: Get permanently saved Google Sheet & Apps Script URLs
  app.get('/api/admin/google-config', async (_req, res) => {
    let config = readGoogleConfig();
    // If not found on local disk, check Firestore cloud backup
    if (!config.googleSheetUrl && !config.googleAppsScriptUrl && firestoreDb) {
      try {
        const configDoc = doc(firestoreDb, 'somiti_app', 'google_config');
        const snap = await getDoc(configDoc);
        if (snap.exists()) {
          const fsData = snap.data();
          if (fsData && (fsData.googleSheetUrl || fsData.googleAppsScriptUrl)) {
            config = writeGoogleConfig({
              googleSheetUrl: fsData.googleSheetUrl || '',
              googleAppsScriptUrl: fsData.googleAppsScriptUrl || '',
              updatedAt: fsData.updatedAt || Date.now(),
              updatedBy: fsData.updatedBy || 'firestore-cloud'
            }, true);
          }
        }
      } catch (err) {
        console.warn('[Server] Cloud config lookup warning:', err);
      }
    }

    res.json({
      success: true,
      googleSheetUrl: config.googleSheetUrl,
      googleAppsScriptUrl: config.googleAppsScriptUrl,
      updatedAt: config.updatedAt,
      updatedBy: config.updatedBy,
      hasSheetUrl: Boolean(config.googleSheetUrl),
      hasScriptUrl: Boolean(config.googleAppsScriptUrl)
    });
  });

  // 13. Admin Google Config: Permanently Save/Update URLs
  app.post('/api/admin/google-config', (req, res) => {
    const { googleSheetUrl, googleAppsScriptUrl, updatedBy = 'admin' } = req.body || {};
    const current = readGoogleConfig();

    const newSheetUrl = googleSheetUrl !== undefined ? String(googleSheetUrl).trim() : current.googleSheetUrl;
    const newScriptUrl = googleAppsScriptUrl !== undefined ? String(googleAppsScriptUrl).trim() : current.googleAppsScriptUrl;

    const savedConfig = writeGoogleConfig({
      googleSheetUrl: newSheetUrl,
      googleAppsScriptUrl: newScriptUrl,
      updatedAt: Date.now(),
      updatedBy
    }, true);

    // Sync into somiti store settings as explicit config update
    writeStore({
      settings: {
        googleSheetUrl: savedConfig.googleSheetUrl,
        googleAppsScriptUrl: savedConfig.googleAppsScriptUrl
      },
      explicitConfigUpdate: true
    } as any);

    console.log('[Server] Admin permanently saved Google Config:', savedConfig);

    res.json({
      success: true,
      message: 'গুগল স্প্রেডশিট ও অ্যাপস স্ক্রিপ্ট লিংক সার্ভারে স্থায়ীভাবে সংরক্ষিত হয়েছে।',
      config: savedConfig
    });
  });

  // 14. Admin Google Config: Explicitly Delete URL(s)
  app.delete('/api/admin/google-config', (req, res) => {
    const target = (req.query.target as string) || (req.body && req.body.target) || 'all';
    const current = readGoogleConfig();

    let newSheetUrl = current.googleSheetUrl;
    let newScriptUrl = current.googleAppsScriptUrl;

    if (target === 'sheet' || target === 'all') {
      newSheetUrl = '';
    }
    if (target === 'script' || target === 'all') {
      newScriptUrl = '';
    }

    const savedConfig = writeGoogleConfig({
      googleSheetUrl: newSheetUrl,
      googleAppsScriptUrl: newScriptUrl,
      updatedAt: Date.now(),
      updatedBy: 'admin'
    }, true);

    // Sync into somiti store settings as explicit config update
    writeStore({
      settings: {
        googleSheetUrl: savedConfig.googleSheetUrl,
        googleAppsScriptUrl: savedConfig.googleAppsScriptUrl
      },
      explicitConfigUpdate: true
    } as any);

    console.log('[Server] Admin deleted Google Config target:', target);

    res.json({
      success: true,
      message: `সার্ভার থেকে ${target === 'sheet' ? 'গুগল স্প্রেডশিট লিংক' : target === 'script' ? 'Apps Script URL' : 'সকল গুগল লিংক'} মুছে ফেলা হয়েছে।`,
      config: savedConfig
    });
  });

  // Vite middleware in dev, static files in prod
  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: process.env.DISABLE_HMR === 'true' ? false : undefined,
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(ROOT_DIR, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`[Server] Somiti Management Server running on port ${PORT}`);
    // Non-blocking bootstrap of store in background, then sync from Google Sheet
    // bootstrapStore().then(() => {
    //   return syncGoogleSheetOnServer();
    // }).catch((err) => {
    //   console.warn('[Server] Initial bootstrap warning:', err);
    // });

    // Periodic sync from Google Sheet every 25s so direct entries in Google Sheet show up in the app
    setInterval(async () => {
      try {
        await syncGoogleSheetOnServer();
      } catch (err) {
        console.warn('[Server] Periodic sheet sync warning:', err);
      }
    }, 25000);
  });
}

startServer();
