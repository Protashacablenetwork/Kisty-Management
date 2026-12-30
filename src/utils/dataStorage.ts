import {
  Member,
  CollectionRecord,
  SystemSettings,
  AppUser,
  BannerConfig,
  SavingsTransaction,
  DpsTransaction,
  CashClosingRecord
} from '../types';
import {
  INITIAL_MEMBERS,
  INITIAL_COLLECTIONS,
  INITIAL_SETTINGS,
  INITIAL_SAVINGS_TRANSACTIONS,
  INITIAL_DPS_TRANSACTIONS,
  INITIAL_CASH_CLOSINGS
} from '../data/initialData';
import {
  fetchFromGoogleSheet,
  postDeleteMemberToGoogleSheet,
  exportAllDataToGoogleSheet,
  DEFAULT_SHEET_CSV_URL,
  DEFAULT_APPS_SCRIPT_URL
} from './googleSheetSync';
import { db } from '../firebase';
import { doc, getDoc, setDoc } from 'firebase/firestore';

export const INITIAL_USERS: AppUser[] = [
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
    lastActive: new Date(Date.now() - 1200000).toISOString(), // 20 mins ago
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
    lastActive: new Date(Date.now() - 86400000).toISOString(), // yesterday
    createdAt: '2026-02-01'
  }
];

export function isOldTestMember(m: any): boolean {
  if (!m) return true;
  const idStr = String(m?.id || '').trim();
  const nameStr = String(m?.name || '').trim();

  if (!idStr && !nameStr) return true;

  // Filter out any corrupted CSS/HTML entries that leaked from warmup pages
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

  // Filter out leftover ghost demo IDs from old test sheet
  const OLD_DEMO_IDS = [
    'sel001', 'sel0003', 'sel0004', 'sel0005', 'sel0006', 'sel0007', 'sel0008', 'sel0009', 'sel0010'
  ];

  if (OLD_DEMO_IDS.includes(idStr.toLowerCase()) || nameStr === 'া্বাব') {
    return true;
  }

  // Authentic members from user's Google Sheet
  if (/^sel\d+/i.test(idStr) && nameStr.length > 0) return false;

  // Filter out dev test timestamp IDs
  if (/^178971\d+$/i.test(idStr)) return true;
  if (['test_dummy', 'dummy_member'].includes(idStr.toLowerCase())) return true;

  return false;
}

