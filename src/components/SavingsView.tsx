import React, { useState } from 'react';
import {
  PiggyBank,
  TrendingUp,
  ArrowDownRight,
  ArrowUpRight,
  Plus,
  Search,
  Calendar,
  User,
  CreditCard,
  Printer,
  CheckCircle2,
  Clock,
  Sparkles,
  FileSpreadsheet,
  Download,
  AlertCircle,
  X,
  ShieldAlert,
  KeyRound,
  Lock
} from 'lucide-react';
import { Member, SavingsTransaction, DpsTransaction, DpsAccount, SystemSettings, AppUser, UserSession } from '../types';
import { formatTaka } from '../utils/calculations';
import { downloadExcelCsv } from '../utils/pdfExport';

interface SavingsViewProps {
  members: Member[];
  savingsTransactions: SavingsTransaction[];
  dpsTransactions: DpsTransaction[];
  settings: SystemSettings;
  collectorName: string;
  onUpdateMemberSavings: (memberId: string | number, newBalance: number, tx: SavingsTransaction) => void;
  onUpdateMemberDps: (memberId: string | number, dpsAccount: DpsAccount, tx?: DpsTransaction) => void;
  onOpenPassbook?: (member: Member) => void;
  user?: AppUser | UserSession;
  onOpenLoginModal?: () => void;
}

