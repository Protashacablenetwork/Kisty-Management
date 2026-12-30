import React, { useState } from 'react';
import {
  Bike,
  MapPin,
  Phone,
  HandCoins,
  PiggyBank,
  CheckCircle2,
  AlertCircle,
  Search,
  Calendar,
  DollarSign,
  ShieldCheck,
  Printer,
  X,
  CreditCard,
  User,
  Clock,
  Sparkles,
  FileCheck
} from 'lucide-react';
import { Member, CollectionRecord, SavingsTransaction, DpsTransaction, CashClosingRecord, SystemSettings } from '../types';
import { formatTaka, getMemberMetrics, getMemberInstallmentMonths, getPaidAmountForMonth, MONTH_NAMES_BN } from '../utils/calculations';

interface FieldCollectorViewProps {
  members: Member[];
  collections: CollectionRecord[];
  savingsTransactions: SavingsTransaction[];
  dpsTransactions: DpsTransaction[];
  cashClosings: CashClosingRecord[];
  settings: SystemSettings;
  collectorName: string;
  onQuickCollectLoan: (member: Member) => void;
  onQuickCollectSavings: (member: Member) => void;
  onSaveCashClosing: (closing: CashClosingRecord) => void;
  onOpenPassbook: (member: Member) => void;
}

