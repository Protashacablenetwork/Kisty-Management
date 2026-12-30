import React, { useState, useEffect } from 'react';
import {
  X,
  Printer,
  Download,
  User,
  Phone,
  MapPin,
  Calendar,
  CreditCard,
  CheckCircle2,
  AlertCircle,
  Clock,
  PiggyBank,
  FileText,
  DollarSign,
  Search,
  Filter,
  ArrowRight
} from 'lucide-react';
import { Member, CollectionRecord, SavingsTransaction, DpsTransaction, SystemSettings } from '../types';
import {
  formatTaka,
  getMemberMetrics,
  MONTH_NAMES_BN,
  MONTH_NAMES_EN,
  getAllAvailableYears,
  formatCollectionDate
} from '../utils/calculations';
import { generateMemberMonthlyStatementPdf } from '../utils/pdfExport';

interface MonthlyMemberStatementModalProps {
  isOpen: boolean;
  member: Member | null;
  members: Member[];
  settings: SystemSettings;
  collections: CollectionRecord[];
  savingsTransactions: SavingsTransaction[];
  dpsTransactions: DpsTransaction[];
  onClose: () => void;
  onSelectMember?: (m: Member) => void;
}

export const MonthlyMemberStatementModal: React.FC<MonthlyMemberStatementModalProps> = ({
  isOpen,
  member: initialMember,
  members,
  settings,
  collections,
  savingsTransactions,
  dpsTransactions,
  onClose,
  onSelectMember
}) => {
  const [selectedMemberId, setSelectedMemberId] = useState<string | number>(
    initialMember?.id || (members[0]?.id ?? '')
  );
  const [selectedMonth, setSelectedMonth] = useState<number>(8); // Default September (0-indexed 8)
  const [selectedYear, setSelectedYear] = useState<number>(2026);
  const availableYears = getAllAvailableYears(members, [selectedYear]);

  useEffect(() => {
    if (initialMember) {
      setSelectedMemberId(initialMember.id);
    }
  }, [initialMember, isOpen]);

  if (!isOpen) return null;

  const currentMember =
    members.find((m) => String(m.id) === String(selectedMemberId)) || initialMember || members[0];

  if (!currentMember) return null;

  const metrics = getMemberMetrics(currentMember);
  const monthNameBn = MONTH_NAMES_BN[selectedMonth];
  const monthNameEn = MONTH_NAMES_EN[selectedMonth];
  const targetMonthKey = `${monthNameEn} ${selectedYear}`;
  const targetMonthKeyBn = `${monthNameBn} ${selectedYear}`;

  // Filter collections for this member for the specific month
  const memberMonthCols = collections.filter((c) => {
    if (String(c.memberId) !== String(currentMember.id)) return false;
    const cKey = (c.monthKey || '').toLowerCase();
    const targetEn = monthNameEn.toLowerCase();
    const targetBn = monthNameBn.toLowerCase();
    return (cKey.includes(targetEn) || cKey.includes(targetBn)) && cKey.includes(String(selectedYear));
  });

  const paidInMonth = memberMonthCols.reduce((sum, c) => sum + Number(c.amount || 0), 0);
  const isPaidInMonth = paidInMonth >= metrics.monthlyInstallment;
  const isPartialInMonth = paidInMonth > 0 && paidInMonth < metrics.monthlyInstallment;

  // Filter savings & dps for this member in this year
  const memberSavings = savingsTransactions.filter(
    (s) => String(s.memberId) === String(currentMember.id) && s.date && s.date.startsWith(String(selectedYear))
  );

  const memberDps = dpsTransactions.filter(
    (d) => String(d.memberId) === String(currentMember.id) && d.date && d.date.startsWith(String(selectedYear))
  );

  const handleDownloadPdf = () => {
    generateMemberMonthlyStatementPdf(
      currentMember,
      monthNameBn,
      selectedYear,
      settings.somitiName || 'দশ তারা সমবায় সমিতি',
      settings.address || 'টানা ব্রীজ আনন্দ বাজার, ইসলামপুর,জামালপুর',
      collections,
      savingsTransactions,
      dpsTransactions
    );
  };

  const handlePrint = () => {
    window.print();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-2 sm:p-4 overflow-y-auto bg-slate-950/75 backdrop-blur-xs">
      <div className="relative w-full max-w-3xl bg-white dark:bg-slate-900 rounded-3xl shadow-2xl border border-slate-200 dark:border-slate-800 overflow-hidden z-10 flex flex-col max-h-[94vh] my-auto animate-scale-up">
        {/* Header Banner */}
        <div className="p-4 sm:p-5 bg-gradient-to-r from-blue-700 via-indigo-800 to-slate-900 text-white flex items-center justify-between shrink-0 no-print">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-white/20 flex items-center justify-center shrink-0">
              <FileText className="w-5 h-5 text-white" />
            </div>
            <div>
              <h3 className="font-extrabold text-base sm:text-lg">
                সদস্য একক মাসিক কিস্তি ও স্টেটমেন্ট
              </h3>
              <p className="text-xs text-blue-200">
                নির্দিষ্ট মাসের কিস্তি আদায়, বকেয়া এবং সার্বিক ঋণ অগ্রগতি স্টেটমেন্ট
              </p>
            </div>
          </div>

          <button
            onClick={onClose}
            className="p-1.5 text-white/70 hover:text-white rounded-xl hover:bg-white/10 transition shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Filter Toolbar (Member + Month + Year Selector) */}
        <div className="p-3 sm:p-4 bg-slate-100 dark:bg-slate-800/80 border-b border-slate-200 dark:border-slate-800 grid grid-cols-1 sm:grid-cols-3 gap-2.5 no-print">
          <div>
            <label className="block text-[11px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider mb-1">
              সদস্য নির্বাচন করুন:
            </label>
            <select
              value={selectedMemberId}
              onChange={(e) => {
                setSelectedMemberId(e.target.value);
                const found = members.find((m) => String(m.id) === e.target.value);
                if (found && onSelectMember) onSelectMember(found);
              }}
              className="w-full px-3 py-2 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl text-xs sm:text-sm font-bold text-slate-900 dark:text-white focus:ring-2 focus:ring-blue-500 focus:outline-none"
            >
              {members.map((m) => (
                <option key={m.id} value={m.id}>
                  #{m.id} - {m.name} ({m.area || m.address || 'এলাকা'})
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-[11px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider mb-1">
              মাস:
            </label>
            <select
              value={selectedMonth}
              onChange={(e) => setSelectedMonth(Number(e.target.value))}
              className="w-full px-3 py-2 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl text-xs sm:text-sm font-bold text-slate-900 dark:text-white focus:ring-2 focus:ring-blue-500 focus:outline-none"
            >
              {MONTH_NAMES_BN.map((m, idx) => (
                <option key={idx} value={idx}>
                  {m}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-[11px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider mb-1">
              সাল:
            </label>
            <select
              value={selectedYear}
              onChange={(e) => setSelectedYear(Number(e.target.value))}
              className="w-full px-3 py-2 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl text-xs sm:text-sm font-bold text-slate-900 dark:text-white focus:ring-2 focus:ring-blue-500 focus:outline-none"
            >
              {availableYears.map((y) => (
                <option key={y} value={y}>
                  {y} সাল
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Scrollable Printable Statement Body */}
        <div className="p-4 sm:p-6 overflow-y-auto space-y-5 custom-scroll flex-1">
          {/* Somiti Print Header (Visible during printing) */}
          <div className="hidden print:block text-center border-b border-slate-300 pb-3 mb-4 space-y-1">
            <h1 className="text-xl font-black text-slate-900">{settings.somitiName || 'দশ তারা সমবায় সমিতি'}</h1>
            <p className="text-xs text-slate-600">{settings.address}</p>
            <h2 className="text-sm font-bold text-blue-900 pt-1">
              সদস্য ব্যক্তিগত মাসিক কিস্তি ও হিসাব বিবরণী — {targetMonthKeyBn}
            </h2>
          </div>

          {/* Member Card Summary */}
          <div className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700/80 flex flex-wrap items-center justify-between gap-3">
            <div className="space-y-1">
              <div className="flex items-center gap-2">
                <h2 className="text-lg font-black text-slate-900 dark:text-white">{currentMember.name}</h2>
                <span className="px-2 py-0.5 rounded-full text-xs font-mono font-bold bg-blue-100 text-blue-700 dark:bg-blue-950 dark:text-blue-300">
                  #{currentMember.id}
                </span>
              </div>
              <p className="text-xs text-slate-500 dark:text-slate-400 flex flex-wrap items-center gap-3">
                <span>📱 {currentMember.phone || '—'}</span>
                <span>📍 {currentMember.address || currentMember.area || '—'}</span>
                {currentMember.nomineeName && <span>👤 নমিনী: {currentMember.nomineeName} ({currentMember.nomineeRelation || '—'})</span>}
              </p>
            </div>

            <div className="text-right">
              <span className="text-[11px] text-slate-400 font-bold block uppercase tracking-wider">মাসিক কিস্তি বিবরণী</span>
              <span className="text-base font-extrabold text-blue-600 dark:text-blue-400">
                {targetMonthKeyBn}
              </span>
            </div>
          </div>

          {/* Specific Month Progress Banner */}
          <div className="space-y-2">
            <h4 className="font-extrabold text-sm text-slate-900 dark:text-white flex items-center gap-2">
              <Calendar className="w-4 h-4 text-indigo-600" />
              <span>{targetMonthKeyBn} মাসের কিস্তি ও আদায়ের সারসংক্ষেপ:</span>
            </h4>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div className="p-3.5 rounded-2xl bg-indigo-50/80 dark:bg-indigo-950/40 border border-indigo-200 dark:border-indigo-900/60">
                <span className="text-[11px] font-bold text-indigo-700 dark:text-indigo-300 block uppercase">
                  নির্ধারিত মাসিক কিস্তি
                </span>
                <span className="text-lg font-black text-indigo-900 dark:text-indigo-200 block mt-1">
                  {formatTaka(metrics.monthlyInstallment)}
                </span>
              </div>

              <div className="p-3.5 rounded-2xl bg-emerald-50/80 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-900/60">
                <span className="text-[11px] font-bold text-emerald-700 dark:text-emerald-300 block uppercase">
                  {monthNameBn} মাসে জমার পরিমাণ
                </span>
                <span className="text-lg font-black text-emerald-700 dark:text-emerald-300 block mt-1">
                  {formatTaka(paidInMonth)}
                </span>
              </div>

              <div
                className={`p-3.5 rounded-2xl border ${
                  isPaidInMonth
                    ? 'bg-emerald-50/80 border-emerald-200 text-emerald-800 dark:bg-emerald-950/40 dark:border-emerald-900'
                    : isPartialInMonth
                    ? 'bg-amber-50/80 border-amber-200 text-amber-800 dark:bg-amber-950/40 dark:border-amber-900'
                    : 'bg-rose-50/80 border-rose-200 text-rose-800 dark:bg-rose-950/40 dark:border-rose-900'
                }`}
              >
                <span className="text-[11px] font-bold block uppercase">চলতি মাসের অবস্থা</span>
                <span className="text-lg font-black block mt-1 flex items-center gap-1.5">
                  {isPaidInMonth ? (
                    <>
                      <CheckCircle2 className="w-5 h-5 text-emerald-600" />
                      <span>পরিশোধিত</span>
                    </>
                  ) : isPartialInMonth ? (
                    <>
                      <Clock className="w-5 h-5 text-amber-600" />
                      <span>আংশিক জমা</span>
                    </>
                  ) : (
                    <>
                      <AlertCircle className="w-5 h-5 text-rose-600" />
                      <span>বকেয়া</span>
                    </>
                  )}
                </span>
              </div>
            </div>
          </div>

          {/* Receipts Table for this Month */}
          <div className="space-y-2">
            <h4 className="font-extrabold text-xs text-slate-700 dark:text-slate-300 flex items-center gap-1.5">
              <CreditCard className="w-4 h-4 text-emerald-600" />
              <span>{targetMonthKeyBn} মাসে জমাকৃত রসিদের ইতিহাস ({memberMonthCols.length} টি রসিদ):</span>
            </h4>

            <div className="border border-slate-200 dark:border-slate-800 rounded-2xl overflow-hidden shadow-xs">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 font-bold uppercase text-[10px] tracking-wider">
                  <tr>
                    <th className="py-2.5 px-3">রসিদ নং</th>
                    <th className="py-2.5 px-3">তারিখ</th>
                    <th className="py-2.5 px-3">মাধ্যম</th>
                    <th className="py-2.5 px-3">সংগ্রহকারী</th>
                    <th className="py-2.5 px-3 text-right">আদায়ের পরিমাণ</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800 font-medium">
                  {memberMonthCols.length === 0 ? (
                    <tr>
                      <td colSpan={5} className="py-6 text-center text-slate-400 font-semibold">
                        এই মাসে ({targetMonthKeyBn}) কোনো কিস্তি জমার রসিদ পাওয়া যায়নি।
                      </td>
                    </tr>
                  ) : (
                    memberMonthCols.map((col) => (
                      <tr key={col.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                        <td className="py-2.5 px-3 font-mono font-bold text-blue-600 dark:text-blue-400">
                          {col.receiptNo || '—'}
                        </td>
                        <td className="py-2.5 px-3 text-slate-600 dark:text-slate-300">
                          {formatCollectionDate(col.date)}
                        </td>
                        <td className="py-2.5 px-3">
                          <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300">
                            {col.paymentMethod || 'Cash'}
                          </span>
                        </td>
                        <td className="py-2.5 px-3 text-slate-600 dark:text-slate-300">{col.collectorName || '—'}</td>
                        <td className="py-2.5 px-3 text-right font-black text-emerald-600 dark:text-emerald-400">
                          {formatTaka(col.amount)}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>

          {/* Cumulative Overall Loan Progress Summary */}
          <div className="p-4 rounded-2xl bg-indigo-50/50 dark:bg-indigo-950/30 border border-indigo-100 dark:border-indigo-900/40 space-y-3">
            <h4 className="font-extrabold text-xs text-indigo-900 dark:text-indigo-300 flex items-center justify-between">
              <span>সামগ্রিক ঋণ পরিশোধ অগ্রগতি (Overall Loan Progress):</span>
              <span className="font-mono text-indigo-600 dark:text-indigo-400 font-extrabold">
                {metrics.monthsPaid} / 10 কিস্তি পরিশোধিত ({metrics.progressPercent}%)
              </span>
            </h4>

            {/* Progress Bar */}
            <div className="w-full h-2.5 bg-slate-200 dark:bg-slate-700 rounded-full overflow-hidden">
              <div
                className="h-full bg-gradient-to-r from-blue-600 to-emerald-500 transition-all duration-300"
                style={{ width: `${metrics.progressPercent}%` }}
              />
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs pt-1">
              <div>
                <span className="text-slate-400 block text-[10px] uppercase font-bold">মূল ঋণ</span>
                <strong className="text-slate-900 dark:text-white">{formatTaka(currentMember.taka)}</strong>
              </div>
              <div>
                <span className="text-slate-400 block text-[10px] uppercase font-bold">মোট প্রদেয়</span>
                <strong className="text-slate-900 dark:text-white">{formatTaka(metrics.totalPayable)}</strong>
              </div>
              <div>
                <span className="text-slate-400 block text-[10px] uppercase font-bold">সর্বমোট পরিশোধিত</span>
                <strong className="text-emerald-600 dark:text-emerald-400">{formatTaka(metrics.totalPaid)}</strong>
              </div>
              <div>
                <span className="text-slate-400 block text-[10px] uppercase font-bold">অবশিষ্ট মোট বকেয়া</span>
                <strong className="text-rose-600 dark:text-rose-400">{formatTaka(metrics.totalDue)}</strong>
              </div>
            </div>
          </div>

          {/* Savings & DPS Summary */}
          {(currentMember.savingsBalance || currentMember.dpsAccount) && (
            <div className="p-3.5 rounded-2xl bg-emerald-50/50 dark:bg-emerald-950/30 border border-emerald-100 dark:border-emerald-900/40 flex flex-wrap items-center justify-between gap-3 text-xs">
              <div className="flex items-center gap-2">
                <PiggyBank className="w-4 h-4 text-emerald-600" />
                <span className="font-bold text-slate-800 dark:text-slate-200">
                  সাধারণ সঞ্চয় স্থিতি: <strong>{formatTaka(currentMember.savingsBalance || 0)}</strong>
                </span>
              </div>
              {currentMember.dpsAccount && (
                <div className="flex items-center gap-2">
                  <span className="font-bold text-indigo-700 dark:text-indigo-300">
                    ডিপিএস জমাকৃত মূলধন: <strong>{formatTaka(currentMember.dpsAccount.totalDeposited)}</strong>
                  </span>
                </div>
              )}
            </div>
          )}

          {/* Print Signatures (visible on print) */}
          <div className="hidden print:flex items-center justify-between pt-12 text-xs text-slate-700">
            <div className="border-t border-slate-400 pt-1 px-8 text-center">
              সদস্যের স্বাক্ষর
            </div>
            <div className="border-t border-slate-400 pt-1 px-8 text-center">
              ক্যাশিয়ার / ম্যানেজারের স্বাক্ষর
            </div>
          </div>
        </div>

        {/* Modal Controls Footer */}
        <div className="p-3.5 sm:p-4 bg-slate-50 dark:bg-slate-800/60 border-t border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2.5 shrink-0 no-print">
          <div className="flex items-center gap-2">
            <button
              onClick={handleDownloadPdf}
              className="flex items-center gap-1.5 px-4 py-2.5 rounded-2xl bg-emerald-600 hover:bg-emerald-700 text-white font-extrabold text-xs sm:text-sm shadow-md transition"
              title="পিডিএফ ডাউনলোড করুন"
            >
              <Download className="w-4 h-4" />
              <span>PDF ডাউনলোড</span>
            </button>

            <button
              onClick={handlePrint}
              className="flex items-center gap-1.5 px-4 py-2.5 rounded-2xl bg-indigo-600 hover:bg-indigo-700 text-white font-extrabold text-xs sm:text-sm shadow-md transition"
              title="প্রিন্ট করুন"
            >
              <Printer className="w-4 h-4" />
              <span>প্রিন্ট করুন</span>
            </button>
          </div>

          <button
            onClick={onClose}
            className="px-4 py-2.5 rounded-2xl bg-slate-200 dark:bg-slate-700 text-slate-700 dark:text-slate-200 font-bold text-xs sm:text-sm hover:bg-slate-300 transition"
          >
            বন্ধ করুন
          </button>
        </div>
      </div>
    </div>
  );
};
