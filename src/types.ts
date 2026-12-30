export interface Member {
  id: string | number;
  name: string;
  phone: string;
  address: string;
  nid?: string;
  area?: string; // এলাকা / গ্রাম / মহল্লা (যেমন: দত্তপাড়া, কুশলনগর)
  joinMonth: number; // 0-11
  joinYear: number;
  startMonth?: number; // 0-11 (Installment start month - can be different per member)
  startYear?: number;  // Installment start year
  joinDate: string;
  taka: number; // Principal loan amount
  profitRate?: number; // Default 0.20 (20%)
  tenureMonths?: number; // Default 10
  photo?: string;
  months: Record<string, number | null>; // e.g. "June 2026": 12000
  notes?: string;

  // KYC & Nominee Info
  nomineeName?: string;
  nomineeRelation?: string;
  nomineePhone?: string;
  nomineeNid?: string;
  nomineePhoto?: string;
  documentPhoto?: string; // চুক্তিপত্র বা স্ট্যাম্পের স্ক্যান/ছবি
  signaturePhoto?: string; // স্বাক্ষর / টিপসহি

  // Savings & DPS
  savingsBalance?: number; // সাধারণ সঞ্চয় স্থিতি
  dpsAccount?: DpsAccount; // মেয়াদী ডিপিএস একাউন্ট
}

export interface DpsAccount {
  id: string;
  schemeName: string; // যেমন: "মাসিক ১০০০ টাকা (৩ বছর)"
  monthlyAmount: number; // মাসিক কিস্তির হার
  durationMonths: number; // মেয়াদ (মাস)
  profitRate: number; // বার্ষিক মুনাফা হার (যেমন: ১০%)
  startDate: string; // শুরুর তারিখ
  totalInstallmentsPaid: number; // জমাকৃত কিস্তির সংখ্যা
  totalDeposited: number; // মোট জমাকৃত মূল টাকা
  expectedMaturityAmount: number; // মেয়াদান্তে প্রাপ্য মোট টাকা (লাভসহ)
  status: 'active' | 'matured' | 'closed';
}

export interface SavingsTransaction {
  id: string;
  memberId: string | number;
  memberName: string;
  type: 'deposit' | 'withdraw'; // জমা বা উত্তোলন
  amount: number;
  date: string;
  paymentMethod: 'Cash' | 'bKash' | 'Nagad' | 'Bank';
  collectorName: string;
  receiptNo: string;
  notes?: string;
  balanceAfter?: number;
}

export interface DpsTransaction {
  id: string;
  memberId: string | number;
  memberName: string;
  installmentNo: number;
  amount: number;
  date: string;
  paymentMethod: 'Cash' | 'bKash' | 'Nagad' | 'Bank';
  collectorName: string;
  receiptNo: string;
  notes?: string;
}

export interface CashClosingRecord {
  id: string;
  date: string;
  collectorName: string;
  totalLoanCollected: number;
  totalSavingsDeposited: number;
  totalSavingsWithdrawn: number;
  totalDpsCollected: number;
  totalCash: number;
  totalDigital: number;
  netCashInHand: number;
  verifiedBy?: string;
  status: 'pending' | 'verified';
  timestamp: string;
  notes?: string;
}

export interface CollectionRecord {
  id: string;
  memberId: string | number;
  memberName: string;
  monthKey: string;
  amount: number;
  date: string;
  paymentMethod: 'Cash' | 'bKash' | 'Nagad' | 'Bank';
  collectorName: string;
  receiptNo: string;
  notes?: string;
}

export interface LoanCalculation {
  principal: number;
  profitRate: number;
  tenureMonths: number;
  profit: number;
  totalPayable: number;
  monthlyInstallment: number;
}

export type ThemeColor = 'blue' | 'green' | 'purple' | 'rose' | 'amber' | 'teal';

export interface SystemSettings {
  somitiName: string;
  tagline: string;
  collectorName: string;
  phone: string;
  address: string;
  themeColor: ThemeColor;
  isDarkMode: boolean;
  googleSheetUrl: string;
  googleAppsScriptUrl?: string;
  lastSyncedAt?: string;
}

export interface BannerItem {
  id: string;
  title: string;
  subtitle?: string;
  badge?: string;
  imageUrl?: string;
  buttonText?: string;
  isImageBanner?: boolean;
  linkType?: 'none' | 'todayPaid' | 'dailyReport' | 'reports' | 'calculator' | 'members' | 'profit' | 'custom';
  customLink?: string;
  bgGradient?: string;
  textColor?: string;
  isActive: boolean;
}

export interface BannerConfig {
  intervalSeconds: number;
  autoPlay: boolean;
  banners: BannerItem[];
}

export type UserRole = 'admin' | 'user' | 'viewer';

export interface AppUser {
  id: string;
  username: string;
  password?: string;
  name: string;
  phone?: string;
  role: UserRole;
  isOnline?: boolean;
  lastActive?: string;
  createdAt?: string;
}

export interface UserSession {
  username: string;
  name: string;
  role: UserRole;
  isLoggedIn: boolean;
  id?: string;
}
