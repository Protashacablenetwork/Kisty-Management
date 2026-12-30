import { Member, SystemSettings, CollectionRecord, SavingsTransaction, DpsTransaction, CashClosingRecord } from '../types';
import { DEFAULT_SHEET_CSV_URL, DEFAULT_APPS_SCRIPT_URL } from '../utils/googleSheetSync';

export const INITIAL_SETTINGS: SystemSettings = {
  somitiName: 'দশ তারা সমবায় সমিতি',
  tagline: '',
  collectorName: 'মোঃ শিপন',
  phone: '01982-972228',
  address: 'টানা ব্রীজ আনন্দ বাজার, ইসলামপুর,জামালপুর',
  themeColor: 'blue',
  isDarkMode: false,
  googleSheetUrl: DEFAULT_SHEET_CSV_URL,
  googleAppsScriptUrl: DEFAULT_APPS_SCRIPT_URL,
  lastSyncedAt: ''
};

export const INITIAL_MEMBERS: Member[] = [];

export const INITIAL_COLLECTIONS: CollectionRecord[] = [];

export const INITIAL_SAVINGS_TRANSACTIONS: SavingsTransaction[] = [];

export const INITIAL_DPS_TRANSACTIONS: DpsTransaction[] = [];

export const INITIAL_CASH_CLOSINGS: CashClosingRecord[] = [];