export const SavingsView: React.FC<SavingsViewProps> = ({
  members,
  savingsTransactions,
  dpsTransactions,
  settings,
  collectorName,
  onUpdateMemberSavings,
  onUpdateMemberDps,
  onOpenPassbook,
  user,
  onOpenLoginModal
}) => {
  const isAdmin = user?.role === 'admin';

  const ensureAdmin = () => {
    if (!isAdmin) {
      if (onOpenLoginModal) onOpenLoginModal();
      return false;
    }
    return true;
  };
  const [activeTab, setActiveTab] = useState<'regular' | 'dps'>('regular');
  const [searchQuery, setSearchQuery] = useState('');
  
  // Deposit / Withdraw Modal State
  const [isDepositModalOpen, setIsDepositModalOpen] = useState(false);
  const [transactionType, setTransactionType] = useState<'deposit' | 'withdraw'>('deposit');
  const [selectedMemberId, setSelectedMemberId] = useState<string | number>(members[0]?.id || '');
  const [amount, setAmount] = useState<number | string>(500);
  const [paymentMethod, setPaymentMethod] = useState<'Cash' | 'bKash' | 'Nagad' | 'Bank'>('Cash');
  const [txNotes, setTxNotes] = useState('');

  // New DPS Modal State
  const [isNewDpsModalOpen, setIsNewDpsModalOpen] = useState(false);
  const [dpsMemberId, setDpsMemberId] = useState<string | number>(members[0]?.id || '');
  const [dpsMonthlyAmount, setDpsMonthlyAmount] = useState<number>(1000);
  const [dpsDurationYears, setDpsDurationYears] = useState<number>(3);
  const [dpsProfitRate, setDpsProfitRate] = useState<number>(10);
  const [dpsSchemeName, setDpsSchemeName] = useState<string>('৩ বছর মেয়াদী প্রিমিয়াম ডিপিএস');

  // Collect DPS Installment Modal State
  const [isCollectDpsModalOpen, setIsCollectDpsModalOpen] = useState(false);
  const [targetDpsMember, setTargetDpsMember] = useState<Member | null>(null);

  // Voucher preview modal
  const [voucherData, setVoucherData] = useState<{
    type: 'deposit' | 'withdraw' | 'dps';
    memberName: string;
    amount: number;
    receiptNo: string;
    date: string;
    balanceAfter?: number;
    installmentNo?: number;
  } | null>(null);

  // Totals
  const totalSavingsBalance = members.reduce((sum, m) => sum + (m.savingsBalance || 0), 0);
  const totalDpsCapital = members.reduce((sum, m) => sum + (m.dpsAccount?.totalDeposited || 0), 0);
  const activeDpsCount = members.filter((m) => m.dpsAccount && m.dpsAccount.status === 'active').length;

  const todayStr = new Date().toISOString().split('T')[0];
  const todaySavingsDeposits = savingsTransactions
    .filter((tx) => tx.type === 'deposit' && tx.date.startsWith(todayStr))
    .reduce((sum, tx) => sum + tx.amount, 0);

  const todaySavingsWithdraws = savingsTransactions
    .filter((tx) => tx.type === 'withdraw' && tx.date.startsWith(todayStr))
    .reduce((sum, tx) => sum + tx.amount, 0);

  // Filter members
  const filteredMembers = members.filter((m) => {
    const q = searchQuery.toLowerCase().trim();
    if (!q) return true;
    return (
      m.name.toLowerCase().includes(q) ||
      String(m.id).toLowerCase().includes(q) ||
      (m.phone && m.phone.includes(q)) ||
      (m.area && m.area.toLowerCase().includes(q))
    );
  });

  // Calculate DPS Maturity
  const totalMonths = dpsDurationYears * 12;
  const totalPrincipalDeposited = dpsMonthlyAmount * totalMonths;
  const estimatedProfit = Math.round(totalPrincipalDeposited * (dpsProfitRate / 100) * (dpsDurationYears / 2));
  const estimatedMaturityTotal = totalPrincipalDeposited + estimatedProfit;

  const handleSavingsSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!ensureAdmin()) return;
    const numAmount = Number(amount);
    if (!numAmount || numAmount <= 0) {
      alert('সঠিক টাকার পরিমাণ লিখুন!');
      return;
    }

    const member = members.find((m) => String(m.id) === String(selectedMemberId));
    if (!member) {
      alert('অনুগ্রহ করে সদস্য নির্বাচন করুন');
      return;
    }

    const currentBal = member.savingsBalance || 0;
    if (transactionType === 'withdraw' && numAmount > currentBal) {
      alert(`পর্যাপ্ত ব্যালেন্স নেই! সদস্যের বর্তমান সঞ্চয় ব্যালেন্স মাত্র ${formatTaka(currentBal)}`);
      return;
    }

    const newBalance = transactionType === 'deposit' ? currentBal + numAmount : currentBal - numAmount;
    const receiptNo = `SAV-${Date.now().toString().slice(-6)}`;
    const dateNow = new Date().toISOString().split('T')[0];

    const tx: SavingsTransaction = {
      id: `sav-tx-${Date.now()}`,
      memberId: member.id,
      memberName: member.name,
      type: transactionType,
      amount: numAmount,
      date: dateNow,
      paymentMethod,
      collectorName: collectorName || 'মোঃ শিপন',
      receiptNo,
      notes: txNotes,
      balanceAfter: newBalance
    };

    onUpdateMemberSavings(member.id, newBalance, tx);
    setIsDepositModalOpen(false);

    // Show instant voucher slip
    setVoucherData({
      type: transactionType,
      memberName: member.name,
      amount: numAmount,
      receiptNo,
      date: dateNow,
      balanceAfter: newBalance
    });
  };

  const handleCreateNewDps = (e: React.FormEvent) => {
    e.preventDefault();
    if (!ensureAdmin()) return;
    const member = members.find((m) => String(m.id) === String(dpsMemberId));
    if (!member) return;

    const newDps: DpsAccount = {
      id: `dps-${member.id}-${Date.now().toString().slice(-4)}`,
      schemeName: dpsSchemeName || `${dpsDurationYears} বছর মেয়াদী ডিপিএস`,
      monthlyAmount: dpsMonthlyAmount,
      durationMonths: totalMonths,
      profitRate: dpsProfitRate,
      startDate: new Date().toISOString().split('T')[0],
      totalInstallmentsPaid: 0,
      totalDeposited: 0,
      expectedMaturityAmount: estimatedMaturityTotal,
      status: 'active'
    };

    onUpdateMemberDps(member.id, newDps);
    setIsNewDpsModalOpen(false);
    alert(`অভিনন্দন! ${member.name}-এর নামে নতুন ডিপিএস একাউন্ট সফলভাবে খোলা হয়েছে।`);
  };

  const handleCollectDpsInstallment = (e: React.FormEvent) => {
    e.preventDefault();
    if (!ensureAdmin()) return;
    if (!targetDpsMember || !targetDpsMember.dpsAccount) return;

    const dps = targetDpsMember.dpsAccount;
    const nextInstallmentNo = dps.totalInstallmentsPaid + 1;
    const newPaidCount = nextInstallmentNo;
    const newTotalDeposited = dps.totalDeposited + dps.monthlyAmount;
    const isMatured = newPaidCount >= dps.durationMonths;

    const updatedDps: DpsAccount = {
      ...dps,
      totalInstallmentsPaid: newPaidCount,
      totalDeposited: newTotalDeposited,
      status: isMatured ? 'matured' : 'active'
    };

    const receiptNo = `DPS-${Date.now().toString().slice(-6)}`;
    const dateNow = new Date().toISOString().split('T')[0];

    const tx: DpsTransaction = {
      id: `dps-tx-${Date.now()}`,
      memberId: targetDpsMember.id,
      memberName: targetDpsMember.name,
      installmentNo: nextInstallmentNo,
      amount: dps.monthlyAmount,
      date: dateNow,
      paymentMethod,
      collectorName: collectorName || 'মোঃ শিপন',
      receiptNo,
      notes: `${nextInstallmentNo}তম ডিপিএস কিস্তি আদায়`
    };

    onUpdateMemberDps(targetDpsMember.id, updatedDps, tx);
    setIsCollectDpsModalOpen(false);

    setVoucherData({
      type: 'dps',
      memberName: targetDpsMember.name,
      amount: dps.monthlyAmount,
      receiptNo,
      date: dateNow,
      installmentNo: nextInstallmentNo
    });
  };

  const handleExportSavingsCsv = () => {
    const headers = ['সদস্য আইডি', 'সদস্যের নাম', 'মোবাইল', 'এলাকা', 'সাধারণ সঞ্চয় স্থিতি (টাকা)', 'ডিপিএস কিস্তি (টাকা)', 'ডিপিএস জমাকৃত মূলধন (টাকা)', 'ডিপিএস স্ট্যাটাস'];
    const rows = members.map((m) => [
      m.id,
      m.name,
      m.phone || '—',
      m.area || m.address || '—',
      m.savingsBalance || 0,
      m.dpsAccount ? m.dpsAccount.monthlyAmount : 0,
      m.dpsAccount ? m.dpsAccount.totalDeposited : 0,
      m.dpsAccount ? (m.dpsAccount.status === 'active' ? 'সক্রিয়' : 'মেয়াদপূর্ত') : 'নাই'
    ]);
    downloadExcelCsv(`somiti_savings_dps_report_${todayStr}`, headers, rows);
  };

  return (
    <div className="space-y-6 animate-fade-in pb-12">
      {/* Admin Protection Guard Banner if not logged in as Admin */}
      {!isAdmin && (
        <div className="bg-gradient-to-r from-amber-500 via-amber-600 to-orange-600 text-white rounded-3xl p-6 sm:p-8 shadow-xl relative overflow-hidden border border-amber-300/30">
          <div className="absolute top-0 right-0 -mt-10 -mr-10 w-48 h-48 bg-white/20 rounded-full blur-2xl pointer-events-none" />
          <div className="relative z-10 flex flex-col sm:flex-row items-center justify-between gap-5 text-center sm:text-left">
            <div className="flex flex-col sm:flex-row items-center gap-4">
              <div className="w-14 h-14 bg-white/20 backdrop-blur-md rounded-2xl flex items-center justify-center shrink-0 ring-4 ring-white/20">
                <ShieldAlert className="w-8 h-8 text-amber-100" />
              </div>
              <div className="space-y-1">
                <h2 className="text-lg sm:text-xl font-black">
                  সদস্যদের সঞ্চয় ও মেয়াদী আমানত ব্যবস্থাপনা এডমিন লগইন করতে হবে আগে
                </h2>
                <p className="text-xs sm:text-sm text-amber-100/90 font-medium max-w-2xl">
                  সদস্যদের সাধারণ সঞ্চয় জমা, উত্তোলন, নতুন ডিপিএস খোলা এবং অর্থ লেনদেনের অধিকার কেবল এডমিন পাসওয়ার্ড দিয়ে নিশ্চিত করা যায়।
                </p>
              </div>
            </div>
            <button
              onClick={onOpenLoginModal}
              className="px-6 py-3 bg-white text-amber-900 hover:bg-amber-50 font-black text-xs sm:text-sm rounded-2xl shadow-lg active:scale-95 transition flex items-center gap-2 shrink-0 cursor-pointer"
            >
              <KeyRound className="w-4 h-4 text-amber-600" />
              <span>এডমিন লগইন করুন</span>
            </button>
          </div>
        </div>
      )}

      {/* Top Banner & Title */}
      <div className="bg-gradient-to-r from-emerald-700 via-teal-800 to-cyan-900 rounded-3xl p-6 sm:p-8 text-white shadow-xl relative overflow-hidden">
        <div className="absolute right-0 top-0 translate-x-8 -translate-y-8 w-64 h-64 bg-white/10 rounded-full blur-2xl pointer-events-none" />
        <div className="relative z-10 flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div>
            <div className="inline-flex items-center gap-2 px-3.5 py-1 rounded-full bg-white/15 text-emerald-100 text-xs font-bold tracking-wide uppercase mb-3 backdrop-blur-xs">
              <PiggyBank className="w-4 h-4 text-emerald-300" />
              <span>সঞ্চয় ও ডিপিএস খাতা (Savings & DPS System)</span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight">
              সদস্যদের সঞ্চয় ও মেয়াদী আমানত ব্যবস্থাপনা
            </h1>
            <p className="text-emerald-100/90 text-sm sm:text-base mt-1.5 max-w-xl">
              দৈনিক ও মাসিক সাধারণ সঞ্চয় জমা-উত্তোলন, ডিপিএস স্কিম খোলা, কিস্তি আদায় এবং ডিজিটাল ভাউচার স্লিপ।
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              onClick={() => {
                if (!ensureAdmin()) return;
                setTransactionType('deposit');
                setIsDepositModalOpen(true);
              }}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-2xl bg-white text-emerald-800 font-extrabold text-xs sm:text-sm shadow-lg hover:bg-emerald-50 active:scale-95 transition cursor-pointer"
            >
              <ArrowDownRight className="w-4 h-4 text-emerald-600" />
              <span>সঞ্চয় জমা করুন</span>
            </button>
            <button
              onClick={() => {
                if (!ensureAdmin()) return;
                setTransactionType('withdraw');
                setIsDepositModalOpen(true);
              }}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-2xl bg-emerald-900/60 hover:bg-emerald-900 text-white font-extrabold text-xs sm:text-sm border border-emerald-400/30 active:scale-95 transition cursor-pointer"
            >
              <ArrowUpRight className="w-4 h-4 text-rose-300" />
              <span>সঞ্চয় উত্তোলন</span>
            </button>
            <button
              onClick={() => {
                if (!ensureAdmin()) return;
                setIsNewDpsModalOpen(true);
              }}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-2xl bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-extrabold text-xs sm:text-sm shadow-md active:scale-95 transition cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>নতুন ডিপিএস স্কিম</span>
            </button>
          </div>
        </div>
      </div>

      {/* KPI Stats Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        <div className="bg-white dark:bg-slate-900 p-4 sm:p-5 rounded-2xl sm:rounded-3xl border border-slate-200 dark:border-slate-800 shadow-xs flex flex-col justify-between">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-slate-500 uppercase">মোট সঞ্চয় স্থিতি</span>
            <div className="w-9 h-9 rounded-xl bg-emerald-100 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400 flex items-center justify-center">
              <PiggyBank className="w-5 h-5" />
            </div>
          </div>
          <div className="mt-3">
            <h3 className="text-xl sm:text-2xl font-black text-slate-900 dark:text-white">
              {formatTaka(totalSavingsBalance)}
            </h3>
            <span className="text-[11px] text-emerald-600 font-semibold mt-0.5 block">
              আজকে জমা: +{formatTaka(todaySavingsDeposits)}
            </span>
          </div>
        </div>

        <div className="bg-white dark:bg-slate-900 p-4 sm:p-5 rounded-2xl sm:rounded-3xl border border-slate-200 dark:border-slate-800 shadow-xs flex flex-col justify-between">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-slate-500 uppercase">ডিপিএস জমাকৃত মূলধন</span>
            <div className="w-9 h-9 rounded-xl bg-indigo-100 dark:bg-indigo-950/60 text-indigo-600 dark:text-indigo-400 flex items-center justify-center">
              <TrendingUp className="w-5 h-5" />
            </div>
          </div>
          <div className="mt-3">
            <h3 className="text-xl sm:text-2xl font-black text-slate-900 dark:text-white">
              {formatTaka(totalDpsCapital)}
            </h3>
            <span className="text-[11px] text-indigo-600 font-semibold mt-0.5 block">
              মোট সক্রিয় ডিপিএস: {activeDpsCount} টি
            </span>
          </div>
        </div>

        <div className="bg-white dark:bg-slate-900 p-4 sm:p-5 rounded-2xl sm:rounded-3xl border border-slate-200 dark:border-slate-800 shadow-xs flex flex-col justify-between">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-slate-500 uppercase">আজকের মোট জমা</span>
            <div className="w-9 h-9 rounded-xl bg-teal-100 dark:bg-teal-950/60 text-teal-600 dark:text-teal-400 flex items-center justify-center">
              <ArrowDownRight className="w-5 h-5" />
            </div>
          </div>
          <div className="mt-3">
            <h3 className="text-xl sm:text-2xl font-black text-slate-900 dark:text-white">
              {formatTaka(todaySavingsDeposits)}
            </h3>
            <span className="text-[11px] text-slate-400 font-medium mt-0.5 block">
              ক্যাশ ও ডিজিটাল সঞ্চয়
            </span>
          </div>
        </div>

        <div className="bg-white dark:bg-slate-900 p-4 sm:p-5 rounded-2xl sm:rounded-3xl border border-slate-200 dark:border-slate-800 shadow-xs flex flex-col justify-between">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-slate-500 uppercase">আজকের সঞ্চয় উত্তোলন</span>
            <div className="w-9 h-9 rounded-xl bg-rose-100 dark:bg-rose-950/60 text-rose-600 dark:text-rose-400 flex items-center justify-center">
              <ArrowUpRight className="w-5 h-5" />
            </div>
          </div>
          <div className="mt-3">
            <h3 className="text-xl sm:text-2xl font-black text-rose-600 dark:text-rose-400">
              {formatTaka(todaySavingsWithdraws)}
            </h3>
            <span className="text-[11px] text-slate-400 font-medium mt-0.5 block">
              সদস্য কর্তৃক পরিশোধিত
            </span>
          </div>
        </div>
      </div>

      {/* Main Tabs Navigation & Search & Export */}
      <div className="bg-white dark:bg-slate-900 p-4 sm:p-5 rounded-2xl sm:rounded-3xl border border-slate-200 dark:border-slate-800 shadow-xs flex flex-col md:flex-row items-stretch md:items-center justify-between gap-3">
        <div className="flex items-center gap-1.5 p-1 bg-slate-100 dark:bg-slate-800 rounded-2xl shrink-0">
          <button
            onClick={() => setActiveTab('regular')}
            className={`px-4 py-2 rounded-xl text-xs sm:text-sm font-extrabold transition ${
              activeTab === 'regular'
                ? 'bg-white dark:bg-slate-900 text-emerald-700 dark:text-emerald-400 shadow-sm'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900'
            }`}
          >
            সাধারণ সঞ্চয় খাতা ({members.length})
          </button>
          <button
            onClick={() => setActiveTab('dps')}
            className={`px-4 py-2 rounded-xl text-xs sm:text-sm font-extrabold transition ${
              activeTab === 'dps'
                ? 'bg-white dark:bg-slate-900 text-indigo-700 dark:text-indigo-400 shadow-sm'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900'
            }`}
          >
            মেয়াদী ডিপিএস খাতা ({activeDpsCount})
          </button>
        </div>

        <div className="flex items-center gap-2.5">
          <div className="relative flex-1 md:w-64">
            <Search className="w-4 h-4 absolute left-3 top-3 text-slate-400" />
            <input
              type="text"
              placeholder="সদস্য নাম / এলাকা খুঁজুন..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full pl-9 pr-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-xs sm:text-sm focus:ring-2 focus:ring-emerald-500 outline-hidden"
            />
          </div>

          <button
            onClick={handleExportSavingsCsv}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 font-bold text-xs transition shrink-0"
            title="এক্সেল শিট আকারে ডাউনলোড করুন"
          >
            <FileSpreadsheet className="w-4 h-4 text-emerald-600" />
            <span className="hidden sm:inline">এক্সেল এক্সপোর্ট</span>
          </button>
        </div>
      </div>

      {/* Tab 1: Regular Savings Table */}
      {activeTab === 'regular' && (
        <div className="bg-white dark:bg-slate-900 rounded-2xl sm:rounded-3xl border border-slate-200 dark:border-slate-800 shadow-xs overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs sm:text-sm">
              <thead className="bg-slate-50 dark:bg-slate-800/80 text-slate-600 dark:text-slate-400 font-bold uppercase text-[11px] tracking-wider border-b border-slate-200 dark:border-slate-800">
                <tr>
                  <th className="py-3 px-4">সদস্যের তথ্য</th>
                  <th className="py-3 px-4">মোবাইল ও এলাকা</th>
                  <th className="py-3 px-4 text-right">বর্তমান সঞ্চয় স্থিতি</th>
                  <th className="py-3 px-4 text-center">দ্রুত লেনদেন</th>
                  <th className="py-3 px-4 text-center">লেজার পাসবুক</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {filteredMembers.map((m) => (
                  <tr key={m.id} className="hover:bg-slate-50/80 dark:hover:bg-slate-800/50 transition">
                    <td className="py-3 px-4">
                      <div className="flex items-center gap-3">
                        <div className="w-9 h-9 rounded-xl bg-emerald-100 dark:bg-emerald-950/70 text-emerald-700 dark:text-emerald-300 font-black text-xs flex items-center justify-center shrink-0">
                          {m.photo ? (
                            <img src={m.photo} alt={m.name} className="w-full h-full object-cover rounded-xl" />
                          ) : (
                            m.name.substring(0, 1)
                          )}
                        </div>
                        <div>
                          <h4 className="font-bold text-slate-900 dark:text-white">{m.name}</h4>
                          <span className="text-[11px] text-slate-400 font-mono">আইডি: {m.id}</span>
                        </div>
                      </div>
                    </td>
                    <td className="py-3 px-4">
                      <div className="text-slate-600 dark:text-slate-300 font-medium">
                        {m.phone || '—'}
                      </div>
                      <span className="text-[11px] text-slate-400">
                        {m.area || m.address || '—'}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-right">
                      <span className="font-black text-base text-emerald-600 dark:text-emerald-400">
                        {formatTaka(m.savingsBalance || 0)}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-center">
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          onClick={() => {
                            if (!ensureAdmin()) return;
                            setSelectedMemberId(m.id);
                            setTransactionType('deposit');
                            setIsDepositModalOpen(true);
                          }}
                          className="px-2.5 py-1 rounded-lg bg-emerald-50 dark:bg-emerald-950/60 hover:bg-emerald-100 text-emerald-700 dark:text-emerald-300 text-xs font-bold transition cursor-pointer"
                        >
                          + জমা
                        </button>
                        <button
                          onClick={() => {
                            if (!ensureAdmin()) return;
                            setSelectedMemberId(m.id);
                            setTransactionType('withdraw');
                            setIsDepositModalOpen(true);
                          }}
                          className="px-2.5 py-1 rounded-lg bg-rose-50 dark:bg-rose-950/60 hover:bg-rose-100 text-rose-700 dark:text-rose-300 text-xs font-bold transition cursor-pointer"
                        >
                          - উত্তোলন
                        </button>
                      </div>
                    </td>
                    <td className="py-3 px-4 text-center">
                      <button
                        onClick={() => onOpenPassbook && onOpenPassbook(m)}
                        className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-blue-50 dark:hover:bg-blue-950/50 hover:text-blue-600 text-slate-700 dark:text-slate-300 font-bold text-xs transition"
                      >
                        <Printer className="w-3.5 h-3.5 text-blue-600" />
                        <span>পাসবুক স্টেটমেন্ট</span>
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Tab 2: DPS Management */}
      {activeTab === 'dps' && (
        <div className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {members
              .filter((m) => m.dpsAccount)
              .map((m) => {
                const dps = m.dpsAccount!;
                const progressPercent = Math.min(100, Math.round((dps.totalInstallmentsPaid / dps.durationMonths) * 100));
                return (
                  <div
                    key={m.id}
                    className="bg-white dark:bg-slate-900 rounded-3xl p-5 border border-slate-200 dark:border-slate-800 shadow-xs relative overflow-hidden flex flex-col justify-between"
                  >
                    <div>
                      <div className="flex items-start justify-between gap-3">
                        <div>
                          <span className="text-[10px] font-bold text-indigo-600 uppercase tracking-wider bg-indigo-50 dark:bg-indigo-950/80 px-2 py-0.5 rounded-md">
                            {dps.schemeName}
                          </span>
                          <h3 className="font-black text-lg text-slate-900 dark:text-white mt-2">
                            {m.name}
                          </h3>
                          <span className="text-xs text-slate-400 font-mono">আইডি: {m.id}</span>
                        </div>
                        <span
                          className={`px-2.5 py-1 rounded-full text-xs font-bold ${
                            dps.status === 'active'
                              ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300'
                              : 'bg-amber-100 text-amber-700 dark:bg-amber-950 dark:text-amber-300'
                          }`}
                        >
                          {dps.status === 'active' ? 'চলমান' : 'মেয়াদপূর্ত'}
                        </span>
                      </div>

                      <div className="grid grid-cols-2 gap-2 mt-4 pt-4 border-t border-slate-100 dark:border-slate-800">
                        <div>
                          <span className="text-[11px] text-slate-400 block font-medium">মাসিক কিস্তি:</span>
                          <strong className="text-slate-900 dark:text-white font-black text-sm">
                            {formatTaka(dps.monthlyAmount)}
                          </strong>
                        </div>
                        <div>
                          <span className="text-[11px] text-slate-400 block font-medium">মোট জমা:</span>
                          <strong className="text-indigo-600 dark:text-indigo-400 font-black text-sm">
                            {formatTaka(dps.totalDeposited)}
                          </strong>
                        </div>
                        <div>
                          <span className="text-[11px] text-slate-400 block font-medium">মেয়াদান্তে প্রাপ্য:</span>
                          <strong className="text-emerald-600 font-black text-sm">
                            {formatTaka(dps.expectedMaturityAmount)}
                          </strong>
                        </div>
                        <div>
                          <span className="text-[11px] text-slate-400 block font-medium">মুনাফার হার:</span>
                          <strong className="text-slate-700 dark:text-slate-300 font-bold text-sm">
                            {dps.profitRate}% বার্ষিক
                          </strong>
                        </div>
                      </div>

                      {/* Progress Bar */}
                      <div className="mt-4">
                        <div className="flex items-center justify-between text-xs font-bold text-slate-600 dark:text-slate-400 mb-1">
                          <span>পরিশোধিত কিস্তি: {dps.totalInstallmentsPaid} / {dps.durationMonths} মাস</span>
                          <span>{progressPercent}%</span>
                        </div>
                        <div className="w-full h-2.5 bg-slate-100 dark:bg-slate-800 rounded-full overflow-hidden">
                          <div
                            className="h-full bg-gradient-to-r from-indigo-500 to-cyan-500 rounded-full transition-all duration-500"
                            style={{ width: `${progressPercent}%` }}
                          />
                        </div>
                      </div>
                    </div>

                    <div className="mt-5 pt-4 border-t border-slate-100 dark:border-slate-800 flex items-center gap-2">
                      <button
                        onClick={() => {
                          if (!ensureAdmin()) return;
                          setTargetDpsMember(m);
                          setIsCollectDpsModalOpen(true);
                        }}
                        className="flex-1 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-xs shadow-sm transition active:scale-95 cursor-pointer"
                      >
                        ডিপিএস কিস্তি আদায়
                      </button>
                      <button
                        onClick={() => onOpenPassbook && onOpenPassbook(m)}
                        className="p-2 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 text-slate-700 dark:text-slate-300 transition"
                        title="পাসবুক দেখুন"
                      >
                        <Printer className="w-4 h-4 text-blue-600" />
                      </button>
                    </div>
                  </div>
                );
              })}
          </div>
        </div>
      )}

      {/* Deposit / Withdraw Modal */}
      {isDepositModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-xs">
          <div className="bg-white dark:bg-slate-900 w-full max-w-md rounded-3xl p-6 border border-slate-200 dark:border-slate-800 shadow-2xl relative animate-scale-up">
            <button
              onClick={() => setIsDepositModalOpen(false)}
              className="absolute top-5 right-5 text-slate-400 hover:text-slate-600 p-1"
            >
              <X className="w-5 h-5" />
            </button>

            <div className="flex items-center gap-3 mb-5">
              <div
                className={`w-12 h-12 rounded-2xl flex items-center justify-center text-white ${
                  transactionType === 'deposit' ? 'bg-emerald-600' : 'bg-rose-600'
                }`}
              >
                {transactionType === 'deposit' ? (
                  <ArrowDownRight className="w-6 h-6" />
                ) : (
                  <ArrowUpRight className="w-6 h-6" />
                )}
              </div>
              <div>
                <h3 className="text-lg font-black text-slate-900 dark:text-white">
                  {transactionType === 'deposit' ? 'সাধারণ সঞ্চয় জমা ভাউচার' : 'সাধারণ সঞ্চয় উত্তোলন ভাউচার'}
                </h3>
                <p className="text-xs text-slate-500">সমিতি সদস্যের একাউন্টে সরাসরি আপডেট হবে</p>
              </div>
            </div>

            <form onSubmit={handleSavingsSubmit} className="space-y-4">
              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                  সদস্য নির্বাচন করুন:
                </label>
                <select
                  value={selectedMemberId}
                  onChange={(e) => setSelectedMemberId(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 font-bold text-sm"
                >
                  {members.map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.name} ({m.id}) — বর্তমান স্থিতি: {formatTaka(m.savingsBalance || 0)}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                  টাকার পরিমাণ (টাকা):
                </label>
                <input
                  type="number"
                  min="50"
                  step="50"
                  required
                  value={amount}
                  onChange={(e) => setAmount(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 font-black text-lg text-emerald-600"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                    পেমেন্ট মাধ্যম:
                  </label>
                  <select
                    value={paymentMethod}
                    onChange={(e) => setPaymentMethod(e.target.value as any)}
                    className="w-full px-3.5 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 font-bold text-xs"
                  >
                    <option value="Cash">ক্যাশ (নগদ)</option>
                    <option value="bKash">বিকাশ</option>
                    <option value="Nagad">নগদ</option>
                    <option value="Bank">ব্যাংক</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                    কালেক্টর নাম:
                  </label>
                  <input
                    type="text"
                    disabled
                    value={collectorName || 'মোঃ শিপন'}
                    className="w-full px-3.5 py-2 rounded-xl bg-slate-100 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700 font-bold text-xs text-slate-500"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                  মন্তব্য / নোট (ঐচ্ছিক):
                </label>
                <input
                  type="text"
                  placeholder="যেমন: সাপ্তাহিক বা মাসিক সঞ্চয়..."
                  value={txNotes}
                  onChange={(e) => setTxNotes(e.target.value)}
                  className="w-full px-3.5 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs"
                />
              </div>

              <div className="flex justify-end gap-2.5 pt-3">
                <button
                  type="button"
                  onClick={() => setIsDepositModalOpen(false)}
                  className="px-4 py-2.5 rounded-xl text-xs font-bold text-slate-600 hover:bg-slate-100 dark:hover:bg-slate-800 transition"
                >
                  বাতিল
                </button>
                <button
                  type="submit"
                  className={`px-5 py-2.5 rounded-xl text-white font-extrabold text-xs shadow-md transition ${
                    transactionType === 'deposit'
                      ? 'bg-emerald-600 hover:bg-emerald-700'
                      : 'bg-rose-600 hover:bg-rose-700'
                  }`}
                >
                  {transactionType === 'deposit' ? 'জমা নিশ্চিত করুন' : 'উত্তোলন নিশ্চিত করুন'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* New DPS Scheme Modal */}
      {isNewDpsModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-xs">
          <div className="bg-white dark:bg-slate-900 w-full max-w-lg rounded-3xl p-6 border border-slate-200 dark:border-slate-800 shadow-2xl relative animate-scale-up">
            <button
              onClick={() => setIsNewDpsModalOpen(false)}
              className="absolute top-5 right-5 text-slate-400 hover:text-slate-600 p-1"
            >
              <X className="w-5 h-5" />
            </button>

            <div className="flex items-center gap-3 mb-5">
              <div className="w-12 h-12 rounded-2xl bg-indigo-600 flex items-center justify-center text-white">
                <Sparkles className="w-6 h-6" />
              </div>
              <div>
                <h3 className="text-lg font-black text-slate-900 dark:text-white">
                  নতুন ডিপিএস / মেয়াদী আমানত একাউন্ট
                </h3>
                <p className="text-xs text-slate-500">মেয়াদ ও মুনাফার স্বয়ংক্রিয় হিসাব</p>
              </div>
            </div>

            <form onSubmit={handleCreateNewDps} className="space-y-4">
              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                  সদস্য নির্বাচন করুন:
                </label>
                <select
                  value={dpsMemberId}
                  onChange={(e) => setDpsMemberId(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 font-bold text-sm"
                >
                  {members.map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.name} ({m.id}) {m.dpsAccount ? '— (ইতিমধ্যে ডিপিএস আছে)' : ''}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                  স্কিম নাম:
                </label>
                <input
                  type="text"
                  value={dpsSchemeName}
                  onChange={(e) => setDpsSchemeName(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 font-bold text-xs"
                />
              </div>

              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                    মাসিক কিস্তি (টাকা):
                  </label>
                  <input
                    type="number"
                    min="200"
                    step="100"
                    required
                    value={dpsMonthlyAmount}
                    onChange={(e) => setDpsMonthlyAmount(Number(e.target.value))}
                    className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 font-black text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                    মেয়াদ (বছর):
                  </label>
                  <select
                    value={dpsDurationYears}
                    onChange={(e) => setDpsDurationYears(Number(e.target.value))}
                    className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 font-bold text-xs"
                  >
                    <option value={1}>১ বছর (১২ মাস)</option>
                    <option value={2}>২ বছর (২৪ মাস)</option>
                    <option value={3}>৩ বছর (৩৬ মাস)</option>
                    <option value={5}>৫ বছর (৬০ মাস)</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                    মুনাফা হার (%):
                  </label>
                  <input
                    type="number"
                    min="0"
                    max="30"
                    step="0.5"
                    required
                    value={dpsProfitRate}
                    onChange={(e) => setDpsProfitRate(Number(e.target.value))}
                    className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 font-black text-sm text-indigo-600"
                  />
                </div>
              </div>

              {/* DPS Calculation Preview Box */}
              <div className="p-4 rounded-2xl bg-indigo-50/80 dark:bg-indigo-950/40 border border-indigo-200/60 dark:border-indigo-800/60 space-y-2">
                <div className="flex justify-between text-xs font-bold text-slate-600 dark:text-slate-300">
                  <span>মোট মূলধন জমা (Principle):</span>
                  <span>{formatTaka(totalPrincipalDeposited)}</span>
                </div>
                <div className="flex justify-between text-xs font-bold text-slate-600 dark:text-slate-300">
                  <span>আনুমানিক প্রদেয় লাভ (Profit):</span>
                  <span>+{formatTaka(estimatedProfit)}</span>
                </div>
                <div className="flex justify-between text-sm font-black text-indigo-700 dark:text-indigo-300 pt-2 border-t border-indigo-200/50">
                  <span>মেয়াদপূর্তিতে প্রাপ্য মোট টাকা:</span>
                  <span>{formatTaka(estimatedMaturityTotal)}</span>
                </div>
              </div>

              <div className="flex justify-end gap-2.5 pt-2">
                <button
                  type="button"
                  onClick={() => setIsNewDpsModalOpen(false)}
                  className="px-4 py-2 rounded-xl text-xs font-bold text-slate-600 hover:bg-slate-100 transition"
                >
                  বাতিল
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-black text-xs shadow-md transition"
                >
                  ডিপিএস একাউন্ট খুলুন
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Collect DPS Installment Modal */}
      {isCollectDpsModalOpen && targetDpsMember && targetDpsMember.dpsAccount && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-xs">
          <div className="bg-white dark:bg-slate-900 w-full max-w-md rounded-3xl p-6 border border-slate-200 dark:border-slate-800 shadow-2xl relative animate-scale-up">
            <button
              onClick={() => setIsCollectDpsModalOpen(false)}
              className="absolute top-5 right-5 text-slate-400 hover:text-slate-600 p-1"
            >
              <X className="w-5 h-5" />
            </button>

            <div className="flex items-center gap-3 mb-5">
              <div className="w-12 h-12 rounded-2xl bg-cyan-600 flex items-center justify-center text-white">
                <CreditCard className="w-6 h-6" />
              </div>
              <div>
                <h3 className="text-lg font-black text-slate-900 dark:text-white">
                  ডিপিএস কিস্তি আদায়
                </h3>
                <p className="text-xs text-slate-500">{targetDpsMember.name} ({targetDpsMember.id})</p>
              </div>
            </div>

            <form onSubmit={handleCollectDpsInstallment} className="space-y-4">
              <div className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 space-y-1.5">
                <div className="flex justify-between text-xs text-slate-600 dark:text-slate-300">
                  <span>স্কিম:</span>
                  <span className="font-bold">{targetDpsMember.dpsAccount.schemeName}</span>
                </div>
                <div className="flex justify-between text-xs text-slate-600 dark:text-slate-300">
                  <span>চলমান কিস্তি নং:</span>
                  <span className="font-bold text-indigo-600">
                    {targetDpsMember.dpsAccount.totalInstallmentsPaid + 1} তম কিস্তি
                  </span>
                </div>
                <div className="flex justify-between text-sm font-black text-slate-900 dark:text-white pt-2 border-t border-slate-200 dark:border-slate-700">
                  <span>নির্ধারিত কিস্তির টাকা:</span>
                  <span className="text-emerald-600">{formatTaka(targetDpsMember.dpsAccount.monthlyAmount)}</span>
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                  পেমেন্ট মাধ্যম:
                </label>
                <select
                  value={paymentMethod}
                  onChange={(e) => setPaymentMethod(e.target.value as any)}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 font-bold text-xs"
                >
                  <option value="Cash">ক্যাশ (নগদ)</option>
                  <option value="bKash">বিকাশ</option>
                  <option value="Nagad">নগদ</option>
                  <option value="Bank">ব্যাংক</option>
                </select>
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setIsCollectDpsModalOpen(false)}
                  className="px-4 py-2 rounded-xl text-xs font-bold text-slate-600 hover:bg-slate-100 transition"
                >
                  বাতিল
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 rounded-xl bg-cyan-600 hover:bg-cyan-700 text-white font-black text-xs shadow-md transition"
                >
                  কিস্তি জমা গ্রহণ করুন
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Voucher Confirmation Dialog */}
      {voucherData && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/70 backdrop-blur-xs">
          <div className="bg-white dark:bg-slate-900 w-full max-w-sm rounded-3xl p-6 border border-slate-200 dark:border-slate-800 shadow-2xl text-center space-y-4 animate-scale-up">
            <div className="w-14 h-14 rounded-2xl bg-emerald-100 text-emerald-600 mx-auto flex items-center justify-center">
              <CheckCircle2 className="w-8 h-8" />
            </div>
            <div>
              <h3 className="text-lg font-black text-slate-900 dark:text-white">
                লেনদেন সফলভাবে সম্পন্ন হয়েছে!
              </h3>
              <p className="text-xs text-slate-500 font-mono mt-1">রসিদ নং: {voucherData.receiptNo}</p>
            </div>

            <div className="p-4 bg-slate-50 dark:bg-slate-800 rounded-2xl text-left space-y-1.5 text-xs">
              <div className="flex justify-between">
                <span className="text-slate-500">গ্রাহক:</span>
                <span className="font-bold text-slate-900 dark:text-white">{voucherData.memberName}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">লেনদেনের ধরন:</span>
                <span className="font-bold text-emerald-600">
                  {voucherData.type === 'deposit'
                    ? 'সঞ্চয় জমা'
                    : voucherData.type === 'withdraw'
                    ? 'সঞ্চয় উত্তোলন'
                    : `${voucherData.installmentNo}তম ডিপিএস কিস্তি`}
                </span>
              </div>
              <div className="flex justify-between text-sm font-black pt-1 border-t border-slate-200 dark:border-slate-700">
                <span>পরিমাণ:</span>
                <span className="text-slate-900 dark:text-white">{formatTaka(voucherData.amount)}</span>
              </div>
              {voucherData.balanceAfter !== undefined && (
                <div className="flex justify-between text-slate-500 pt-1">
                  <span>নতুন ব্যালেন্স:</span>
                  <span className="font-bold text-slate-700 dark:text-slate-300">
                    {formatTaka(voucherData.balanceAfter)}
                  </span>
                </div>
              )}
            </div>

            <div className="flex gap-2 pt-2">
              <button
                onClick={() => window.print()}
                className="flex-1 py-2.5 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 text-slate-700 dark:text-slate-300 font-bold text-xs flex items-center justify-center gap-1.5 transition"
              >
                <Printer className="w-4 h-4 text-blue-600" />
                <span>প্রিন্ট রসিদ</span>
              </button>
              <button
                onClick={() => setVoucherData(null)}
                className="flex-1 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs shadow-md transition"
              >
                ঠিক আছে
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
