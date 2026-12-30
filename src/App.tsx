import React, { useState, useEffect, useRef } from 'react';
import {
  Users,
  Calculator,
  TrendingUp,
  FileText,
  Search,
  UserPlus,
  HandCoins,
  History,
  RotateCcw,
  Sparkles,
  CheckCircle2,
  FileCode,
  Download,
  LayoutDashboard,
  Calendar,
  AlertCircle,
  Copy,
  Edit3,
  Trash2,
  Wifi,
  WifiOff,
  FileSpreadsheet,
  PiggyBank,
  Bike,
  ShieldCheck
} from 'lucide-react';
import {
  Member,
  CollectionRecord,
  SystemSettings,
  ThemeColor,
  UserSession,
  AppUser,
  BannerConfig,
  SavingsTransaction,
  DpsTransaction,
  CashClosingRecord,
  DpsAccount
} from './types';
import {
  INITIAL_MEMBERS,
  INITIAL_COLLECTIONS,
  INITIAL_SETTINGS,
  INITIAL_SAVINGS_TRANSACTIONS,
  INITIAL_DPS_TRANSACTIONS,
  INITIAL_CASH_CLOSINGS
} from './data/initialData';
import { DEFAULT_BANNER_CONFIG } from './data/defaultBanners';
import { Header } from './components/Header';
import { Drawer } from './components/Drawer';
import { StatsCards } from './components/StatsCards';
import { BannerSlider } from './components/BannerSlider';
import { BannerManagerModal } from './components/BannerManagerModal';
import { MemberCard } from './components/MemberCard';
import { MemberDetailModal } from './components/MemberDetailModal';
import { CollectModal } from './components/CollectModal';
import { AddMemberModal } from './components/AddMemberModal';
import { ReceiptModal } from './components/ReceiptModal';
import { LoanCalculator } from './components/LoanCalculator';
import { ProfitAnalytics } from './components/ProfitAnalytics';
import { ReportsView } from './components/ReportsView';
import { MonthlyPaidView, TotalPaidView, DueListView, DailyReportView } from './components/SubPages';
import { LoginModal, LogoutModal } from './components/AuthModals';
import { UserManagement } from './components/UserManagement';
import { ConfirmDeleteModal } from './components/ConfirmDeleteModal';
import { EditCollectionModal } from './components/EditCollectionModal';
import { EditMemberModal } from './components/EditMemberModal';
import { ImagePreviewModal } from './components/ImagePreviewModal';
import { GoogleAppsScriptModal } from './components/GoogleAppsScriptModal';
import { SavingsView } from './components/SavingsView';
import { FieldCollectorView } from './components/FieldCollectorView';
import { PassbookModal } from './components/PassbookModal';
import { MonthlyMemberStatementModal } from './components/MonthlyMemberStatementModal';
import { BottomNav, BottomNavKey } from './components/BottomNav';
import {
  fetchFromGoogleSheet,
  postCollectionToGoogleSheet,
  postUpdateCollectionToGoogleSheet,
  postDeleteCollectionToGoogleSheet,
  postMemberToGoogleSheet,
  postUpdateMemberToGoogleSheet,
  exportAllDataToGoogleSheet,
  testGoogleSheetWebhookConnection,
  DEFAULT_SHEET_CSV_URL,
  DEFAULT_APPS_SCRIPT_URL,
  normalizeGoogleSheetCsvUrl
} from './utils/googleSheetSync';
import {
  loadSomitiData,
  saveSomitiData,
  clearLocalCache,
  forceSyncFromGoogleSheet,
  startMultiUserSyncPolling,
  deleteMemberFromServer,
  deleteCollectionFromServer,
  deleteUserFromServer,
  isOldTestMember,
  isOldTestCollection,
  INITIAL_USERS
} from './utils/dataStorage';
import { getMemberMetrics, formatTaka, formatMonthKeyBn, normalizeMonthKey, getMonthKey, formatCollectionDate } from './utils/calculations';

type ActiveTab =
  | 'dashboard'
  | 'members'
  | 'monthlyReport'
  | 'todayPaid'
  | 'totalPaid'
  | 'dueList'
  | 'dailyReport'
  | 'calculator'
  | 'profit'
  | 'reports'
  | 'history'
  | 'users'
  | 'monthlyPaid'
  | 'savings'
  | 'collector';