export const FieldCollectorView: React.FC<FieldCollectorViewProps> = ({
  members,
  collections,
  savingsTransactions,
  dpsTransactions,
  cashClosings,
  settings,
  collectorName,
  onQuickCollectLoan,
  onQuickCollectSavings,
  onSaveCashClosing,
  onOpenPassbook
}) => {
  // Extract all unique areas from members
  const allAreas = Array.from(
    new Set(
      members
        .map((m) => (m.area || m.address || '').trim())
        .filter((a) => a && !a.toLowerCase().includes('font-family'))
    )
  );

  const [selectedArea, setSelectedArea] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [selectedDate, setSelectedDate] = useState<string>(
    new Date().toISOString().split('T')[0]
  );
  const [isClosingModalOpen, setIsClosingModalOpen] = useState(false);
  const [closingNotes, setClosingNotes] = useState('');
  const [lastVerifiedClosing, setLastVerifiedClosing] = useState<CashClosingRecord | null>(null);

  // Filter members by selected area and search
  const filteredMembers = members.filter((m) => {
    const memberArea = (m.area || m.address || '').trim();
    if (selectedArea !== 'all' && memberArea !== selectedArea) return false;

    const q = searchQuery.toLowerCase().trim();
    if (!q) return true;
    return (
      m.name.toLowerCase().includes(q) ||
      String(m.id).toLowerCase().includes(q) ||
      (m.phone && m.phone.includes(q))
    );
  });

  // Calculate daily collections for the selected date
  const todayLoans = collections.filter((c) => c.date === selectedDate);
  const todaySavings = savingsTransactions.filter((s) => s.date === selectedDate);
  const todayDps = dpsTransactions.filter((d) => d.date === selectedDate);

  // Breakdown
  const totalLoanCash = todayLoans
    .filter((c) => c.paymentMethod === 'Cash')
    .reduce((sum, c) => sum + c.amount, 0);
  const totalLoanDigital = todayLoans
    .filter((c) => c.paymentMethod !== 'Cash')
    .reduce((sum, c) => sum + c.amount, 0);

  const totalSavingsDepositCash = todaySavings
    .filter((s) => s.type === 'deposit' && s.paymentMethod === 'Cash')
    .reduce((sum, s) => sum + s.amount, 0);
  const totalSavingsDepositDigital = todaySavings
    .filter((s) => s.type === 'deposit' && s.paymentMethod !== 'Cash')
    .reduce((sum, s) => sum + s.amount, 0);

  const totalSavingsWithdrawCash = todaySavings
    .filter((s) => s.type === 'withdraw' && s.paymentMethod === 'Cash')
    .reduce((sum, s) => sum + s.amount, 0);

  const totalDpsCash = todayDps
    .filter((d) => d.paymentMethod === 'Cash')
    .reduce((sum, d) => sum + d.amount, 0);
  const totalDpsDigital = todayDps
    .filter((d) => d.paymentMethod !== 'Cash')
    .reduce((sum, d) => sum + d.amount, 0);

  const totalCashCollected = totalLoanCash + totalSavingsDepositCash + totalDpsCash;
  const netCashInHand = totalCashCollected - totalSavingsWithdrawCash;
  const totalDigitalCollected = totalLoanDigital + totalSavingsDepositDigital + totalDpsDigital;
  const grandTotalCollected = netCashInHand + totalDigitalCollected;

  // Check if today already has a verified closing
  const existingClosing = cashClosings.find((cl) => cl.date === selectedDate);

  const handleConfirmClosing = (e: React.FormEvent) => {
    e.preventDefault();
    const newClosing: CashClosingRecord = {
      id: `cls-${selectedDate}-${Date.now().toString().slice(-4)}`,
      date: selectedDate,
      collectorName: collectorName || 'মোঃ শিপন',
      totalLoanCollected: totalLoanCash + totalLoanDigital,
      totalSavingsDeposited: totalSavingsDepositCash + totalSavingsDepositDigital,
      totalSavingsWithdrawn: totalSavingsWithdrawCash,
      totalDpsCollected: totalDpsCash + totalDpsDigital,
      totalCash: totalCashCollected,
      totalDigital: totalDigitalCollected,
      netCashInHand,
      verifiedBy: 'ম্যানেজার (অ্যাডমিন)',
      status: 'verified',
      timestamp: new Date().toISOString(),
      notes: closingNotes || 'দৈনিক ক্যাশ ক্লোজিং ও ভেরিফিকেশন সম্পন্ন'
    };

    onSaveCashClosing(newClosing);
    setLastVerifiedClosing(newClosing);
    setIsClosingModalOpen(false);
  };

  return (
    <div className="space-y-6 animate-fade-in pb-12">
      {/* Top Header Banner */}
      <div className="bg-gradient-to-r from-blue-700 via-indigo-800 to-purple-900 rounded-3xl p-6 sm:p-8 text-white shadow-xl relative overflow-hidden">
        <div className="relative z-10 flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div>
            <div className="inline-flex items-center gap-2 px-3.5 py-1 rounded-full bg-white/20 text-blue-100 text-xs font-extrabold uppercase tracking-wide mb-3">
              <Bike className="w-4 h-4 text-amber-300" />
              <span>মাঠকর্মী ফিল্ড মোড (Field Officer Collector Mode)</span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-black tracking-tight">
              এলাকা ভিত্তিক কালেকশন ও ক্যাশ ক্লোজিং
            </h1>
            <p className="text-blue-100 text-sm sm:text-base mt-1.5 max-w-xl">
              নির্দিষ্ট গ্রাম বা বাজার এলাকা নির্বাচন করে দ্রুত কিস্তি ও সঞ্চয় তুলুন এবং দিন শেষে ক্যাশ হ্যান্ড-ওভার ভেরিফিকেশন করুন।
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              onClick={() => setIsClosingModalOpen(true)}
              className="inline-flex items-center gap-2 px-5 py-3 rounded-2xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-black text-xs sm:text-sm shadow-xl active:scale-95 transition"
            >
              <ShieldCheck className="w-4 h-4 text-slate-950" />
              <span>দৈনিক ক্যাশ ক্লোজিং ও হ্যান্ড-ওভার</span>
            </button>
          </div>
        </div>
      </div>

      {/* Daily Cash In Hand Summary Cards */}
      <div className="bg-white dark:bg-slate-900 p-5 rounded-3xl border border-slate-200 dark:border-slate-800 shadow-xs space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-100 dark:border-slate-800 pb-3">
          <div className="flex items-center gap-2">
            <DollarSign className="w-5 h-5 text-emerald-600" />
            <h3 className="font-extrabold text-slate-900 dark:text-white text-base">
              আজকের ক্যাশ সংগ্রহ সামারি ({selectedDate})
            </h3>
            {existingClosing && (
              <span className="px-2.5 py-0.5 rounded-full bg-emerald-100 text-emerald-700 text-xs font-bold inline-flex items-center gap-1">
                <CheckCircle2 className="w-3 h-3" /> ক্লোজিং সম্পন্ন
              </span>
            )}
          </div>

          <div className="flex items-center gap-2 text-xs">
            <Calendar className="w-4 h-4 text-slate-400" />
            <input
              type="date"
              value={selectedDate}
              onChange={(e) => setSelectedDate(e.target.value)}
              className="px-3 py-1.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl font-bold text-slate-800 dark:text-slate-200"
            />
          </div>
        </div>

        <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
          <div className="p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700/60">
            <span className="text-[11px] text-slate-500 font-bold block uppercase">ঋণ কিস্তি আদায়</span>
            <strong className="text-base sm:text-lg font-black text-blue-600">
              {formatTaka(totalLoanCash + totalLoanDigital)}
            </strong>
            <span className="text-[10px] text-slate-400 block mt-0.5">
              ক্যাশ: {formatTaka(totalLoanCash)} | ডিজিটাল: {formatTaka(totalLoanDigital)}
            </span>
          </div>

          <div className="p-3.5 rounded-2xl bg-emerald-50/60 dark:bg-emerald-950/40 border border-emerald-200/60 dark:border-emerald-800/50">
            <span className="text-[11px] text-emerald-700 dark:text-emerald-400 font-bold block uppercase">
              সঞ্চয় ও ডিপিএস জমা
            </span>
            <strong className="text-base sm:text-lg font-black text-emerald-600">
              {formatTaka(totalSavingsDepositCash + totalDpsCash)}
            </strong>
            <span className="text-[10px] text-slate-400 block mt-0.5">
              সঞ্চয়: {formatTaka(totalSavingsDepositCash)} | ডিপিএস: {formatTaka(totalDpsCash)}
            </span>
          </div>

          <div className="p-3.5 rounded-2xl bg-rose-50/60 dark:bg-rose-950/40 border border-rose-200/60 dark:border-rose-800/50">
            <span className="text-[11px] text-rose-700 dark:text-rose-400 font-bold block uppercase">
              সঞ্চয় উত্তোলন (মাইনাস)
            </span>
            <strong className="text-base sm:text-lg font-black text-rose-600">
              -{formatTaka(totalSavingsWithdrawCash)}
            </strong>
            <span className="text-[10px] text-slate-400 block mt-0.5">সদস্যকে ফেরত ক্যাশ</span>
          </div>

          <div className="p-3.5 rounded-2xl bg-amber-50 dark:bg-amber-950/40 border border-amber-300/80 dark:border-amber-800/80">
            <span className="text-[11px] text-amber-800 dark:text-amber-300 font-black block uppercase">
              নেট ক্যাশ হাতে আছে (In Hand)
            </span>
            <strong className="text-lg sm:text-xl font-black text-amber-600 dark:text-amber-400">
              {formatTaka(netCashInHand)}
            </strong>
            <span className="text-[10px] text-slate-500 block mt-0.5">
              হ্যান্ড-ওভার যোগ্য নগদ টাকা
            </span>
          </div>
        </div>
      </div>

      {/* Area Filtering Tabs & Search */}
      <div className="bg-white dark:bg-slate-900 p-4 sm:p-5 rounded-3xl border border-slate-200 dark:border-slate-800 shadow-xs space-y-3">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <MapPin className="w-4 h-4 text-blue-600" />
            <h4 className="font-extrabold text-sm text-slate-900 dark:text-white">
              এলাকা / গ্রাম অনুযায়ী ফিল্টার করুন:
            </h4>
          </div>

          <div className="relative w-48 sm:w-64">
            <Search className="w-4 h-4 absolute left-3 top-2.5 text-slate-400" />
            <input
              type="text"
              placeholder="সদস্য খুঁজুন..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full pl-9 pr-3 py-1.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-xs"
            />
          </div>
        </div>

        {/* Area Pills */}
        <div className="flex flex-wrap gap-2 pt-1">
          <button
            onClick={() => setSelectedArea('all')}
            className={`px-3.5 py-1.5 rounded-xl text-xs font-extrabold transition ${
              selectedArea === 'all'
                ? 'bg-blue-600 text-white shadow-sm'
                : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200'
            }`}
          >
            সব এলাকা ({members.length})
          </button>
          {allAreas.map((area) => {
            const count = members.filter((m) => (m.area || m.address || '').trim() === area).length;
            return (
              <button
                key={area}
                onClick={() => setSelectedArea(area)}
                className={`px-3.5 py-1.5 rounded-xl text-xs font-extrabold transition ${
                  selectedArea === area
                    ? 'bg-blue-600 text-white shadow-sm'
                    : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200'
                }`}
              >
                {area} ({count})
              </button>
            );
          })}
        </div>
      </div>

      {/* Field Member Cards Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {filteredMembers.map((m) => {
          const metrics = getMemberMetrics(m);
          return (
            <div
              key={m.id}
              className="bg-white dark:bg-slate-900 rounded-3xl p-5 border border-slate-200 dark:border-slate-800 shadow-xs flex flex-col justify-between hover:border-blue-300 dark:hover:border-blue-700 transition"
            >
              <div>
                {/* Header row */}
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <div className="w-12 h-12 rounded-2xl bg-blue-100 dark:bg-blue-950 text-blue-700 dark:text-blue-300 font-black text-sm flex items-center justify-center shrink-0 overflow-hidden shadow-inner">
                      {m.photo ? (
                        <img src={m.photo} alt={m.name} className="w-full h-full object-cover" />
                      ) : (
                        m.name.substring(0, 1)
                      )}
                    </div>
                    <div>
                      <h4 className="font-extrabold text-base text-slate-900 dark:text-white">
                        {m.name}
                      </h4>
                      <span className="text-xs text-blue-600 font-mono font-bold block">
                        আইডি: {m.id}
                      </span>
                    </div>
                  </div>

                  {m.phone && (
                    <a
                      href={`tel:${m.phone}`}
                      className="p-2.5 rounded-xl bg-emerald-50 dark:bg-emerald-950/60 text-emerald-600 hover:bg-emerald-100 transition"
                      title="সরাসরি কল দিন"
                    >
                      <Phone className="w-4 h-4" />
                    </a>
                  )}
                </div>

                {/* Details */}
                <div className="grid grid-cols-2 gap-2 mt-4 pt-3 border-t border-slate-100 dark:border-slate-800 text-xs">
                  <div>
                    <span className="text-[11px] text-slate-400 block font-medium">এলাকা:</span>
                    <strong className="text-slate-700 dark:text-slate-300 font-bold">
                      {m.area || m.address || '—'}
                    </strong>
                  </div>
                  <div>
                    <span className="text-[11px] text-slate-400 block font-medium">নির্ধারিত কিস্তি:</span>
                    <strong className="text-blue-600 font-black">
                      {formatTaka(metrics.monthlyInstallment)}
                    </strong>
                  </div>
                  <div>
                    <span className="text-[11px] text-slate-400 block font-medium">বকেয়া ঋণ:</span>
                    <strong className="text-rose-600 font-black">
                      {formatTaka(metrics.dueAmount)}
                    </strong>
                  </div>
                  <div>
                    <span className="text-[11px] text-slate-400 block font-medium">সঞ্চয় স্থিতি:</span>
                    <strong className="text-emerald-600 font-black">
                      {formatTaka(m.savingsBalance || 0)}
                    </strong>
                  </div>
                </div>
              </div>

              {/* Action Buttons */}
              <div className="mt-4 pt-3 border-t border-slate-100 dark:border-slate-800 flex items-center gap-2">
                <button
                  onClick={() => onQuickCollectLoan(m)}
                  className="flex-1 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-extrabold text-xs shadow-sm flex items-center justify-center gap-1.5 transition active:scale-95"
                >
                  <HandCoins className="w-4 h-4" />
                  <span>কিস্তি আদায়</span>
                </button>
                <button
                  onClick={() => onQuickCollectSavings(m)}
                  className="flex-1 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-extrabold text-xs shadow-sm flex items-center justify-center gap-1.5 transition active:scale-95"
                >
                  <PiggyBank className="w-4 h-4" />
                  <span>সঞ্চয় জমা</span>
                </button>
                <button
                  onClick={() => onOpenPassbook(m)}
                  className="p-2.5 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200 transition"
                  title="লেজার পাসবুক দেখুন"
                >
                  <Printer className="w-4 h-4" />
                </button>
              </div>
            </div>
          );
        })}
      </div>

      {/* Cash Closing Modal */}
      {isClosingModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/70 backdrop-blur-xs">
          <div className="bg-white dark:bg-slate-900 w-full max-w-lg rounded-3xl p-6 border border-slate-200 dark:border-slate-800 shadow-2xl relative animate-scale-up">
            <button
              onClick={() => setIsClosingModalOpen(false)}
              className="absolute top-5 right-5 text-slate-400 hover:text-slate-600 p-1"
            >
              <X className="w-5 h-5" />
            </button>

            <div className="flex items-center gap-3 mb-5">
              <div className="w-12 h-12 rounded-2xl bg-amber-500 text-slate-950 flex items-center justify-center font-black">
                <ShieldCheck className="w-7 h-7" />
              </div>
              <div>
                <h3 className="text-lg font-black text-slate-900 dark:text-white">
                  দৈনিক ক্যাশ ক্লোজিং ও রিকনসিলিয়েশন
                </h3>
                <p className="text-xs text-slate-500">তারিখ: {selectedDate} | কালেক্টর: {collectorName || 'মোঃ শিপন'}</p>
              </div>
            </div>

            <form onSubmit={handleConfirmClosing} className="space-y-4">
              <div className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 space-y-2 text-xs">
                <div className="flex justify-between">
                  <span className="text-slate-500">মোট ঋণ কিস্তি ক্যাশ:</span>
                  <span className="font-bold">{formatTaka(totalLoanCash)}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">মোট সঞ্চয় জমা ক্যাশ:</span>
                  <span className="font-bold text-emerald-600">+{formatTaka(totalSavingsDepositCash)}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">মোট ডিপিএস কিস্তি ক্যাশ:</span>
                  <span className="font-bold text-indigo-600">+{formatTaka(totalDpsCash)}</span>
                </div>
                <div className="flex justify-between text-rose-600 font-bold">
                  <span>সঞ্চয় উত্তোলন (প্রদত্ত ক্যাশ):</span>
                  <span>-{formatTaka(totalSavingsWithdrawCash)}</span>
                </div>
                <div className="flex justify-between text-sm font-black text-amber-700 dark:text-amber-400 pt-2 border-t border-slate-200 dark:border-slate-700">
                  <span>ম্যানেজারকে হস্তান্তরের নগদ ক্যাশ:</span>
                  <span>{formatTaka(netCashInHand)}</span>
                </div>
                <div className="flex justify-between text-slate-400 pt-1">
                  <span>ডিজিটাল লেনদেন (বিকাশ/নগদ/ব্যাংক):</span>
                  <span>{formatTaka(totalDigitalCollected)}</span>
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                  ভেরিফিকেশন নোট / মন্তব্য:
                </label>
                <textarea
                  rows={2}
                  placeholder="যেমন: সকল ক্যাশ হিসাব মিলিয়ে ম্যানেজারের নিকট হস্তান্তর করা হলো..."
                  value={closingNotes}
                  onChange={(e) => setClosingNotes(e.target.value)}
                  className="w-full p-3 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs"
                />
              </div>

              <div className="flex justify-end gap-2.5 pt-2">
                <button
                  type="button"
                  onClick={() => setIsClosingModalOpen(false)}
                  className="px-4 py-2.5 rounded-xl text-xs font-bold text-slate-600 hover:bg-slate-100 transition"
                >
                  বাতিল
                </button>
                <button
                  type="submit"
                  className="px-5 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-black text-xs shadow-md transition"
                >
                  ক্লোজিং সম্পন্ন ও ভেরিফাই করুন
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