export function isOldTestCollection(c: any): boolean {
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

export function getLocalDeletedIds(): { deletedMemberIds: string[]; deletedCollectionIds: string[] } {
  try {
    const mStr = localStorage.getItem('somiti_deleted_member_ids_v3');
    const cStr = localStorage.getItem('somiti_deleted_collection_ids_v3');
    return {
      deletedMemberIds: mStr ? JSON.parse(mStr) : [],
      deletedCollectionIds: cStr ? JSON.parse(cStr) : []
    };
  } catch {
    return { deletedMemberIds: [], deletedCollectionIds: [] };
  }
}

export function addDeletedMemberId(id: string | number) {
  try {
    const { deletedMemberIds } = getLocalDeletedIds();
    const idStr = String(id);
    if (!deletedMemberIds.includes(idStr)) {
      deletedMemberIds.push(idStr);
      localStorage.setItem('somiti_deleted_member_ids_v3', JSON.stringify(deletedMemberIds));
    }
  } catch {}
}

export function addDeletedCollectionId(id: string) {
  try {
    const { deletedCollectionIds } = getLocalDeletedIds();
    const idStr = String(id);
    if (!deletedCollectionIds.includes(idStr)) {
      deletedCollectionIds.push(idStr);
      localStorage.setItem('somiti_deleted_collection_ids_v3', JSON.stringify(deletedCollectionIds));
    }
  } catch {}
}

export async function loadSomitiData(): Promise<{
  members: Member[];
  collections: CollectionRecord[];
  settings: SystemSettings;
  users: AppUser[];
  bannerConfig?: BannerConfig;
  savingsTransactions: SavingsTransaction[];
  dpsTransactions: DpsTransaction[];
  cashClosings: CashClosingRecord[];
  updatedAt?: number;
}> {
  const localDeleted = getLocalDeletedIds();
  const delMemberSet = new Set(localDeleted.deletedMemberIds.map(id => String(id).toLowerCase().trim().replace(/^#/, '')));
  const delColSet = new Set(localDeleted.deletedCollectionIds.map(id => String(id).toLowerCase().trim().replace(/^#/, '')));

  // 1. Load local cached state first (filtering out old dummy test entries)
  let localMembers: Member[] = [];
  let localCols: CollectionRecord[] = [];
  let localSavings: SavingsTransaction[] = INITIAL_SAVINGS_TRANSACTIONS;
  let localDps: DpsTransaction[] = INITIAL_DPS_TRANSACTIONS;
  let localClosings: CashClosingRecord[] = INITIAL_CASH_CLOSINGS;

  try {
    if (typeof localStorage !== 'undefined') {
      const mStr = localStorage.getItem('somiti_members_v3');
      if (mStr) {
        const parsed = JSON.parse(mStr);
        if (Array.isArray(parsed)) {
          localMembers = parsed.filter((m: any) => !isOldTestMember(m));
          if (localMembers.length !== parsed.length) {
            localStorage.setItem('somiti_members_v3', JSON.stringify(localMembers));
          }
        }
      }
      const cStr = localStorage.getItem('somiti_collections_v3');
      if (cStr) {
        const parsedCols = JSON.parse(cStr);
        if (Array.isArray(parsedCols)) {
          localCols = parsedCols.filter((c: any) => {
            const combined = `${c.id} ${c.memberId} ${c.memberName}`.toLowerCase();
            return !combined.includes('font-family') && !combined.includes('light-dark') && !combined.includes('{');
          });
          if (localCols.length !== parsedCols.length) {
            localStorage.setItem('somiti_collections_v3', JSON.stringify(localCols));
          }
        }
      }
      const savStr = localStorage.getItem('somiti_savings_v1');
      if (savStr) {
        const parsedSav = JSON.parse(savStr);
        if (Array.isArray(parsedSav)) localSavings = parsedSav;
      }
      const dpsStr = localStorage.getItem('somiti_dps_v1');
      if (dpsStr) {
        const parsedDps = JSON.parse(dpsStr);
        if (Array.isArray(parsedDps)) localDps = parsedDps;
      }
      const clsStr = localStorage.getItem('somiti_closings_v1');
      if (clsStr) {
        const parsedCls = JSON.parse(clsStr);
        if (Array.isArray(parsedCls)) localClosings = parsedCls;
      }
    }
  } catch {}

  let settings: SystemSettings = INITIAL_SETTINGS;
  try {
    if (typeof localStorage !== 'undefined') {
      const settingsStr = localStorage.getItem('somiti_settings_v3');
      if (settingsStr) {
        const parsed = JSON.parse(settingsStr);
        const isDeviceDark = typeof localStorage !== 'undefined' && localStorage.getItem('somiti_theme_mode') === 'dark';
        settings = {
          ...INITIAL_SETTINGS,
          ...parsed,
          isDarkMode: isDeviceDark,
          googleSheetUrl: parsed.googleSheetUrl || '',
          googleAppsScriptUrl: parsed.googleAppsScriptUrl || ''
        };
      }
    }
  } catch {}

  let users: AppUser[] = INITIAL_USERS;
  try {
    if (typeof localStorage !== 'undefined') {
      const usersStr = localStorage.getItem('somiti_users_v3');
      if (usersStr) users = JSON.parse(usersStr);
    }
  } catch {}

  // 1.5 Load central store from backend /api/somiti
  let serverMembers: Member[] | null = null;
  let serverCols: CollectionRecord[] | null = null;
  let serverSavings: SavingsTransaction[] | null = null;
  let serverDps: DpsTransaction[] | null = null;
  let serverClosings: CashClosingRecord[] | null = null;

  try {
    const res = await fetch('/api/somiti', { cache: 'no-store' });
    if (res.ok) {
      const sData = await res.json();
      if (Array.isArray(sData.members) && sData.members.length > 0) {
        serverMembers = sData.members.filter((m: any) => !isOldTestMember(m));
      }
      if (Array.isArray(sData.collections) && sData.collections.length > 0) {
        serverCols = sData.collections.filter((c: any) => !isOldTestCollection(c));
      }
      if (Array.isArray(sData.savingsTransactions)) {
        serverSavings = sData.savingsTransactions;
      }
      if (Array.isArray(sData.dpsTransactions)) {
        serverDps = sData.dpsTransactions;
      }
      if (Array.isArray(sData.cashClosings)) {
        serverClosings = sData.cashClosings;
      }
      if (sData.settings) {
        const isDeviceDark = typeof localStorage !== 'undefined' && localStorage.getItem('somiti_theme_mode') === 'dark';
        settings = {
          ...settings,
          ...sData.settings,
          isDarkMode: isDeviceDark,
          googleSheetUrl: sData.settings.googleSheetUrl !== undefined ? sData.settings.googleSheetUrl : (settings.googleSheetUrl || ''),
          googleAppsScriptUrl: sData.settings.googleAppsScriptUrl !== undefined ? sData.settings.googleAppsScriptUrl : (settings.googleAppsScriptUrl || '')
        };
      }
      if (Array.isArray(sData.users) && sData.users.length > 0) {
        users = sData.users;
      }
      if (Array.isArray(sData.deletedMemberIds)) {
        sData.deletedMemberIds.forEach((id: string) => delMemberSet.add(String(id)));
      }
      if (Array.isArray(sData.deletedCollectionIds)) {
        sData.deletedCollectionIds.forEach((id: string) => delColSet.add(String(id)));
      }
    }
  } catch (apiErr) {
    console.warn('/api/somiti load skipped:', apiErr);
  }

  // Always verify Google Sheet and Apps Script URLs from admin config or defaults
  if (!settings.googleSheetUrl || !settings.googleAppsScriptUrl) {
    try {
      const cfgRes = await fetch('/api/admin/google-config', { cache: 'no-store' });
      if (cfgRes.ok) {
        const cfgData = await cfgRes.json();
        if (cfgData.googleSheetUrl && !settings.googleSheetUrl) settings.googleSheetUrl = cfgData.googleSheetUrl;
        if (cfgData.googleAppsScriptUrl && !settings.googleAppsScriptUrl) settings.googleAppsScriptUrl = cfgData.googleAppsScriptUrl;
      }
    } catch {}
  }

  if (!settings.googleSheetUrl) {
    settings.googleSheetUrl = DEFAULT_SHEET_CSV_URL;
  }
  if (!settings.googleAppsScriptUrl) {
    settings.googleAppsScriptUrl = DEFAULT_APPS_SCRIPT_URL;
  }

  // Ensure persistent settings cached in local storage
  try {
    if (typeof localStorage !== 'undefined' && (settings.googleSheetUrl || settings.googleAppsScriptUrl)) {
      localStorage.setItem('somiti_settings_v3', JSON.stringify(settings));
    }
  } catch {}

  // 2. Load persistent cloud data from Firestore
  let firestoreMembers: Member[] | null = null;
  let firestoreCols: CollectionRecord[] | null = null;
  try {
    if (db) {
      const snap = await getDoc(doc(db, 'somiti_data', 'main'));
      if (snap.exists()) {
        const fsData = snap.data();
        if (Array.isArray(fsData.members) && fsData.members.length > 0) {
          firestoreMembers = fsData.members.filter((m: any) => !isOldTestMember(m));
        }
        if (Array.isArray(fsData.collections)) {
          firestoreCols = fsData.collections.filter((c: any) => !isOldTestCollection(c));
        }
        if (Array.isArray(fsData.deletedMemberIds)) {
          fsData.deletedMemberIds.forEach((id: string) => delMemberSet.add(String(id)));
        }
        if (Array.isArray(fsData.deletedCollectionIds)) {
          fsData.deletedCollectionIds.forEach((id: string) => delColSet.add(String(id)));
        }
      }
    }
  } catch (fsErr) {
    console.warn('Firestore load warning:', fsErr);
  }

  // Combine server, local, and Firestore base data (preserving any member added locally or in cloud)
  const memberMap = new Map<string, Member>();
  (serverMembers || []).forEach((m) => {
    if (!delMemberSet.has(String(m.id)) && !isOldTestMember(m)) {
      memberMap.set(String(m.id).toLowerCase(), m);
    }
  });
  (firestoreMembers || []).forEach((m) => {
    if (!delMemberSet.has(String(m.id)) && !isOldTestMember(m)) {
      memberMap.set(String(m.id).toLowerCase(), m);
    }
  });
  (localMembers || []).forEach((m) => {
    if (!delMemberSet.has(String(m.id)) && !isOldTestMember(m)) {
      const existing = memberMap.get(String(m.id).toLowerCase());
      memberMap.set(String(m.id).toLowerCase(), {
        ...existing,
        ...m,
        months: { ...(existing?.months || {}), ...(m.months || {}) }
      });
    }
  });
  const baseMembers = Array.from(memberMap.values());

  const colMap = new Map<string, CollectionRecord>();
  (serverCols || []).forEach((c) => {
    if (!delColSet.has(String(c.id)) && !delMemberSet.has(String(c.memberId)) && !isOldTestCollection(c)) {
      colMap.set(String(c.receiptNo || c.id), c);
    }
  });
  (firestoreCols || []).forEach((c) => {
    if (!delColSet.has(String(c.id)) && !delMemberSet.has(String(c.memberId)) && !isOldTestCollection(c)) {
      colMap.set(String(c.receiptNo || c.id), c);
    }
  });
  (localCols || []).forEach((c) => {
    if (!delColSet.has(String(c.id)) && !delMemberSet.has(String(c.memberId)) && !isOldTestCollection(c)) {
      colMap.set(String(c.receiptNo || c.id), c);
    }
  });
  const baseCols = Array.from(colMap.values());

  // 3. Fetch from Google Sheet (Sync sheet data with local/server data without deleting new local members)
  try {
    const data = await fetchFromGoogleSheet(settings.googleSheetUrl, settings.googleAppsScriptUrl);
    
    // Filter out old test members as well as explicitly deleted members
    const cleanSheetMembers = (data.members || []).filter((sm) => {
      if (isOldTestMember(sm)) return false;
      const idStr = String(sm.id || '').toLowerCase().trim().replace(/^#/, '');
      const nameStr = String(sm.name || '').toLowerCase().trim();
      if (delMemberSet.has(idStr) || (nameStr && delMemberSet.has(nameStr))) return false;
      return true;
    });

    if (cleanSheetMembers.length > 0) {
      const sheetMemberIdSet = new Set(cleanSheetMembers.map((sm) => String(sm.id).toLowerCase().trim().replace(/^#/, '')));
      const sheetMemberNameSet = new Set(cleanSheetMembers.map((sm) => sm.name.trim().toLowerCase()));

      // Map sheet members, retaining local photos and newer local installments
      const mappedSheetMembers: Member[] = cleanSheetMembers.map((sm) => {
        const smId = String(sm.id || '').toLowerCase().trim().replace(/^#/, '');
        const smName = String(sm.name || '').toLowerCase().trim();

        const localMem = baseMembers.find(
          (m) =>
            String(m.id).toLowerCase().trim().replace(/^#/, '') === smId ||
            String(m.name || '').toLowerCase().trim() === smName
        );
        const months: Record<string, number | null> = { ...(sm.months || {}) };
        if (localMem?.months) {
          Object.entries(localMem.months).forEach(([k, v]) => {
            if (v !== null && v !== undefined && (months[k] === undefined || months[k] === null)) {
              months[k] = v;
            }
          });
        }
        return {
          ...sm,
          photo: sm.photo || localMem?.photo,
          months
        };
      });

      // CRITICAL: Preserve all locally/firestore created members that haven't yet propagated to Google Sheet!
      const pendingNewMembers = baseMembers.filter((bm) => {
        const idLower = String(bm.id || '').toLowerCase().trim().replace(/^#/, '');
        const nameLower = String(bm.name || '').toLowerCase().trim();
        if (delMemberSet.has(idLower) || (nameLower && delMemberSet.has(nameLower))) return false;
        if (isOldTestMember(bm)) return false;
        if (sheetMemberIdSet.has(idLower) || (nameLower && sheetMemberNameSet.has(nameLower))) return false;
        return true;
      });

      const finalMembers: Member[] = [...mappedSheetMembers, ...pendingNewMembers];

      // Collections: Keep newly collected items that haven't appeared in Google Sheet yet
      const sheetColKeys = new Set((data.collections || []).map((sc) => String(sc.receiptNo || sc.id)));
      const mappedSheetCols = (data.collections || []).filter(
        (sc) => !delColSet.has(String(sc.id).toLowerCase().trim().replace(/^#/, '')) && 
                !delMemberSet.has(String(sc.memberId).toLowerCase().trim().replace(/^#/, '')) && 
                !isOldTestCollection(sc)
      );
      const pendingNewCols = baseCols.filter(
        (bc) => !sheetColKeys.has(String(bc.receiptNo || bc.id)) &&
                !delColSet.has(String(bc.id).toLowerCase().trim().replace(/^#/, '')) &&
                !delMemberSet.has(String(bc.memberId).toLowerCase().trim().replace(/^#/, '')) &&
                !isOldTestCollection(bc)
      );

      const finalCollections: CollectionRecord[] = [...mappedSheetCols, ...pendingNewCols];

      // Cache fresh merged data locally
      try {
        localStorage.setItem('somiti_members_v3', JSON.stringify(finalMembers));
        localStorage.setItem('somiti_collections_v3', JSON.stringify(finalCollections));
      } catch {}

      // Persist merged data to Server & Firestore in background
      const finalSavings = serverSavings || localSavings;
      const finalDps = serverDps || localDps;
      const finalClosings = serverClosings || localClosings;

      saveSomitiData({
        members: finalMembers,
        collections: finalCollections,
        settings,
        users,
        savingsTransactions: finalSavings,
        dpsTransactions: finalDps,
        cashClosings: finalClosings
      }).catch(() => {});

      return {
        members: finalMembers,
        collections: finalCollections,
        settings,
        users,
        savingsTransactions: finalSavings,
        dpsTransactions: finalDps,
        cashClosings: finalClosings
      };
    }
  } catch (e) {
    console.warn('Google Sheet fetch fallback to local/server/firestore:', e);
  }

  // 4. If Google Sheet has no data or is empty, fallback to baseMembers (local/created members) if any exist, otherwise 0
  const finalSavings = serverSavings || localSavings;
  const finalDps = serverDps || localDps;
  const finalClosings = serverClosings || localClosings;

  return {
    members: baseMembers.length > 0 ? baseMembers : [],
    collections: baseCols.length > 0 ? baseCols : [],
    settings,
    users,
    savingsTransactions: finalSavings,
    dpsTransactions: finalDps,
    cashClosings: finalClosings
  };
}

export async function saveSomitiData(data: {
  members: Member[];
  collections: CollectionRecord[];
  settings: SystemSettings;
  users?: AppUser[];
  bannerConfig?: BannerConfig;
  savingsTransactions?: SavingsTransaction[];
  dpsTransactions?: DpsTransaction[];
  cashClosings?: CashClosingRecord[];
}) {
  // 1. Save locally for instant offline availability
  try {
    const isDeviceDark = typeof localStorage !== 'undefined' && localStorage.getItem('somiti_theme_mode') === 'dark';
    const localSettings = { ...data.settings, isDarkMode: isDeviceDark };
    localStorage.setItem('somiti_members_v3', JSON.stringify(data.members));
    localStorage.setItem('somiti_collections_v3', JSON.stringify(data.collections));
    localStorage.setItem('somiti_settings_v3', JSON.stringify(localSettings));
    if (data.users) localStorage.setItem('somiti_users_v3', JSON.stringify(data.users));
    if (data.bannerConfig) localStorage.setItem('somiti_banner_config_v1', JSON.stringify(data.bannerConfig));
    if (data.savingsTransactions) localStorage.setItem('somiti_savings_v1', JSON.stringify(data.savingsTransactions));
    if (data.dpsTransactions) localStorage.setItem('somiti_dps_v1', JSON.stringify(data.dpsTransactions));
    if (data.cashClosings) localStorage.setItem('somiti_closings_v1', JSON.stringify(data.cashClosings));
  } catch {}

  const { deletedMemberIds, deletedCollectionIds } = getLocalDeletedIds();
  const centralSettings = { ...data.settings, isDarkMode: false };

  // 2. Persist to Express Central Server (/api/somiti)
  try {
    fetch('/api/somiti', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        members: data.members,
        collections: data.collections,
        settings: centralSettings,
        users: data.users,
        bannerConfig: data.bannerConfig,
        savingsTransactions: data.savingsTransactions,
        dpsTransactions: data.dpsTransactions,
        cashClosings: data.cashClosings,
        deletedMemberIds,
        deletedCollectionIds,
        explicitConfigUpdate: (data as any).explicitConfigUpdate
      })
    }).catch(() => {});
  } catch {}

  // 3. Persist to Firestore Cloud Database
  try {
    if (db) {
      const cleanMembers = JSON.parse(JSON.stringify(data.members || []));
      const cleanCollections = JSON.parse(JSON.stringify(data.collections || []));
      const cleanSettings = JSON.parse(JSON.stringify(centralSettings));
      const cleanUsers = JSON.parse(JSON.stringify(data.users || []));
      await setDoc(doc(db, 'somiti_data', 'main'), {
        members: cleanMembers,
        collections: cleanCollections,
        settings: cleanSettings,
        users: cleanUsers,
        deletedMemberIds,
        deletedCollectionIds,
        bannerConfig: data.bannerConfig ? JSON.parse(JSON.stringify(data.bannerConfig)) : null,
        updatedAt: Date.now()
      });
    }
  } catch (fsErr) {
    console.warn('Firestore setDoc warning:', fsErr);
  }

  // (Note: Individual collections are posted directly when collected via postCollectionToGoogleSheet)
  return true;
}

// Aliases for compatibility
export const loadSomitiDataFromFirestore = loadSomitiData;
export const saveSomitiDataToFirestore = saveSomitiData;

export async function deleteMemberFromServer(
  memberId: string | number,
  webhookUrl?: string,
  memberName?: string
): Promise<boolean> {
  addDeletedMemberId(memberId);
  if (memberName) addDeletedMemberId(memberName);

  try {
    const localMembers = JSON.parse(localStorage.getItem('somiti_members_v3') || '[]');
    const filteredMembers = localMembers.filter((m: any) => String(m.id) !== String(memberId) && (!memberName || String(m.name) !== String(memberName)));
    localStorage.setItem('somiti_members_v3', JSON.stringify(filteredMembers));
  } catch {}

  try {
    fetch(`/api/somiti/members/${encodeURIComponent(String(memberId))}`, {
      method: 'DELETE',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ memberName })
    }).catch(() => {});
  } catch {}

  postDeleteMemberToGoogleSheet(memberId, webhookUrl, memberName).catch(() => {});
  return true;
}

export async function deleteCollectionFromServer(
  collectionId: string,
  updatedMembers?: Member[],
  receiptNo?: string
): Promise<boolean> {
  addDeletedCollectionId(collectionId);
  if (receiptNo) addDeletedCollectionId(receiptNo);

  try {
    const localCols = JSON.parse(localStorage.getItem('somiti_collections_v3') || '[]');
    const filteredCols = localCols.filter((c: any) => String(c.id) !== collectionId && (!receiptNo || String(c.receiptNo) !== String(receiptNo)));
    localStorage.setItem('somiti_collections_v3', JSON.stringify(filteredCols));
  } catch {}

  try {
    fetch(`/api/somiti/collections/${encodeURIComponent(String(collectionId))}`, {
      method: 'DELETE',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ updatedMembers, receiptNo })
    }).catch(() => {});
  } catch {}

  if (updatedMembers) {
    try {
      localStorage.setItem('somiti_members_v3', JSON.stringify(updatedMembers));
    } catch {}
  }
  return true;
}

export async function deleteUserFromServer(userId: string): Promise<boolean> {
  return true;
}

export function startMultiUserSyncPolling(
  onData: (data: {
    members: Member[];
    collections: CollectionRecord[];
    settings: SystemSettings;
    users: AppUser[];
    bannerConfig?: BannerConfig;
  }) => void,
  intervalMs = 20000
): () => void {
  const timer = setInterval(async () => {
    try {
      const fresh = await loadSomitiData();
      onData(fresh);
    } catch {}
  }, intervalMs);

  return () => clearInterval(timer);
}

export function clearLocalCache() {
  try {
    localStorage.removeItem('somiti_members_v3');
    localStorage.removeItem('somiti_collections_v3');
    localStorage.removeItem('somiti_deleted_member_ids_v3');
    localStorage.removeItem('somiti_deleted_collection_ids_v3');
  } catch {}
}

export async function forceSyncFromGoogleSheet(): Promise<{
  members: Member[];
  collections: CollectionRecord[];
  message: string;
}> {
  clearLocalCache();
  
  try {
    const res = await fetch('/api/google-sheet/sync', { method: 'POST', cache: 'no-store' });
    if (res.ok) {
      const json = await res.json();
      if (json.data && Array.isArray(json.data.members)) {
        const freshData = await loadSomitiData();
        return {
          members: freshData.members,
          collections: freshData.collections,
          message: `গুগল স্প্রেডশিট থেকে মোট ${freshData.members.length} জন সদস্য ও ${freshData.collections.length} টি কিস্তির তথ্য সরাসরি লাইভ লোড করা হয়েছে!`
        };
      }
    }
  } catch (err) {
    console.warn('Server force sync warning:', err);
  }

  const freshData = await loadSomitiData();
  return {
    members: freshData.members,
    collections: freshData.collections,
    message: `গুগল স্প্রেডশিট থেকে মোট ${freshData.members.length} জন সদস্য ও ${freshData.collections.length} টি কিস্তির তথ্য সফলভাবে লোড করা হয়েছে!`
  };
}