export default function App() {
  // Persistence state in Google Sheets & Local Cache with local fallback
  const [members, setMembers] = useState<Member[]>(() => {
    try {
      const saved = localStorage.getItem('somiti_members_v3');
      if (saved !== null) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed) && parsed.length > 0) {
          const clean = parsed.filter((m: any) => !isOldTestMember(m));
          if (clean.length > 0) return clean;
        }
      }
    } catch (e) {}
    return INITIAL_MEMBERS;
  });

  const [collections, setCollections] = useState<CollectionRecord[]>(() => {
    try {
      const saved = localStorage.getItem('somiti_collections_v3');
      if (saved !== null) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) {
          return parsed.filter((c: any) => !isOldTestCollection(c));
        }
      }
    } catch (e) {}
    return INITIAL_COLLECTIONS;
  });

  const [savingsTransactions, setSavingsTransactions] = useState<SavingsTransaction[]>(() => {
    try {
      const saved = localStorage.getItem('somiti_savings_v1');
      if (saved !== null) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed) && parsed.length > 0) return parsed;
      }
    } catch (e) {}
    return INITIAL_SAVINGS_TRANSACTIONS;
  });

  const [dpsTransactions, setDpsTransactions] = useState<DpsTransaction[]>(() => {
    try {
      const saved = localStorage.getItem('somiti_dps_v1');
      if (saved !== null) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed) && parsed.length > 0) return parsed;
      }
    } catch (e) {}
    return INITIAL_DPS_TRANSACTIONS;
  });

  const [cashClosings, setCashClosings] = useState<CashClosingRecord[]>(() => {
    try {
      const saved = localStorage.getItem('somiti_closings_v1');
      if (saved !== null) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed) && parsed.length > 0) return parsed;
      }
    } catch (e) {}
    return INITIAL_CASH_CLOSINGS;
  });

  // Theme mode preference: defaults strictly to Light Mode (false)
  const [isDarkMode, setIsDarkMode] = useState<boolean>(() => {
    try {
      const savedTheme = localStorage.getItem('somiti_theme_mode');
      if (savedTheme === 'dark') return true;
      if (savedTheme === 'light') return false;
      return false; // Default is always light mode
    } catch {
      return false;
    }
  });

  const [settings, setSettings] = useState<SystemSettings>(() => {
    const isDark = typeof localStorage !== 'undefined' && localStorage.getItem('somiti_theme_mode') === 'dark';
    try {
      const saved = localStorage.getItem('somiti_settings_v3');
      if (saved !== null) {
        const parsed = JSON.parse(saved);
        return {
          ...INITIAL_SETTINGS,
          ...parsed,
          isDarkMode: isDark
        };
      }
    } catch (e) {}
    return { ...INITIAL_SETTINGS, isDarkMode: isDark };
  });

  const [users, setUsers] = useState<AppUser[]>(() => {
    try {
      const saved = localStorage.getItem('somiti_users_v3');
      if (saved !== null) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed) && parsed.length > 0) return parsed;
      }
    } catch (e) {}
    return INITIAL_USERS;
  });
  const [isInitialized, setIsInitialized] = useState(false);

  // Passbook & Monthly Statement modal states
  const [passbookTargetMember, setPassbookTargetMember] = useState<Member | null>(null);
  const [isPassbookOpen, setIsPassbookOpen] = useState(false);
  const [monthlyStatementTargetMember, setMonthlyStatementTargetMember] = useState<Member | null>(null);
  const [isMonthlyStatementOpen, setIsMonthlyStatementOpen] = useState(false);

  const [user, setUser] = useState<UserSession>(() => {
    try {
      const saved = localStorage.getItem('somiti_user_session');
      if (saved) {
        const parsed = JSON.parse(saved);
        if (parsed && parsed.isLoggedIn) return parsed;
      }
    } catch (e) {}
    return {
      username: '',
      name: 'লগআউট অবস্থা',
      role: 'viewer',
      isLoggedIn: false
    };
  });

  // Navigation & UI state
  const [activeTab, setActiveTab] = useState<ActiveTab>('dashboard');
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'due' | 'partial' | 'paid'>('all');
  const [isSyncing, setIsSyncing] = useState(false);
  const [syncToast, setSyncToast] = useState<string | null>(null);
  const [isOnline, setIsOnline] = useState<boolean>(() => typeof navigator !== 'undefined' ? navigator.onLine : true);

  // Modal states
  const [isDrawerOpen, setIsDrawerOpen] = useState(false);
  const [isLoginOpen, setIsLoginOpen] = useState(false);
  const [isLogoutOpen, setIsLogoutOpen] = useState(false);
  const [selectedMember, setSelectedMember] = useState<Member | null>(null);
  const [isCollectModalOpen, setIsCollectModalOpen] = useState(false);
  const [collectTargetMember, setCollectTargetMember] = useState<Member | null>(null);
  const [isAddMemberOpen, setIsAddMemberOpen] = useState(false);
  const [activeReceipt, setActiveReceipt] = useState<CollectionRecord | null>(null);
  const [previewImageMember, setPreviewImageMember] = useState<Member | null>(null);

  // Banner Advertising & Slider State
  const [bannerConfig, setBannerConfig] = useState<BannerConfig>(() => {
    try {
      const saved = localStorage.getItem('somiti_banner_config_v1');
      if (saved !== null) return JSON.parse(saved);
    } catch (e) {}
    return DEFAULT_BANNER_CONFIG;
  });
  const [isBannerManagerOpen, setIsBannerManagerOpen] = useState(false);
  const [isAppsScriptModalOpen, setIsAppsScriptModalOpen] = useState(false);

  // Edit Collection, Edit Member & Delete Confirmation Modal State
  const [editingCollection, setEditingCollection] = useState<CollectionRecord | null>(null);
  const [editingMember, setEditingMember] = useState<Member | null>(null);
  const [deleteModalState, setDeleteModalState] = useState<{
    isOpen: boolean;
    title: string;
    description: string;
    itemName?: string;
    onConfirm: () => void;
  }>({
    isOpen: false,
    title: '',
    description: '',
    onConfirm: () => {}
  });

  // Keep track of modals for popstate handling
  const modalsRef = useRef({
    selectedMember,
    isCollectModalOpen,
    isAddMemberOpen,
    activeReceipt,
    isDrawerOpen,
    isLoginOpen,
    isLogoutOpen,
    isBannerManagerOpen
  });

  useEffect(() => {
    modalsRef.current = {
      selectedMember,
      isCollectModalOpen,
      isAddMemberOpen,
      activeReceipt,
      isDrawerOpen,
      isLoginOpen,
      isLogoutOpen,
      isBannerManagerOpen
    };
  }, [
    selectedMember,
    isCollectModalOpen,
    isAddMemberOpen,
    activeReceipt,
    isDrawerOpen,
    isLoginOpen,
    isLogoutOpen,
    isBannerManagerOpen
  ]);

  // ১. যখনই কোনো মেনু বা ট্যাবে ক্লিক করা হবে, এই ফাংশনটি কল করবেন
  const navigateToSection = (sectionId: ActiveTab, pushHistory = true) => {
    if (sectionId === 'savings' && user.role !== 'admin') {
      setIsLoginOpen(true);
    }
    if (activeTab === sectionId) return;
    setActiveTab(sectionId);
    if (pushHistory) {
      // ব্যাক বাটনের জন্য হিস্টোরিতে একটি স্টেট যোগ করা
      window.history.pushState({ section: sectionId }, '', '#' + sectionId);
    }
  };

  // মোবাইলের অরিজিনাল ব্যাক বাটন ও ব্রাউজার হিস্টোরি হ্যান্ডলিং
  useEffect(() => {
    const validTabs: ActiveTab[] = [
      'dashboard',
      'members',
      'todayPaid',
      'totalPaid',
      'dueList',
      'dailyReport',
      'calculator',
      'profit',
      'reports',
      'history',
      'monthlyPaid',
      'savings',
      'collector',
      'users'
    ];
    const hash = window.location.hash.replace('#', '') as ActiveTab;
    const initialSection: ActiveTab = validTabs.includes(hash) ? hash : 'dashboard';

    if (initialSection !== 'dashboard') {
      setActiveTab(initialSection);
    }
    // প্রথমবার পেজ লোড হওয়ার সময় হোম স্টেটের হিস্টোরি সেট করা
    window.history.replaceState({ section: initialSection }, '', '#' + initialSection);

    // ২. মোবাইলের অরিজিনাল ব্যাক বাটন চাপলে এই অংশটি কাজ করবে
    const handlePopState = (event: PopStateEvent) => {
      const modals = modalsRef.current;
      const anyModalOpen =
        Boolean(modals.selectedMember) ||
        modals.isCollectModalOpen ||
        modals.isAddMemberOpen ||
        Boolean(modals.activeReceipt) ||
        modals.isDrawerOpen ||
        modals.isLoginOpen ||
        modals.isLogoutOpen ||
        modals.isBannerManagerOpen;

      // ব্যবহারকারী যদি কোনো মডাল বা ড্রয়ারে থাকে, তবে ব্যাক বাটন চাপলে মডালটি বন্ধ হবে
      if (anyModalOpen) {
        setSelectedMember(null);
        setIsCollectModalOpen(false);
        setCollectTargetMember(null);
        setIsAddMemberOpen(false);
        setActiveReceipt(null);
        setIsDrawerOpen(false);
        setIsLoginOpen(false);
        setIsLogoutOpen(false);
        setIsBannerManagerOpen(false);
        return;
      }

      if (event.state && event.state.section) {
        // ব্যবহারকারী যদি কোনো সাব-পেইজে থাকে, তবে ব্যাক বাটন চাপলে সেই পেইজটি দেখাবে
        setActiveTab(event.state.section);
      } else {
        // ব্যবহারকারী যদি একদম মূল বা হোম পেইজে চলে আসে
        setActiveTab('dashboard');
      }
    };

    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, []);

  const openMemberDetail = (m: Member) => {
    setSelectedMember(m);
    window.history.pushState({ modal: 'member', id: m.id, section: activeTab }, '', '#memberDetail');
  };

  const openQuickCollect = (member?: Member | null) => {
    if (user.role !== 'admin') {
      showToast('কিস্তি জমা বা পরিবর্তন করতে অনুগ্রহ করে এডমিন হিসেবে লগইন করুন।');
      setIsLoginOpen(true);
      window.history.pushState({ modal: 'login' }, '', '#login');
      return;
    }
    setCollectTargetMember(member || null);
    setIsCollectModalOpen(true);
    window.history.pushState({ modal: 'collect', section: activeTab }, '', '#collect');
  };

  const openAddMember = () => {
    if (user.role !== 'admin') {
      showToast('নতুন সদস্য যোগ করতে অনুগ্রহ করে এডমিন হিসেবে লগইন করুন।');
      setIsLoginOpen(true);
      window.history.pushState({ modal: 'login' }, '', '#login');
      return;
    }
    setIsAddMemberOpen(true);
    window.history.pushState({ modal: 'addMember', section: activeTab }, '', '#addMember');
  };

  const openDrawer = () => {
    setIsDrawerOpen(true);
    window.history.pushState({ modal: 'drawer', section: activeTab }, '', '#drawer');
  };

  const openReceipt = (record: CollectionRecord) => {
    setActiveReceipt(record);
    window.history.pushState({ modal: 'receipt', id: record.id, section: activeTab }, '', '#receipt');
  };

  const closeModals = () => {
    setSelectedMember(null);
    setIsCollectModalOpen(false);
    setCollectTargetMember(null);
    setIsAddMemberOpen(false);
    setActiveReceipt(null);
    setIsDrawerOpen(false);
    setIsLoginOpen(false);
    setIsLogoutOpen(false);
    setIsBannerManagerOpen(false);
    setIsPassbookOpen(false);
    setPassbookTargetMember(null);
    setIsMonthlyStatementOpen(false);
    setMonthlyStatementTargetMember(null);
  };

  const handleSaveBannerConfig = (newConfig: BannerConfig) => {
    setBannerConfig(newConfig);
    try {
      localStorage.setItem('somiti_banner_config_v1', JSON.stringify(newConfig));
    } catch (e) {}
    saveSomitiData({
      members,
      collections,
      settings,
      users,
      bannerConfig: newConfig
    });
    showToast('ব্যানার বিজ্ঞাপন সেটিংস সফলভাবে সংরক্ষিত হয়েছে!');
  };

  // Load from Central Cloud Database on mount
  useEffect(() => {
    loadSomitiData().then((data) => {
      setMembers(data.members);
      setCollections(data.collections);
      setSettings((prev) => ({
        ...prev,
        ...data.settings,
        isDarkMode: typeof localStorage !== 'undefined' && localStorage.getItem('somiti_theme_mode') === 'dark'
      }));
      if (data.users && data.users.length > 0) {
        setUsers(data.users);
      }
      if (data.bannerConfig) {
        setBannerConfig(data.bannerConfig);
      }
      if (data.savingsTransactions) {
        setSavingsTransactions(data.savingsTransactions);
      }
      if (data.dpsTransactions) {
        setDpsTransactions(data.dpsTransactions);
      }
      if (data.cashClosings) {
        setCashClosings(data.cashClosings);
      }
      setIsInitialized(true);

      // Fetch latest entries directly from Google Sheet only if configured
      if (data.settings?.googleSheetUrl) {
        forceSyncFromGoogleSheet().then((res) => {
          if (res.members && res.members.length > 0) {
            setMembers(res.members);
            setCollections(res.collections);
          }
        }).catch(() => {});
      }
    });

    // Start background multi-user sync polling
    const unsubscribeSync = startMultiUserSyncPolling((freshData) => {
      setMembers(freshData.members);
      setCollections(freshData.collections);
      setSettings((prev) => ({
        ...prev,
        ...freshData.settings,
        isDarkMode: typeof localStorage !== 'undefined' && localStorage.getItem('somiti_theme_mode') === 'dark'
      }));
      if (freshData.users && freshData.users.length > 0) {
        setUsers(freshData.users);
      }
      if (freshData.bannerConfig) {
        setBannerConfig(freshData.bannerConfig);
      }
    });

    return () => {
      unsubscribeSync();
    };
  }, []);

  // Monitor online/offline status and automatically upload pending local changes when internet returns
  useEffect(() => {
    const handleOnline = async () => {
      setIsOnline(true);
      showToast('ইন্টারনেট সংযোগ পুনরায় সক্রিয় হয়েছে! 📶');
      
      const hasPendingSync = localStorage.getItem('somiti_needs_sync') === 'true';
      if (hasPendingSync) {
        setIsSyncing(true);
        try {
          const savedMembers = localStorage.getItem('somiti_members_v3');
          const savedCollections = localStorage.getItem('somiti_collections_v3');
          const savedSettings = localStorage.getItem('somiti_settings_v3');
          const savedUsers = localStorage.getItem('somiti_users_v3');
          
          if (savedMembers && savedCollections && savedSettings) {
            const m = JSON.parse(savedMembers);
            const c = JSON.parse(savedCollections);
            const s = JSON.parse(savedSettings);
            const u = savedUsers ? JSON.parse(savedUsers) : users;
            
            showToast('অфলাইনের জমানো তথ্য ক্লাউডে আপলোড করা হচ্ছে...');
            const success = await saveSomitiData({
              members: m,
              collections: c,
              settings: s,
              users: u
            });
            
            if (success) {
              localStorage.removeItem('somiti_needs_sync');
              showToast('সব অফলাইন তথ্য স্বয়ংক্রিয়ভাবে ক্লাউডে সফলভাবে সেভ করা হয়েছে! 🎉');
              
              // Load fresh merged data
              const fresh = await loadSomitiData();
              setMembers(fresh.members);
              setCollections(fresh.collections);
              setSettings(fresh.settings);
              if (fresh.users && fresh.users.length > 0) {
                setUsers(fresh.users);
              }
            }
          }
        } catch (syncErr) {
          console.warn('[Sync] Auto reconnect upload failed:', syncErr);
        } finally {
          setIsSyncing(false);
        }
      } else {
        // Just refresh to make sure we have latest server data
        try {
          const fresh = await loadSomitiData();
          setMembers(fresh.members);
          setCollections(fresh.collections);
          setSettings(fresh.settings);
          if (fresh.users && fresh.users.length > 0) {
            setUsers(fresh.users);
          }
        } catch {}
      }
    };

    const handleOffline = () => {
      setIsOnline(false);
      showToast('নেট সংযোগ বিচ্ছিন্ন! আপনি এখন অফলাইন মোডে আছেন। ⚠️');
    };

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);

    // Initial check in case it transitioned while loading
    if (typeof navigator !== 'undefined' && !navigator.onLine) {
      setIsOnline(false);
    }

    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, [users]);

  useEffect(() => {
    if (isDarkMode) {
      document.documentElement.classList.add('dark');
    } else {
      document.documentElement.classList.remove('dark');
    }
  }, [isDarkMode]);

  useEffect(() => {
    if (settings.themeColor) {
      document.documentElement.setAttribute('data-theme', settings.themeColor);
    }
  }, [settings.themeColor]);

  const refreshCloudData = async () => {
    setIsSyncing(true);
    try {
      const res = await forceSyncFromGoogleSheet();
      setMembers(res.members);
      setCollections(res.collections);
      setSettings((prev) => ({
        ...prev,
        lastSyncedAt: new Date().toLocaleTimeString('bn-BD')
      }));
      showToast(res.message);
    } catch (err: any) {
      showToast('গুগল শিট থেকে তথ্য লাইভ রিফ্রেশ করতে সমস্যা হয়েছে।');
    } finally {
      setIsSyncing(false);
    }
  };

  const handleAddUser = (newUser: Omit<AppUser, 'id' | 'createdAt'>) => {
    const userObj: AppUser = {
      ...newUser,
      id: `usr-${Date.now()}`,
      createdAt: new Date().toISOString()
    };
    const updatedUsers = [...users, userObj];
    setUsers(updatedUsers);
    saveSomitiData({ members, collections, settings, users: updatedUsers });
    showToast(`নতুন ইউজার "${userObj.name}" অ্যাকাউন্ট সফলভাবে তৈরি হয়েছে!`);
  };

  const handleEditUser = (updatedUser: AppUser) => {
    const updatedUsers = users.map((u) => (u.id === updatedUser.id ? updatedUser : u));
    setUsers(updatedUsers);
    saveSomitiData({ members, collections, settings, users: updatedUsers });
    showToast(`ইউজার "${updatedUser.name}" এর তথ্য সফলভাবে পরিবর্তন করা হয়েছে!`);
  };

  const handleDeleteUser = async (userId: string) => {
    const updatedUsers = users.filter((u) => u.id !== userId);
    setUsers(updatedUsers);
    await deleteUserFromServer(userId);
    showToast('ইউজার অ্যাকাউন্টটি সফলভাবে ডিলিট করা হয়েছে!');
  };

  const showToast = (msg: string) => {
    setSyncToast(msg);
    setTimeout(() => setSyncToast(null), 4000);
  };

  const toggleDarkMode = () => {
    setIsDarkMode((prev) => {
      const next = !prev;
      try {
        localStorage.setItem('somiti_theme_mode', next ? 'dark' : 'light');
      } catch (e) {}
      setSettings((s) => ({ ...s, isDarkMode: next }));
      return next;
    });
  };

  const handleSelectThemeColor = (themeColor: ThemeColor) => {
    setSettings((prev) => {
      const next = { ...prev, themeColor };
      saveSomitiData({ members, collections, settings: next, users });
      return next;
    });
  };

  const handleTestWebhook = async () => {
    setIsSyncing(true);
    const webhookUrl = settings.googleAppsScriptUrl || DEFAULT_APPS_SCRIPT_URL;
    const result = await testGoogleSheetWebhookConnection(webhookUrl);
    setIsSyncing(false);
    showToast(result.message);
  };

  // Financial statistics calculations
  let totalLoansDisbursed = 0;
  let totalCollectedAllTime = 0;
  let totalOverdue = 0;
  let totalProfit = 0;

  // Track month-wise positive collections to determine active month dynamically
  const monthSums: Record<string, number> = {};

  members.forEach((m) => {
    totalLoansDisbursed += m.taka;
    totalProfit += Math.round(m.taka * (m.profitRate || 0.20));

    const metrics = getMemberMetrics(m);
    totalCollectedAllTime += metrics.totalPaid;
    totalOverdue += metrics.totalDue;

    if (m.months) {
      Object.entries(m.months).forEach(([k, val]) => {
        if (val && Number(val) > 0) {
          const normK = normalizeMonthKey(k);
          monthSums[normK] = (monthSums[normK] || 0) + Number(val);
        }
      });
    }
  });

  const now = new Date();
  const currentCalendarMonthKey = getMonthKey(now.getMonth(), now.getFullYear());
  const monthsWithCollections = Object.keys(monthSums);
  let activeMonthKey = currentCalendarMonthKey;
  if (!monthSums[currentCalendarMonthKey] || monthSums[currentCalendarMonthKey] === 0) {
    if (monthsWithCollections.length > 0) {
      activeMonthKey = monthsWithCollections[monthsWithCollections.length - 1];
    }
  }

  const currentMonthKey = activeMonthKey;
  const currentMonthCollection = monthSums[activeMonthKey] || 0;
  const currentMonthName = formatMonthKeyBn(activeMonthKey);

  // Handlers
  const handleAddMember = async (newMember: Member) => {
    const updatedMembers = [newMember, ...members];
    setMembers(updatedMembers);
    saveSomitiData({
      members: updatedMembers,
      collections,
      settings,
      users
    });
    showToast(`সদস্য "${newMember.name}" যোগ হচ্ছে ও গুগল শিটে সেভ হচ্ছে... ⏳`);
    const webhookUrl = settings.googleAppsScriptUrl || DEFAULT_APPS_SCRIPT_URL;
    try {
      await postMemberToGoogleSheet(newMember, webhookUrl);
      showToast(`সদস্য "${newMember.name}" সফলভাবে যুক্ত হয়েছেন ও গুগল স্প্রেডশিটে সেভ হয়েছে! ✅`);
    } catch {
      showToast(`সদস্য "${newMember.name}" অ্যাপে সংরক্ষিত হয়েছে! ✅`);
    }
  };

  const handleRecordCollection = (record: CollectionRecord) => {
    const updatedCollections = [record, ...(collections || [])];

    // Update member's month payment with null safety
    const updatedMembers = (members || []).map((m) => {
      if (String(m.id) === String(record.memberId)) {
        const currentMonths = m.months || {};
        const currentMonthPaid = currentMonths[record.monthKey] || 0;
        return {
          ...m,
          months: {
            ...currentMonths,
            [record.monthKey]: currentMonthPaid + Number(record.amount)
          }
        };
      }
      return m;
    });

    setCollections(updatedCollections);
    setMembers(updatedMembers);
    setActiveReceipt(record);

    saveSomitiData({
      members: updatedMembers,
      collections: updatedCollections,
      settings,
      users
    });

    const webhookUrl = settings.googleAppsScriptUrl || DEFAULT_APPS_SCRIPT_URL;
    if (webhookUrl && webhookUrl.startsWith('http')) {
      postCollectionToGoogleSheet(record, webhookUrl)
        .then((success) => {
          if (success) {
            showToast(`৳ ${formatTaka(record.amount)} কিস্তি সফলভাবে আদায় হয়েছে ও গুগল স্প্রেডশিটে সেভ হয়েছে! ✅`);
          } else {
            showToast(`৳ ${formatTaka(record.amount)} কিস্তি অ্যাপে সেভ হয়েছে, তবে গুগল স্প্রেডশিটে পাঠানো যায়নি। ⚠️`);
          }
        })
        .catch(() => {
          showToast(`৳ ${formatTaka(record.amount)} কিস্তি অ্যাপে সেভ হয়েছে, তবে শিটে সিঙ্ক করতে ত্রুটি হয়েছে। ⚠️`);
        });
    } else {
      showToast(`৳ ${formatTaka(record.amount)} কিস্তি সফলভাবে আদায় হয়েছে! ✅`);
    }
  };

  const handleDeleteMember = (memberId: string | number) => {
    if (user.role !== 'admin') {
      showToast('শুধুমাত্র এডমিন সদস্য ডিলিট করতে পারবেন।');
      return;
    }
    const targetMember = members.find((m) => String(m.id) === String(memberId));
    if (!targetMember) return;

    setDeleteModalState({
      isOpen: true,
      title: 'সদস্য স্থায়ীভাবে ডিলিট করুন',
      description: 'আপনি কি নিশ্চিত যে এই সদস্য ও তার সমস্ত কিস্তির ইতিহাস সার্ভার থেকে ডিলিট করতে চান?',
      itemName: `${targetMember.name} (ID: #${targetMember.id})`,
      onConfirm: async () => {
        const updatedMembers = members.filter((m) => String(m.id) !== String(memberId));
        const updatedCollections = collections.filter((c) => String(c.memberId) !== String(memberId));
        setMembers(updatedMembers);
        setCollections(updatedCollections);
        closeModals();

        const webhookUrl = settings.googleAppsScriptUrl || DEFAULT_APPS_SCRIPT_URL;
        await deleteMemberFromServer(memberId, webhookUrl, targetMember.name);
        saveSomitiData({ members: updatedMembers, collections: updatedCollections, settings, users });

        showToast(`সদস্য "${targetMember.name}" এর তথ্য স্প্রেডশিট ও অ্যাপ থেকে স্থায়ীভাবে ডিলিট করা হয়েছে!`);
      }
    });
  };

  const handleDeleteCollection = (record: CollectionRecord) => {
    if (user.role !== 'admin') {
      showToast('শুধুমাত্র এডমিন রসিদ ডিলিট করতে পারবেন।');
      return;
    }

    setDeleteModalState({
      isOpen: true,
      title: 'কিস্তি আদায় রসিদ ডিলিট করুন',
      description: 'আপনি কি নিশ্চিত যে এই কিস্তি সংগ্রহের রসিদটি ডিলিট করতে চান? সদস্যের বকেয়া পুনরায় হিসেব করা হবে।',
      itemName: `রসিদ নং: ${record.receiptNo} (${record.memberName} - ৳${formatTaka(record.amount)})`,
      onConfirm: async () => {
        const updatedCollections = collections.filter((c) => c.id !== record.id);
        let newTotalForMonth = 0;
        const updatedMembers = members.map((m) => {
          if (String(m.id) === String(record.memberId)) {
            const currentMonths = m.months || {};
            const currentPaid = currentMonths[record.monthKey] || 0;
            const newPaid = Math.max(0, currentPaid - record.amount);
            const updatedMonths = { ...currentMonths };
            if (newPaid <= 0) {
              delete updatedMonths[record.monthKey];
            } else {
              updatedMonths[record.monthKey] = newPaid;
            }
            newTotalForMonth = newPaid;
            return {
              ...m,
              months: updatedMonths
            };
          }
          return m;
        });

        setCollections(updatedCollections);
        setMembers(updatedMembers);

        await deleteCollectionFromServer(record.id, updatedMembers, record.receiptNo);
        const webhookUrl = settings.googleAppsScriptUrl || DEFAULT_APPS_SCRIPT_URL;
        postDeleteCollectionToGoogleSheet(record, newTotalForMonth, webhookUrl).catch(() => {});

        showToast(`রসিদ নং ${record.receiptNo} স্থায়ীভাবে ডিলিট করা হয়েছে!`);
      }
    });
  };

  const handleSaveEditCollection = (updatedRecord: CollectionRecord) => {
    if (user.role !== 'admin') {
      showToast('শুধুমাত্র এডমিন কিস্তি এডিট করতে পারবেন।');
      return;
    }

    const oldRecord = collections.find((c) => c.id === updatedRecord.id);
    if (!oldRecord) return;

    // 1. Update collection list
    const updatedCollections = collections.map((c) => (c.id === updatedRecord.id ? updatedRecord : c));

    // 2. Update members' payment history
    const updatedMembers = members.map((m) => {
      let updatedMonths = { ...(m.months || {}) };
      let changed = false;

      // Deduct old collection from old member's month
      if (String(m.id) === String(oldRecord.memberId)) {
        const currentOldMonthPaid = updatedMonths[oldRecord.monthKey] || 0;
        const newOldPaid = Math.max(0, currentOldMonthPaid - oldRecord.amount);
        if (newOldPaid <= 0) {
          delete updatedMonths[oldRecord.monthKey];
        } else {
          updatedMonths[oldRecord.monthKey] = newOldPaid;
        }
        changed = true;
      }

      // Add new collection to new member's month
      if (String(m.id) === String(updatedRecord.memberId)) {
        const currentNewMonthPaid = updatedMonths[updatedRecord.monthKey] || 0;
        const newTotal = currentNewMonthPaid + Number(updatedRecord.amount);
        if (newTotal <= 0) {
          delete updatedMonths[updatedRecord.monthKey];
        } else {
          updatedMonths[updatedRecord.monthKey] = newTotal;
        }
        changed = true;
      }

      if (changed) {
        return {
          ...m,
          months: updatedMonths
        };
      }
      return m;
    });

    const updatedTargetMember = updatedMembers.find((m) => String(m.id) === String(updatedRecord.memberId));
    const newTotalForNewMonth = updatedTargetMember?.months?.[updatedRecord.monthKey] ?? Number(updatedRecord.amount);

    const updatedOldMember = updatedMembers.find((m) => String(m.id) === String(oldRecord.memberId));
    const newTotalForOldMonth = updatedOldMember?.months?.[oldRecord.monthKey] ?? 0;

    setCollections(updatedCollections);
    setMembers(updatedMembers);
    setEditingCollection(null);

    saveSomitiData({
      members: updatedMembers,
      collections: updatedCollections,
      settings,
      users
    });

    const webhookUrl = settings.googleAppsScriptUrl || DEFAULT_APPS_SCRIPT_URL;
    postUpdateCollectionToGoogleSheet({
      updatedRecord,
      oldRecord,
      newTotalForNewMonth,
      newTotalForOldMonth
    }, webhookUrl).catch(() => {});

    showToast(`রসিদ নং ${updatedRecord.receiptNo} এর কিস্তি ৳${formatTaka(updatedRecord.amount)} সফলভাবে আপডেট হয়েছে (শিটে পূর্বের টাকার সাথে যোগ না হয়ে নতুন পরিমাণ প্রতিস্থাপন হয়েছে)! ✅`);
  };

  const handleSaveEditMember = (updatedMember: Member) => {
    if (user.role !== 'admin') {
      showToast('শুধুমাত্র এডমিন সদস্য তথ্য সম্পাদন করতে পারবেন।');
      return;
    }

    const updatedMembers = members.map((m) => (m.id === updatedMember.id ? updatedMember : m));
    setMembers(updatedMembers);
    setEditingMember(null);

    saveSomitiData({
      members: updatedMembers,
      collections,
      settings,
      users
    });

    const webhookUrl = settings.googleAppsScriptUrl || DEFAULT_APPS_SCRIPT_URL;
    postUpdateMemberToGoogleSheet(updatedMember, webhookUrl).catch(() => {});

    showToast(`সদস্য "${updatedMember.name}" এর তথ্য সফলভাবে আপডেট ও গুগল শিটে সংরক্ষিত হয়েছে! ✅`);
  };

  const handleFetchFromGoogleSheet = async () => {
    setIsSyncing(true);
    showToast('গুগল স্প্রেডশিট থেকে সব তথ্য লোড করা হচ্ছে...');
    try {
      const res = await forceSyncFromGoogleSheet();
      setMembers(res.members);
      setCollections(res.collections);
      showToast(res.message);
    } catch (err: any) {
      showToast('গুগল শিট থেকে তথ্য আনতে সমস্যা হয়েছে: ' + (err.message || ''));
    } finally {
      setIsSyncing(false);
    }
  };

  const handleExportAllToGoogleSheet = async () => {
    setIsSyncing(true);
    showToast('সকল সদস্য ও কিস্তির তথ্য গুগল স্প্রেডশিটে ব্যাকআপ পাঠানো হচ্ছে...');
    try {
      const webhookUrl = settings.googleAppsScriptUrl || DEFAULT_APPS_SCRIPT_URL;
      const res = await exportAllDataToGoogleSheet(members, collections, webhookUrl);
      showToast(res.message);
    } catch (err: any) {
      showToast('ব্যাকআপ পাঠাতে ত্রুটি হয়েছে।');
    } finally {
      setIsSyncing(false);
    }
  };

  const handleSaveGoogleSheetUrl = async (sheetUrl: string) => {
    if (user.role !== 'admin') {
      showToast('গুগল শিট লিংক পরিবর্তন করতে এডমিন লগইন প্রয়োজন।');
      setIsLoginOpen(true);
      return;
    }
    const cleanUrl = sheetUrl.trim();
    const normalized = normalizeGoogleSheetCsvUrl(cleanUrl);
    const updated = { ...settings, googleSheetUrl: normalized };
    setSettings(updated);

    if (!normalized) {
      try {
        await fetch('/api/admin/google-config?target=sheet', { method: 'DELETE' });
      } catch (delErr) {
        console.warn('Server delete error:', delErr);
      }
      setMembers([]);
      setCollections([]);
      saveSomitiData({ members: [], collections: [], settings: updated, users, explicitConfigUpdate: true } as any);
      showToast('গুগল শিট লিংক সার্ভার থেকে মুছে ফেলা হয়েছে এবং ড্যাশবোর্ড ০ করা হয়েছে।');
      return;
    }

    // Persist permanently on server
    try {
      await fetch('/api/admin/google-config', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ googleSheetUrl: normalized, updatedBy: user.username || 'admin' })
      });
    } catch (saveErr) {
      console.warn('Server admin config save error:', saveErr);
    }

    saveSomitiData({ members, collections, settings: updated, users, explicitConfigUpdate: true } as any);
    showToast('আপনার গুগল স্প্রেডশিট লিংক সার্ভারে স্থায়ীভাবে সংরক্ষিত হয়েছে! ডাটা লোড করা হচ্ছে... ⏳');
    setIsSyncing(true);
    try {
      const data = await fetchFromGoogleSheet(normalized, settings.googleAppsScriptUrl);
      if (data.members.length > 0) {
        setMembers(data.members);
        setCollections(data.collections);
        saveSomitiData({ members: data.members, collections: data.collections, settings: updated, users });
        showToast(`অভিনন্দন! আপনার গুগল শিট থেকে মোট ${data.members.length} জন সদস্য সফলভাবে লোড হয়েছে! 🎉`);
      } else {
        showToast('গুগল শিট থেকে কোনো সদস্য পাওয়া যায়নি। লিংকটি "Anyone with the link can view" কিনা নিশ্চিত করুন।');
        setMembers([]);
        setCollections([]);
        saveSomitiData({ members: [], collections: [], settings: updated, users });
      }
    } catch (e: any) {
      showToast('শিট থেকে ডাটা লোড করতে সমস্যা হয়েছে: ' + (e.message || ''));
      setMembers([]);
      setCollections([]);
      saveSomitiData({ members: [], collections: [], settings: updated, users });
    } finally {
      setIsSyncing(false);
    }
  };

  const handleSaveWebhookUrl = async (url: string) => {
    if (user.role !== 'admin') {
      showToast('Apps Script লিংক পরিবর্তন করতে এডমিন লগইন প্রয়োজন।');
      setIsLoginOpen(true);
      return;
    }
    const cleanUrl = url.trim();
    const updated = { ...settings, googleAppsScriptUrl: cleanUrl };
    setSettings(updated);

    if (!cleanUrl) {
      try {
        await fetch('/api/admin/google-config?target=script', { method: 'DELETE' });
      } catch (delErr) {
        console.warn('Server delete script url error:', delErr);
      }
      saveSomitiData({ members, collections, settings: updated, users, explicitConfigUpdate: true } as any);
      showToast('Apps Script Web App URL সার্ভার থেকে মুছে ফেলা হয়েছে।');
      return;
    }

    try {
      await fetch('/api/admin/google-config', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ googleAppsScriptUrl: cleanUrl, updatedBy: user.username || 'admin' })
      });
    } catch (saveErr) {
      console.warn('Server admin script save error:', saveErr);
    }

    saveSomitiData({ members, collections, settings: updated, users, explicitConfigUpdate: true } as any);
    showToast('গুগল স্প্রেডশিট Apps Script URL সার্ভারে স্থায়ীভাবে সংরক্ষিত হয়েছে! অ্যাপ ক্যাশ ক্লিয়ার বা আপডেট করলেও এটি ডিলিট হবে না। 🎉');
  };

  const handleClearCacheAndReload = async () => {
    setIsSyncing(true);
    showToast('আগের ক্যাশ ক্লিয়ার করে সরাসরি গুগল স্প্রেডশিট থেকে ফ্রেশ ডাটা আনা হচ্ছে...');
    try {
      clearLocalCache();
      const res = await forceSyncFromGoogleSheet();
      setMembers(res.members);
      setCollections(res.collections);
      showToast(`সফলভাবে ক্যাশ ক্লিয়ার হয়েছে! গুগল শিট থেকে ${res.members.length} জন সদস্য প্রদর্শিত হচ্ছে। 🎉`);
    } catch (err: any) {
      showToast('গুগল শিট থেকে তথ্য আনতে সমস্যা হয়েছে: ' + (err.message || ''));
    } finally {
      setIsSyncing(false);
    }
  };

  const handleResetData = async () => {
    if (window.confirm('আপনি কি গুগল সীটের মূল ডেমো ডেটা পুনরায় লোড করতে চান?')) {
      setMembers(INITIAL_MEMBERS);
      setCollections(INITIAL_COLLECTIONS);
      setSettings(INITIAL_SETTINGS);
      localStorage.removeItem('somiti_members_v3');
      localStorage.removeItem('somiti_collections_v3');
      localStorage.removeItem('somiti_settings_v3');
      localStorage.removeItem('somiti_last_updated_v3');
      localStorage.removeItem('somiti_deleted_member_ids_v3');
      localStorage.removeItem('somiti_deleted_collection_ids_v3');
      try {
        await fetch('/api/somiti/reset', { method: 'POST' });
      } catch {}
      showToast('ডেমো ডেটা রিসেট হয়েছে');
    }
  };

  const handleUpdateMemberSavings = (
    memberId: string | number,
    newBalance: number,
    tx: SavingsTransaction
  ) => {
    const updatedMembers = members.map((m) =>
      String(m.id) === String(memberId) ? { ...m, savingsBalance: newBalance } : m
    );
    const updatedSavings = [tx, ...savingsTransactions];
    setMembers(updatedMembers);
    setSavingsTransactions(updatedSavings);
    saveSomitiData({
      members: updatedMembers,
      collections,
      settings,
      users,
      savingsTransactions: updatedSavings,
      dpsTransactions,
      cashClosings
    });
    showToast(`৳ ${formatTaka(tx.amount)} ${tx.type === 'deposit' ? 'সঞ্চয় জমা' : 'সঞ্চয় উত্তোলন'} সফলভাবে সংরক্ষিত হয়েছে! ✅`);
  };

  const handleUpdateMemberDps = (
    memberId: string | number,
    dpsAccount: DpsAccount,
    tx?: DpsTransaction
  ) => {
    const updatedMembers = members.map((m) =>
      String(m.id) === String(memberId) ? { ...m, dpsAccount } : m
    );
    const updatedDps = tx ? [tx, ...dpsTransactions] : dpsTransactions;
    setMembers(updatedMembers);
    setDpsTransactions(updatedDps);
    saveSomitiData({
      members: updatedMembers,
      collections,
      settings,
      users,
      savingsTransactions,
      dpsTransactions: updatedDps,
      cashClosings
    });
    showToast(tx ? `৳ ${formatTaka(tx.amount)} ডিপিএস কিস্তি জমা হয়েছে! ✅` : 'নতুন ডিপিএস স্কিম সফলভাবে চালু হয়েছে! ✅');
  };

  const handleSaveCashClosing = (closing: CashClosingRecord) => {
    const existingIdx = cashClosings.findIndex(
      (c) => c.date === closing.date && c.collectorName === closing.collectorName
    );
    let updatedClosings: CashClosingRecord[];
    if (existingIdx >= 0) {
      updatedClosings = [...cashClosings];
      updatedClosings[existingIdx] = closing;
    } else {
      updatedClosings = [closing, ...cashClosings];
    }
    setCashClosings(updatedClosings);
    saveSomitiData({
      members,
      collections,
      settings,
      users,
      savingsTransactions,
      dpsTransactions,
      cashClosings: updatedClosings
    });
    showToast(`তারিখ: ${closing.date} এর ক্যাশ ক্লোজিং হ্যান্ড-ওভার ভেরিফিকেশন সংরক্ষিত হয়েছে! 🚴`);
  };

  const handleOpenPassbook = (member: Member) => {
    setPassbookTargetMember(member);
    setIsPassbookOpen(true);
  };

  const handleOpenMonthlyStatement = (member?: Member | null) => {
    setMonthlyStatementTargetMember(member || members[0] || null);
    setIsMonthlyStatementOpen(true);
  };

  // Filtered members list
  const filteredMembers = members.filter((m) => {
    const metrics = getMemberMetrics(m);
    if (statusFilter !== 'all' && metrics.status !== statusFilter) {
      return false;
    }
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      return (
        m.name.toLowerCase().includes(q) ||
        m.phone.includes(q) ||
        m.address.toLowerCase().includes(q) ||
        String(m.id).toLowerCase().includes(q)
      );
    }
    return true;
  });

  return (
    <div className="min-h-screen bg-slate-100 dark:bg-slate-950 text-slate-800 dark:text-slate-100 transition-colors duration-200 flex flex-col font-sans">
      {/* Offline Status Banner */}
      {!isOnline && (
        <div className="sticky top-0 z-50 bg-amber-500 dark:bg-amber-600 text-amber-950 dark:text-amber-50 px-4 py-2.5 text-center text-xs font-semibold flex items-center justify-center gap-2 shadow-md transition-all">
          <WifiOff className="w-4.5 h-4.5 shrink-0 text-amber-950 dark:text-amber-50 animate-pulse" />
          <span>আপনার ইন্টারনেট সংযোগ বিচ্ছিন্ন! ⚠️ বর্তমানে অফলাইন মোডে আছেন। নতুন জমা ও পরিবর্তন ফোনে সংরক্ষিত হবে এবং নেট আসলে অটো ক্লাউডে আপলোড হবে।</span>
        </div>
      )}

      {/* Toast Alert */}
      {syncToast && (
        <div className="fixed top-20 right-4 z-50 bg-slate-900 text-white px-4 py-3 rounded-2xl shadow-2xl flex items-center gap-2.5 text-xs font-semibold border border-slate-700 animate-bounce">
          <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
          <span>{syncToast}</span>
        </div>
      )}

      {/* Top Application Header */}
      <Header
        settings={settings}
        user={user}
        isSyncing={isSyncing}
        onOpenDrawer={openDrawer}
        onToggleTheme={toggleDarkMode}
        onRefresh={refreshCloudData}
        onOpenCollectModal={() => openQuickCollect(null)}
        onOpenLogin={() => {
          setIsLoginOpen(true);
          window.history.pushState({ modal: 'login' }, '', '#login');
        }}
        onOpenLogout={() => {
          setIsLogoutOpen(true);
          window.history.pushState({ modal: 'logout' }, '', '#logout');
        }}
      />

      {/* Slide-out Drawer */}
      <Drawer
        isOpen={isDrawerOpen}
        onClose={closeModals}
        settings={settings}
        user={user}
        isSyncing={isSyncing}
        onNavigate={(tab) => {
          navigateToSection(tab);
          closeModals();
        }}
        onSelectThemeColor={handleSelectThemeColor}
        onToggleDarkMode={toggleDarkMode}
        onSyncGoogleSheet={refreshCloudData}
        onExportToGoogleSheet={handleExportAllToGoogleSheet}
        onOpenBannerManager={() => {
          setIsDrawerOpen(false);
          setIsBannerManagerOpen(true);
        }}
        onOpenAppsScriptModal={() => {
          setIsDrawerOpen(false);
          setIsAppsScriptModalOpen(true);
        }}
        onOpenLogin={() => {
          setIsLoginOpen(true);
          window.history.pushState({ modal: 'login' }, '', '#login');
        }}
        onOpenLogout={() => {
          setIsLogoutOpen(true);
          window.history.pushState({ modal: 'logout' }, '', '#logout');
        }}
      />

      {/* Main Application Container */}
      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 py-5 sm:py-6 space-y-6 pb-28 md:pb-12">
        {/* Tab Navigation Strip (Hidden on Mobile view as requested) */}
        <div className="hidden md:flex items-center justify-between border-b border-slate-200 dark:border-slate-800 overflow-x-auto pb-2 gap-2 custom-scroll no-print">
          <div className="flex items-center gap-1.5 sm:gap-2">
            <button
              onClick={() => navigateToSection('dashboard')}
              className={`px-3.5 py-2.5 rounded-2xl font-bold text-xs sm:text-sm transition flex items-center gap-2 ${
                activeTab === 'dashboard'
                  ? 'bg-blue-600 text-white shadow-md'
                  : 'text-slate-600 dark:text-slate-400 hover:bg-slate-200 dark:hover:bg-slate-800'
              }`}
            >
              <LayoutDashboard className="w-4 h-4" />
              <span>বোর্ড (ড্যাশবোর্ড)</span>
            </button>

            <button
              onClick={() => navigateToSection('members')}
              className={`px-3.5 py-2.5 rounded-2xl font-bold text-xs sm:text-sm transition flex items-center gap-2 ${
                activeTab === 'members'
                  ? 'bg-blue-600 text-white shadow-md'
                  : 'text-slate-600 dark:text-slate-400 hover:bg-slate-200 dark:hover:bg-slate-800'
              }`}
            >
              <Users className="w-4 h-4" />
              <span>সদস্য তালিকা ({members.length})</span>
            </button>

            <button
              onClick={() => navigateToSection('savings')}
              className={`px-3.5 py-2.5 rounded-2xl font-bold text-xs sm:text-sm transition flex items-center gap-2 ${
                activeTab === 'savings'
                  ? 'bg-emerald-600 text-white shadow-md'
                  : 'text-slate-600 dark:text-slate-400 hover:bg-emerald-50 dark:hover:bg-emerald-950/40 hover:text-emerald-600'
              }`}
            >
              <PiggyBank className="w-4 h-4 text-emerald-500" />
              <span>সঞ্চয় ও ডিপিএস</span>
            </button>

            <button
              onClick={() => navigateToSection('collector')}
              className={`px-3.5 py-2.5 rounded-2xl font-bold text-xs sm:text-sm transition flex items-center gap-2 ${
                activeTab === 'collector'
                  ? 'bg-indigo-600 text-white shadow-md'
                  : 'text-slate-600 dark:text-slate-400 hover:bg-indigo-50 dark:hover:bg-indigo-950/40 hover:text-indigo-600'
              }`}
            >
              <Bike className="w-4 h-4 text-indigo-500" />
              <span>মাঠকর্মী ও এলাকা</span>
            </button>

            <button
              onClick={() => navigateToSection('calculator')}
              className={`px-3.5 py-2.5 rounded-2xl font-bold text-xs sm:text-sm transition flex items-center gap-2 ${
                activeTab === 'calculator'
                  ? 'bg-blue-600 text-white shadow-md'
                  : 'text-slate-600 dark:text-slate-400 hover:bg-slate-200 dark:hover:bg-slate-800'
              }`}
            >
              <Calculator className="w-4 h-4" />
              <span>ঋণ ক্যালকুলেটর</span>
            </button>

            <button
              onClick={() => navigateToSection('profit')}
              className={`px-3.5 py-2.5 rounded-2xl font-bold text-xs sm:text-sm transition flex items-center gap-2 ${
                activeTab === 'profit'
                  ? 'bg-blue-600 text-white shadow-md'
                  : 'text-slate-600 dark:text-slate-400 hover:bg-slate-200 dark:hover:bg-slate-800'
              }`}
            >
              <TrendingUp className="w-4 h-4" />
              <span>লাভের হিসাব</span>
            </button>

            <button
              onClick={() => navigateToSection('reports')}
              className={`px-3.5 py-2.5 rounded-2xl font-bold text-xs sm:text-sm transition flex items-center gap-2 ${
                activeTab === 'reports'
                  ? 'bg-blue-600 text-white shadow-md'
                  : 'text-slate-600 dark:text-slate-400 hover:bg-slate-200 dark:hover:bg-slate-800'
              }`}
            >
              <FileText className="w-4 h-4" />
              <span>রিপোর্ট ও গ্রাফ</span>
            </button>

            <button
              onClick={() => navigateToSection('history')}
              className={`px-3.5 py-2.5 rounded-2xl font-bold text-xs sm:text-sm transition flex items-center gap-2 ${
                activeTab === 'history'
                  ? 'bg-blue-600 text-white shadow-md'
                  : 'text-slate-600 dark:text-slate-400 hover:bg-slate-200 dark:hover:bg-slate-800'
              }`}
            >
              <History className="w-4 h-4" />
              <span>জমার ইতিহাস ({collections.length})</span>
            </button>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={refreshCloudData}
              disabled={isSyncing}
              title="ক্লাউড ডাটাবেস থেকে তথ্য রিফ্রেশ করুন"
              className="p-2 text-slate-500 hover:text-blue-600 dark:hover:text-blue-400 rounded-xl hover:bg-slate-200 dark:hover:bg-slate-800 transition"
            >
              <RotateCcw className={`w-4 h-4 ${isSyncing ? 'animate-spin text-blue-600' : ''}`} />
            </button>
          </div>
        </div>

        {/* 1. DASHBOARD VIEW: Fast Quick Access Hub */}
        {activeTab === 'dashboard' && (
          <div className="space-y-6">
            {/* Top 4 Operational Metrics (Interactive, click opens dedicated view) */}
            <StatsCards
              currentMonthCollection={currentMonthCollection}
              currentMonthName={currentMonthName}
              totalLoansDisbursed={totalLoansDisbursed}
              totalCollectedAllTime={totalCollectedAllTime}
              totalOverdue={totalOverdue}
              totalProfit={totalProfit}
              memberCount={members.length}
              onFilterClick={(type) => {
                if (type === 'monthlyPaid') navigateToSection('monthlyPaid');
                else if (type === 'today') navigateToSection('reports');
                else if (type === 'total') navigateToSection('totalPaid');
                else if (type === 'due') navigateToSection('dueList');
                else if (type === 'members') navigateToSection('members');
                else if (type === 'profit') navigateToSection('profit');
              }}
            />

            {/* Banner Slider & Advertisement Section - Placed right below the top 4 cards and above the remaining cards */}
            <BannerSlider
              bannerConfig={bannerConfig}
              isAdmin={user.role === 'admin'}
              onOpenBannerManager={() => setIsBannerManagerOpen(true)}
              onNavigate={navigateToSection}
            />

            {/* Quick Action Buttons Grid (Remaining cards below the banner) */}
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
              <button
                onClick={() => navigateToSection('todayPaid')}
                className="p-3.5 sm:p-4 rounded-3xl bg-gradient-to-br from-emerald-500 to-teal-600 text-white text-left shadow-sm hover:shadow-md transition space-y-2 group"
              >
                <div className="w-9 h-9 sm:w-10 sm:h-10 rounded-2xl bg-white/20 flex items-center justify-center group-hover:scale-110 transition">
                  <HandCoins className="w-5 h-5" />
                </div>
                <div>
                  <h4 className="font-bold text-xs sm:text-sm">আজকের কিস্তি</h4>
                  <p className="text-[10px] text-emerald-100">আজকের আদায় খাতা</p>
                </div>
              </button>

              <button
                onClick={() => navigateToSection('savings')}
                className="p-3.5 sm:p-4 rounded-3xl bg-gradient-to-br from-teal-600 to-emerald-700 text-white text-left shadow-sm hover:shadow-md transition space-y-2 group border border-emerald-400/30"
              >
                <div className="w-9 h-9 sm:w-10 sm:h-10 rounded-2xl bg-white/20 flex items-center justify-center group-hover:scale-110 transition">
                  <PiggyBank className="w-5 h-5" />
                </div>
                <div>
                  <h4 className="font-bold text-xs sm:text-sm">সঞ্চয় ও ডিপিএস</h4>
                  <p className="text-[10px] text-emerald-100">জমা-উত্তোলন ও স্কিম</p>
                </div>
              </button>

              <button
                onClick={() => navigateToSection('collector')}
                className="p-3.5 sm:p-4 rounded-3xl bg-gradient-to-br from-indigo-600 to-violet-700 text-white text-left shadow-sm hover:shadow-md transition space-y-2 group border border-indigo-400/30"
              >
                <div className="w-9 h-9 sm:w-10 sm:h-10 rounded-2xl bg-white/20 flex items-center justify-center group-hover:scale-110 transition">
                  <Bike className="w-5 h-5" />
                </div>
                <div>
                  <h4 className="font-bold text-xs sm:text-sm">মাঠকর্মী মোড</h4>
                  <p className="text-[10px] text-indigo-100">এলাকা ফিল্টার ও ক্লোজিং</p>
                </div>
              </button>

              <button
                onClick={() => navigateToSection('dailyReport')}
                className="p-3.5 sm:p-4 rounded-3xl bg-gradient-to-br from-blue-600 to-indigo-600 text-white text-left shadow-sm hover:shadow-md transition space-y-2 group"
              >
                <div className="w-9 h-9 sm:w-10 sm:h-10 rounded-2xl bg-white/20 flex items-center justify-center group-hover:scale-110 transition">
                  <Calendar className="w-5 h-5" />
                </div>
                <div>
                  <h4 className="font-bold text-xs sm:text-sm">দৈনিক রিপোর্ট</h4>
                  <p className="text-[10px] text-blue-100">তারিখভিত্তিক আদায়</p>
                </div>
              </button>

              <button
                onClick={() => navigateToSection('reports')}
                className="p-3.5 sm:p-4 rounded-3xl bg-gradient-to-br from-purple-600 to-pink-600 text-white text-left shadow-sm hover:shadow-md transition space-y-2 group"
              >
                <div className="w-9 h-9 sm:w-10 sm:h-10 rounded-2xl bg-white/20 flex items-center justify-center group-hover:scale-110 transition">
                  <FileText className="w-5 h-5" />
                </div>
                <div>
                  <h4 className="font-bold text-xs sm:text-sm">মাসিক রিপোর্ট</h4>
                  <p className="text-[10px] text-purple-100">মাসিক হিসাব ও গ্রাফ</p>
                </div>
              </button>

              <button
                onClick={() => navigateToSection('calculator')}
                className="p-3.5 sm:p-4 rounded-3xl bg-gradient-to-br from-amber-500 to-orange-600 text-white text-left shadow-sm hover:shadow-md transition space-y-2 group"
              >
                <div className="w-9 h-9 sm:w-10 sm:h-10 rounded-2xl bg-white/20 flex items-center justify-center group-hover:scale-110 transition">
                  <Calculator className="w-5 h-5" />
                </div>
                <div>
                  <h4 className="font-bold text-xs sm:text-sm">ঋণ ক্যালকুলেটর</h4>
                  <p className="text-[10px] text-amber-100">১০ মাস মেয়াদে ২০% লাভ</p>
                </div>
              </button>
            </div>
          </div>
        )}

        {/* 2. MEMBERS DIRECTORY */}
        {activeTab === 'members' && (
          <section className="space-y-4">
            <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
              <div className="relative flex-1">
                <Search className="w-4 h-4 absolute left-3.5 top-3 text-slate-400" />
                <input
                  type="text"
                  placeholder="সদস্যের নাম, মোবাইল নম্বর, বা ঠিকানা দিয়ে খুঁজুন..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="w-full pl-10 pr-4 py-2.5 bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800 rounded-2xl text-sm font-medium focus:ring-2 focus:ring-blue-500 focus:outline-none shadow-sm"
                />
              </div>

              <div className="flex items-center gap-2">
                <select
                  value={statusFilter}
                  onChange={(e) => setStatusFilter(e.target.value as any)}
                  className="px-3.5 py-2.5 bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800 rounded-2xl text-xs sm:text-sm font-semibold focus:ring-2 focus:ring-blue-500 shadow-sm"
                >
                  <option value="all">সব সদস্য ({members.length})</option>
                  <option value="due">বকেয়া আছে</option>
                  <option value="partial">আংশিক জমা</option>
                  <option value="paid">পরিশোধিত</option>
                </select>

                <button
                  onClick={openAddMember}
                  className="flex items-center gap-1.5 px-4 py-2.5 rounded-2xl bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs sm:text-sm shadow-md transition whitespace-nowrap"
                >
                  <UserPlus className="w-4 h-4" />
                  <span>নতুন সদস্য</span>
                </button>
              </div>
            </div>

            {filteredMembers.length === 0 ? (
              <div className="bg-white dark:bg-slate-900 rounded-3xl p-12 text-center border border-slate-200 dark:border-slate-800 space-y-3">
                <Users className="w-12 h-12 text-slate-300 dark:text-slate-700 mx-auto" />
                <h3 className="font-bold text-lg text-slate-700 dark:text-slate-300">
                  কোনো সদস্য পাওয়া যায়নি
                </h3>
                <p className="text-xs text-slate-400">
                  অনুগ্রহ করে অন্য কোনো নাম বা ফিল্টার দিয়ে চেষ্টা করুন অথবা নতুন সদস্য যুক্ত করুন
                </p>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {filteredMembers.map((member) => (
                  <MemberCard
                    key={member.id}
                    member={member}
                    onSelect={openMemberDetail}
                    onQuickCollect={openQuickCollect}
                    onPreviewImage={(m) => setPreviewImageMember(m)}
                    onOpenMonthlyStatement={handleOpenMonthlyStatement}
                  />
                ))}
              </div>
            )}
          </section>
        )}

        {/* 3. SUBPAGE: আজকের কিস্তি সংগ্রহ */}
        {activeTab === 'todayPaid' && (
          <DailyReportView
            title="আজকের কিস্তি সংগ্রহ"
            subtitle="আজকের আদায়ের সঠিক বিবরণ ও হিসাব"
            collections={collections}
            members={members}
            isAdmin={user.role === 'admin'}
            initialFilter="today"
            onBack={() => (window.history.length > 1 ? window.history.back() : navigateToSection('dashboard'))}
            onViewReceipt={openReceipt}
            onEditCollection={(col) => setEditingCollection(col)}
            onDeleteCollection={handleDeleteCollection}
            onQuickCollect={() => setIsCollectModalOpen(true)}
            onPreviewImage={(m) => setPreviewImageMember(m)}
          />
        )}

        {/* 4. SUBPAGE: সকল জমা (Total Paid View) */}
        {activeTab === 'totalPaid' && (
          <TotalPaidView
            members={members}
            currentMonthKey={currentMonthKey}
            onBack={() => (window.history.length > 1 ? window.history.back() : navigateToSection('dashboard'))}
            onSelectMember={openMemberDetail}
            onPreviewImage={(m) => setPreviewImageMember(m)}
          />
        )}

        {/* 5. SUBPAGE: বকেয়া তালিকা (Due Members View) */}
        {activeTab === 'dueList' && (
          <DueListView
            members={members}
            currentMonthKey={currentMonthKey}
            onBack={() => (window.history.length > 1 ? window.history.back() : navigateToSection('dashboard'))}
            onSelectMember={openMemberDetail}
            onQuickCollect={openQuickCollect}
          />
        )}

        {/* 6. SUBPAGE: দৈনিক রিপোর্ট (সব আদায় ডিফল্ট সিলেক্ট থাকবে) */}
        {activeTab === 'dailyReport' && (
          <DailyReportView
            title="দৈনিক কিস্তি আদায়ের রিপোর্ট"
            subtitle="সকল তারিখের আদায়ের পূর্ণাঙ্গ হিসাব"
            collections={collections}
            members={members}
            isAdmin={user.role === 'admin'}
            initialFilter="all"
            onBack={() => (window.history.length > 1 ? window.history.back() : navigateToSection('dashboard'))}
            onViewReceipt={openReceipt}
            onEditCollection={(col) => setEditingCollection(col)}
            onDeleteCollection={handleDeleteCollection}
            onQuickCollect={() => setIsCollectModalOpen(true)}
            onPreviewImage={(m) => setPreviewImageMember(m)}
          />
        )}

        {/* 7. LOAN CALCULATOR */}
        {activeTab === 'calculator' && <LoanCalculator />}

        {/* 8. PROFIT ANALYTICS */}
        {activeTab === 'profit' && <ProfitAnalytics members={members} />}

        {/* 9. REPORTS & BAR CHART */}
        {activeTab === 'monthlyPaid' && (
          <MonthlyPaidView
            members={members}
            onBack={() => navigateToSection('dashboard')}
            onSelectMember={openMemberDetail}
            currentMonthKey={currentMonthKey}
            onPreviewImage={(m) => setPreviewImageMember(m)}
          />
        )}
        {activeTab === 'reports' && (
          <ReportsView members={members} collections={collections} />
        )}

        {/* 10. COLLECTION HISTORY */}
        {activeTab === 'history' && (
          <section className="bg-white dark:bg-slate-900 p-6 rounded-3xl border border-slate-200 dark:border-slate-800 shadow-sm space-y-4">
            <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-4">
              <div>
                <h2 className="text-lg font-bold text-slate-900 dark:text-white flex items-center gap-2">
                  <History className="w-5 h-5 text-emerald-600" />
                  <span>কিস্তি আদায়ের ইতিহাস ও রসিদ তালিকা</span>
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  সমিতির সর্বমোট আদায়ের রসিদসমূহ
                </p>
              </div>
              <span className="text-xs font-bold text-emerald-600 bg-emerald-50 dark:bg-emerald-950/60 px-3 py-1 rounded-full border border-emerald-200 dark:border-emerald-800">
                মোট {collections.length} টি রসিদ
              </span>
            </div>

            <div className="border border-slate-200 dark:border-slate-800 rounded-2xl overflow-hidden shadow-sm">
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs sm:text-sm">
                  <thead className="bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 font-semibold uppercase text-[11px] tracking-wider">
                    <tr>
                      <th className="py-3 px-4">রসিদ নং</th>
                      <th className="py-3 px-4">তারিখ</th>
                      <th className="py-3 px-4">সদস্যের নাম</th>
                      <th className="py-3 px-4">কিস্তির মাস</th>
                      <th className="py-3 px-4">মাধ্যম</th>
                      <th className="py-3 px-4 text-right">আদায়ের পরিমাণ</th>
                      <th className="py-3 px-4 text-center">রসিদ দেখুন</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800 font-medium">
                    {collections.map((col) => (
                      <tr key={col.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                        <td className="py-3 px-4 font-mono font-bold text-blue-600">
                          {col.receiptNo}
                        </td>
                        <td className="py-3 px-4 text-slate-500 font-semibold">{formatCollectionDate(col.date)}</td>
                        <td className="py-3 px-4 font-bold text-slate-900 dark:text-white">
                          {col.memberName}
                        </td>
                        <td className="py-3 px-4 text-slate-600 dark:text-slate-300">
                          {col.monthKey}
                        </td>
                        <td className="py-3 px-4">
                          <span className="px-2 py-0.5 rounded-full text-xs font-bold bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300">
                            {col.paymentMethod}
                          </span>
                        </td>
                        <td className="py-3 px-4 text-right font-extrabold text-emerald-600">
                          {formatTaka(col.amount)}
                        </td>
                        <td className="py-3 px-4 text-center">
                          <div className="flex items-center justify-center gap-1.5">
                            <button
                              onClick={() => openReceipt(col)}
                              className="px-3 py-1 bg-slate-100 dark:bg-slate-800 hover:bg-blue-600 hover:text-white rounded-lg text-xs font-semibold transition"
                            >
                              রসিদ
                            </button>
                            {user.role === 'admin' && (
                              <>
                                <button
                                  onClick={() => setEditingCollection(col)}
                                  className="p-1.5 text-blue-600 hover:bg-blue-50 dark:hover:bg-blue-950/60 rounded-lg transition"
                                  title="রসিদ এডিট করুন"
                                >
                                  <Edit3 className="w-4 h-4" />
                                </button>
                                <button
                                  onClick={() => handleDeleteCollection(col)}
                                  className="p-1.5 text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/60 rounded-lg transition"
                                  title="রসিদ ডিলিট করুন"
                                >
                                  <Trash2 className="w-4 h-4" />
                                </button>
                              </>
                            )}
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </section>
        )}
        {/* 11. USER MANAGEMENT & ADMIN PANEL */}
        {activeTab === 'users' && user.role === 'admin' && (
          <UserManagement
            users={users}
            currentUsername={user.username}
            onAddUser={handleAddUser}
            onEditUser={handleEditUser}
            onDeleteUser={handleDeleteUser}
          />
        )}

        {/* 12. SAVINGS & DPS SYSTEM VIEW */}
        {activeTab === 'savings' && (
          <SavingsView
            members={members}
            savingsTransactions={savingsTransactions}
            dpsTransactions={dpsTransactions}
            settings={settings}
            collectorName={settings.collectorName}
            onUpdateMemberSavings={handleUpdateMemberSavings}
            onUpdateMemberDps={handleUpdateMemberDps}
            onOpenPassbook={handleOpenPassbook}
            user={user}
            onOpenLoginModal={() => setIsLoginOpen(true)}
          />
        )}

        {/* 13. FIELD COLLECTOR & AREA MODE VIEW */}
        {activeTab === 'collector' && (
          <FieldCollectorView
            members={members}
            collections={collections}
            savingsTransactions={savingsTransactions}
            dpsTransactions={dpsTransactions}
            cashClosings={cashClosings}
            settings={settings}
            collectorName={settings.collectorName}
            onQuickCollectLoan={openQuickCollect}
            onQuickCollectSavings={(_m) => {
              navigateToSection('savings');
            }}
            onSaveCashClosing={handleSaveCashClosing}
            onOpenPassbook={handleOpenPassbook}
          />
        )}
      </main>

      {/* Mobile Bottom Navigation Bar */}
      <BottomNav
        activeKey={
          (isDrawerOpen
            ? 'menu'
            : isCollectModalOpen
            ? 'deposit'
            : activeTab === 'members'
            ? 'members'
            : activeTab === 'profit'
            ? 'profit'
            : ['savings', 'collector', 'reports', 'history', 'calculator', 'users'].includes(activeTab)
            ? 'menu'
            : 'board') as BottomNavKey
        }
        onBoard={() => navigateToSection('dashboard')}
        onMembers={() => navigateToSection('members')}
        onDeposit={() => openQuickCollect(null)}
        onProfit={() => navigateToSection('profit')}
        onMenu={openDrawer}
      />

      {/* MODALS */}
      {/* 1. Member Profile & Detailed Statement */}
      <MemberDetailModal
        member={selectedMember}
        isAdmin={user.role === 'admin'}
        onClose={closeModals}
        onCollect={openQuickCollect}
        onEditMember={(m) => setEditingMember(m)}
        onDeleteMember={handleDeleteMember}
        onPreviewImage={(m) => setPreviewImageMember(m)}
        onOpenPassbook={handleOpenPassbook}
        onOpenMonthlyStatement={handleOpenMonthlyStatement}
      />

      {/* 1b. Member Passbook & Full Account Ledger Modal */}
      <PassbookModal
        isOpen={isPassbookOpen}
        member={passbookTargetMember}
        settings={settings}
        collections={collections}
        savingsTransactions={savingsTransactions}
        dpsTransactions={dpsTransactions}
        onClose={() => {
          setIsPassbookOpen(false);
          setPassbookTargetMember(null);
        }}
      />

      {/* 1c. Individual Member Monthly Statement Modal */}
      <MonthlyMemberStatementModal
        isOpen={isMonthlyStatementOpen}
        member={monthlyStatementTargetMember}
        members={members}
        settings={settings}
        collections={collections}
        savingsTransactions={savingsTransactions}
        dpsTransactions={dpsTransactions}
        onClose={() => {
          setIsMonthlyStatementOpen(false);
          setMonthlyStatementTargetMember(null);
        }}
        onSelectMember={(m) => setMonthlyStatementTargetMember(m)}
      />

      {/* 2. Collect Installment Entry */}
      <CollectModal
        isOpen={isCollectModalOpen}
        members={members}
        preSelectedMember={collectTargetMember}
        collectorName={settings.collectorName}
        onClose={closeModals}
        onSubmit={handleRecordCollection}
      />

      {/* 3. Add New Borrower / Member */}
      <AddMemberModal
        isOpen={isAddMemberOpen}
        onClose={closeModals}
        onAddMember={handleAddMember}
        members={members}
      />

      {/* 4. Payment Money Receipt */}
      <ReceiptModal
        record={activeReceipt}
        settings={settings}
        onClose={closeModals}
      />



      {/* 6. User Login */}
      <LoginModal
        isOpen={isLoginOpen}
        users={users}
        onClose={closeModals}
        onLoginSuccess={(newSession) => {
          setUser(newSession);
          try {
            localStorage.setItem('somiti_user_session', JSON.stringify(newSession));
          } catch (e) {}
          showToast(`স্বাগতম, ${newSession.name}!`);
        }}
      />

      {/* 7. Logout Confirmation */}
      <LogoutModal
        isOpen={isLogoutOpen}
        onClose={closeModals}
        onConfirm={() => {
          setUser({
            username: '',
            name: 'লগআউট অবস্থা',
            role: 'viewer',
            isLoggedIn: false
          });
          localStorage.removeItem('somiti_user_session');
          showToast('সফলভাবে লগআউট করা হয়েছে');
        }}
      />
      {/* 8. Edit Collection Entry Modal (Admin) */}
      <EditCollectionModal
        isOpen={Boolean(editingCollection)}
        record={editingCollection}
        members={members}
        onClose={() => setEditingCollection(null)}
        onSave={handleSaveEditCollection}
      />

      {/* 8b. Edit Member Info Modal (Admin) */}
      <EditMemberModal
        isOpen={Boolean(editingMember)}
        member={editingMember}
        onClose={() => setEditingMember(null)}
        onSave={handleSaveEditMember}
      />

      {/* 9. Custom Confirm Delete Modal */}
      <ConfirmDeleteModal
        isOpen={deleteModalState.isOpen}
        title={deleteModalState.title}
        description={deleteModalState.description}
        itemName={deleteModalState.itemName}
        onClose={() => setDeleteModalState((prev) => ({ ...prev, isOpen: false }))}
        onConfirm={deleteModalState.onConfirm}
      />

      {/* 10. Member Photo Preview Modal */}
      <ImagePreviewModal
        member={previewImageMember}
        onClose={() => setPreviewImageMember(null)}
      />

      {/* 11. Banner Ads & Slider Manager Modal (Admin) */}
      <BannerManagerModal
        isOpen={isBannerManagerOpen}
        onClose={closeModals}
        bannerConfig={bannerConfig}
        onSaveConfig={handleSaveBannerConfig}
      />

      {/* 12. Google Spreadsheet Apps Script Modal */}
      <GoogleAppsScriptModal
        isOpen={isAppsScriptModalOpen}
        onClose={() => setIsAppsScriptModalOpen(false)}
        currentWebhookUrl={settings.googleAppsScriptUrl}
        currentSheetUrl={settings.googleSheetUrl}
        onSaveWebhookUrl={handleSaveWebhookUrl}
        onSaveSheetUrl={handleSaveGoogleSheetUrl}
        onFetchFromSheet={handleFetchFromGoogleSheet}
        onExportToSheet={handleExportAllToGoogleSheet}
        onClearCache={handleClearCacheAndReload}
        isSyncing={isSyncing}
        memberCount={members.length}
        collectionCount={collections.length}
        isAdmin={user.role === 'admin'}
        onOpenLogin={() => setIsLoginOpen(true)}
      />
    </div>
  );
}
