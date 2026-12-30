import React, { useRef } from 'react';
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
  TrendingUp,
  FileText,
  ShieldCheck
} from 'lucide-react';
import { Member, CollectionRecord, SavingsTransaction, DpsTransaction, SystemSettings } from '../types';
import { formatTaka, formatPhone, getMemberMetrics, getMemberInstallmentMonths, getPaidAmountForMonth, MONTH_NAMES_BN, formatCollectionDate } from '../utils/calculations';
import { generateMemberPassbookPdf } from '../utils/pdfExport';

interface PassbookModalProps {
  isOpen: boolean;
  member: Member | null;
  settings: SystemSettings;
  collections: CollectionRecord[];
  savingsTransactions: SavingsTransaction[];
  dpsTransactions: DpsTransaction[];
  onClose: () => void;
}

export const PassbookModal: React.FC<PassbookModalProps> = ({
  isOpen,
  member,
  settings,
  collections,
  savingsTransactions,
  dpsTransactions,
  onClose
}) => {
  const printAreaRef = useRef<HTMLDivElement | null>(null);

  if (!isOpen || !member) return null;

  const metrics = getMemberMetrics(member);
  const memberCollections = collections.filter((c) => String(c.memberId) === String(member.id));
  const memberSavings = savingsTransactions.filter((s) => String(s.memberId) === String(member.id));
  const memberDps = dpsTransactions.filter((d) => String(d.memberId) === String(member.id));

  const installmentMonths = getMemberInstallmentMonths(member);

  const handleDownloadPdf = () => {
    generateMemberPassbookPdf(
      member,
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
    <div className="fixed inset-0 z-50 flex items-center justify-center p-1 sm:p-4 overflow-y-auto overflow-x-hidden bg-slate-950/70 backdrop-blur-xs">
      <div className="relative w-full max-w-4xl bg-white dark:bg-slate-900 rounded-2xl sm:rounded-3xl shadow-2xl border border-slate-200 dark:border-slate-800 overflow-hidden overflow-x-hidden z-10 flex flex-col max-h-[96vh] sm:max-h-[94vh] my-auto animate-scale-up">
        {/* Modal Top Actions Header (hidden on print) */}
        <div className="p-3 sm:p-5 bg-gradient-to-r from-blue-700 via-indigo-800 to-slate-900 text-white flex items-center justify-between shrink-0 no-print gap-2">
          <div className="flex items-center gap-2 sm:gap-3 min-w-0">
            <div className="w-8 h-8 sm:w-10 sm:h-10 rounded-xl sm:rounded-2xl bg-white/20 flex items-center justify-center shrink-0">
              <FileText className="w-4 h-4 sm:w-5 sm:h-5 text-white" />
            </div>
            <div className="min-w-0">
              <h3 className="font-extrabold text-xs sm:text-lg truncate">
                সদস্য ব্যক্তিগত পাসবুক ও হিসাব লেজার
              </h3>
              <p className="text-[10px] sm:text-xs text-blue-200 truncate">
                {member.name} (আইডি: {member.id})
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <button
              onClick={handleDownloadPdf}
              className="inline-flex items-center gap-1 px-2.5 sm:px-3.5 py-1.5 sm:py-2 rounded-xl bg-emerald-500 hover:bg-emerald-600 text-white font-extrabold text-xs shadow-md transition shrink-0"
              title="পিডিএফ ফাইল ডাউনলোড করুন"
            >
              <Download className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
              <span className="hidden sm:inline">PDF ডাউনলোড</span>
            </button>
            <button
              onClick={handlePrint}
              className="inline-flex items-center gap-1 px-2.5 sm:px-3.5 py-1.5 sm:py-2 rounded-xl bg-white/20 hover:bg-white/30 text-white font-extrabold text-xs transition shrink-0"
              title="প্রিন্ট করুন"
            >
              <Printer className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
              <span className="hidden sm:inline">প্রিন্ট</span>
            </button>
            <button
              onClick={onClose}
              className="p-1.5 sm:p-2 text-white/80 hover:text-white hover:bg-white/10 rounded-xl transition"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Printable Passbook Body */}
        <div ref={printAreaRef} className="p-3 sm:p-6 overflow-y-auto overflow-x-hidden w-full max-w-full space-y-4 sm:space-y-6 print:p-0 print:space-y-4">
          {/* Somiti Header for Print */}
          <div className="text-center border-b pb-3 sm:pb-4 border-slate-200 dark:border-slate-800">
            <h1 className="text-lg sm:text-3xl font-black text-slate-900 dark:text-white tracking-tight">
              {settings.somitiName || 'দশ তারা সমবায় সমিতি'}
            </h1>
            <p className="text-[11px] sm:text-sm text-slate-500 mt-0.5">
              {settings.address || 'টানা ব্রীজ আনন্দ বাজার, ইসলামপুর,জামালপুর'} | ফোন: {settings.phone || '01982-972228'}
            </p>
            <div className="inline-block mt-1.5 px-2.5 py-0.5 rounded-full bg-blue-50 dark:bg-blue-950/50 text-blue-700 dark:text-blue-300 font-extrabold text-[10px] sm:text-xs uppercase tracking-wider border border-blue-200/50">
              সদস্য ব্যক্তিগত পাসবুক ও পূর্ণাঙ্গ লেজার (Member Passbook Ledger)
            </div>
          </div>

          {/* Member Profile & KYC Grid */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3 sm:gap-4 bg-slate-50 dark:bg-slate-800/60 p-3 sm:p-5 rounded-2xl border border-slate-200 dark:border-slate-800 text-xs">
            <div className="flex items-center gap-3 md:border-r md:border-slate-200 md:dark:border-slate-700 md:pr-3">
              <div className="w-12 h-12 sm:w-14 sm:h-14 rounded-2xl bg-white dark:bg-slate-700 border border-slate-200 dark:border-slate-600 flex items-center justify-center text-slate-800 dark:text-white font-black text-base sm:text-lg overflow-hidden shrink-0 shadow-inner">
                {member.photo ? (
                  <img src={member.photo} alt={member.name} className="w-full h-full object-cover" />
                ) : (
                  member.name.substring(0, 1)
                )}
              </div>
              <div className="min-w-0">
                <h4 className="font-extrabold text-sm sm:text-base text-slate-900 dark:text-white truncate">{member.name}</h4>
                <span className="text-xs text-blue-600 font-mono font-bold block">আইডি: {member.id}</span>
                <span className="text-xs text-slate-500 flex items-center gap-1 mt-0.5 truncate">
                  <Phone className="w-3 h-3 text-slate-400 shrink-0" /> {formatPhone(member.phone) || '—'}
                </span>
              </div>
            </div>

            <div className="space-y-1 text-xs text-slate-600 dark:text-slate-300 md:border-r md:border-slate-200 md:dark:border-slate-700 md:pr-3">
              <div className="flex items-center gap-1.5">
                <MapPin className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                <span className="truncate">ঠিকানা/এলাকা: <strong>{member.area || member.address || '—'}</strong></span>
              </div>
              <div className="flex items-center gap-1.5">
                <Calendar className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                <span>ভর্তির তারিখ: <strong>{member.joinDate || 'May 2026'}</strong></span>
              </div>
              <div>
                <span>এনআইডি নং: <strong>{member.nid || '—'}</strong></span>
              </div>
            </div>

            <div className="space-y-1 text-xs text-slate-600 dark:text-slate-300">
              <span className="font-bold text-slate-700 dark:text-slate-200 block text-[11px] uppercase tracking-wider">
                নমিনীর তথ্য (KYC):
              </span>
              <div className="truncate">নমিনী: <strong>{member.nomineeName || '—'}</strong> ({member.nomineeRelation || '—'})</div>
              <div>মোবাইল: <strong>{formatPhone(member.nomineePhone || '') || '—'}</strong></div>
              <div>এনআইডি: <strong>{member.nomineeNid || '—'}</strong></div>
            </div>
          </div>

          {/* Account Summaries Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 sm:gap-3">
            {/* Loan Card */}
            <div className="p-3 sm:p-4 rounded-2xl bg-blue-50/80 dark:bg-blue-950/40 border border-blue-200 dark:border-blue-800">
              <div className="flex items-center justify-between text-xs font-bold text-blue-700 dark:text-blue-300 mb-2">
                <span>ঋণ ও কিস্তি হিসাব</span>
                <CreditCard className="w-4 h-4 text-blue-600" />
              </div>
              <div className="space-y-1 text-xs">
                <div className="flex justify-between">
                  <span className="text-slate-500">মূল ঋণ:</span>
                  <span className="font-bold">{formatTaka(member.taka)}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">মোট প্রদেয়:</span>
                  <span className="font-bold">{formatTaka(metrics.totalPayable)}</span>
                </div>
                <div className="flex justify-between text-emerald-600">
                  <span>মোট পরিশোধ:</span>
                  <span className="font-bold">{formatTaka(metrics.totalPaid)}</span>
                </div>
                <div className="flex justify-between text-rose-600 font-extrabold pt-1 border-t border-blue-200 dark:border-blue-700">
                  <span>বকেয়া ঋণ:</span>
                  <span>{formatTaka(metrics.dueAmount)}</span>
                </div>
              </div>
            </div>

            {/* Savings Card */}
            <div className="p-3 sm:p-4 rounded-2xl bg-emerald-50/80 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800">
              <div className="flex items-center justify-between text-xs font-bold text-emerald-700 dark:text-emerald-300 mb-2">
                <span>সাধারণ সঞ্চয় খতিয়ান</span>
                <PiggyBank className="w-4 h-4 text-emerald-600" />
              </div>
              <div className="space-y-1 text-xs">
                <div className="flex justify-between">
                  <span className="text-slate-500">মোট জমা রেকর্ড:</span>
                  <span className="font-bold">{memberSavings.filter((s) => s.type === 'deposit').length} বার</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">মোট উত্তোলন:</span>
                  <span className="font-bold">
                    {formatTaka(
                      memberSavings.filter((s) => s.type === 'withdraw').reduce((sum, s) => sum + s.amount, 0)
                    )}
                  </span>
                </div>
                <div className="flex justify-between text-emerald-700 dark:text-emerald-300 font-black text-sm pt-2 border-t border-emerald-200 dark:border-emerald-700">
                  <span>বর্তমান স্থিতি:</span>
                  <span>{formatTaka(member.savingsBalance || 0)}</span>
                </div>
              </div>
            </div>

            {/* DPS Card */}
            <div className="p-3 sm:p-4 rounded-2xl bg-indigo-50/80 dark:bg-indigo-950/40 border border-indigo-200 dark:border-indigo-800">
              <div className="flex items-center justify-between text-xs font-bold text-indigo-700 dark:text-indigo-300 mb-2">
                <span>ডিপিএস / মেয়াদী আমানত</span>
                <TrendingUp className="w-4 h-4 text-indigo-600" />
              </div>
              {member.dpsAccount ? (
                <div className="space-y-1 text-xs">
                  <div className="flex justify-between">
                    <span className="text-slate-500">মাসিক কিস্তি:</span>
                    <span className="font-bold">{formatTaka(member.dpsAccount.monthlyAmount)}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-500">জমাকৃত কিস্তি:</span>
                    <span className="font-bold">
                      {member.dpsAccount.totalInstallmentsPaid} / {member.dpsAccount.durationMonths} মাস
                    </span>
                  </div>
                  <div className="flex justify-between text-indigo-700 dark:text-indigo-300 font-black pt-1 border-t border-indigo-200 dark:border-indigo-700">
                    <span>জমাকৃত মূলধন:</span>
                    <span>{formatTaka(member.dpsAccount.totalDeposited)}</span>
                  </div>
                </div>
              ) : (
                <p className="text-xs text-slate-400 py-3 text-center">কোনো ডিপিএস একাউন্ট নেই</p>
              )}
            </div>
          </div>

          {/* Section 1: Loan Installment Ledger Table */}
          <div className="w-full max-w-full">
            <h4 className="font-extrabold text-xs sm:text-sm text-slate-900 dark:text-white mb-2 flex items-center gap-2">
              <span className="w-2.5 h-2.5 rounded-full bg-blue-600 inline-block shrink-0" />
              <span>১. ঋণ কিস্তি আদায় খতিয়ান (Loan Installment Ledger)</span>
            </h4>
            <div className="w-full max-w-full border border-slate-200 dark:border-slate-800 rounded-xl overflow-x-auto">
              <table className="w-full text-left text-xs min-w-[460px] sm:min-w-full">
                <thead className="bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 font-bold uppercase text-[9px] sm:text-[10px]">
                  <tr>
                    <th className="py-2 px-1.5 sm:px-3 text-center w-8">#</th>
                    <th className="py-2 px-1.5 sm:px-3">নির্ধারিত মাস</th>
                    <th className="py-2 px-1.5 sm:px-3 text-right">নির্ধারিত কিস্তি</th>
                    <th className="py-2 px-1.5 sm:px-3 text-right">আদায়কৃত</th>
                    <th className="py-2 px-1.5 sm:px-3 text-right">বকেয়া</th>
                    <th className="py-2 px-1.5 sm:px-3 text-center">অবস্থা</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800 font-medium text-[11px] sm:text-xs">
                  {installmentMonths.map((m, idx) => {
                    const paid = getPaidAmountForMonth(member.months, m.key);
                    const isPaid = paid !== null && paid >= metrics.monthlyInstallment;
                    const isPartial = paid !== null && paid > 0 && paid < metrics.monthlyInstallment;
                    const due = isPaid ? 0 : isPartial ? metrics.monthlyInstallment - (paid || 0) : metrics.monthlyInstallment;

                    return (
                      <tr key={idx} className="hover:bg-slate-50/50 dark:hover:bg-slate-800/30">
                        <td className="py-2 px-1.5 sm:px-3 font-bold text-slate-700 dark:text-slate-300 text-center">{idx + 1}</td>
                        <td className="py-2 px-1.5 sm:px-3 font-medium text-slate-900 dark:text-white whitespace-nowrap">
                          {MONTH_NAMES_BN[m.monthIndex]} {m.year}
                        </td>
                        <td className="py-2 px-1.5 sm:px-3 text-right text-slate-600 dark:text-slate-400 whitespace-nowrap">
                          {formatTaka(metrics.monthlyInstallment)}
                        </td>
                        <td className="py-2 px-1.5 sm:px-3 text-right font-black text-emerald-600 whitespace-nowrap">
                          {paid !== null ? formatTaka(paid) : '—'}
                        </td>
                        <td className="py-2 px-1.5 sm:px-3 text-right font-bold text-rose-600 whitespace-nowrap">
                          {due > 0 ? formatTaka(due) : '০'}
                        </td>
                        <td className="py-2 px-1.5 sm:px-3 text-center whitespace-nowrap">
                          {isPaid && (
                            <span className="inline-flex items-center gap-0.5 text-[10px] sm:text-[11px] font-bold text-emerald-600">
                              <CheckCircle2 className="w-3 h-3" /> পরিশোধিত
                            </span>
                          )}
                          {isPartial && (
                            <span className="inline-flex items-center gap-0.5 text-[10px] sm:text-[11px] font-bold text-amber-600">
                              <Clock className="w-3 h-3" /> আংশিক
                            </span>
                          )}
                          {!isPaid && !isPartial && (
                            <span className="inline-flex items-center gap-0.5 text-[10px] sm:text-[11px] font-bold text-rose-600">
                              <AlertCircle className="w-3 h-3" /> বকেয়া
                            </span>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>

          {/* Section 2: Recent Savings Ledger Transactions */}
          {memberSavings.length > 0 && (
            <div className="w-full max-w-full">
              <h4 className="font-extrabold text-xs sm:text-sm text-slate-900 dark:text-white mb-2 flex items-center gap-2">
                <span className="w-2.5 h-2.5 rounded-full bg-emerald-600 inline-block shrink-0" />
                <span>২. সাধারণ সঞ্চয় লেনদেন বিবরণী (Savings Transactions)</span>
              </h4>
              <div className="w-full max-w-full border border-slate-200 dark:border-slate-800 rounded-xl overflow-x-auto">
                <table className="w-full text-left text-xs min-w-[420px] sm:min-w-full">
                  <thead className="bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 font-bold uppercase text-[9px] sm:text-[10px]">
                    <tr>
                      <th className="py-2 px-2">তারিখ</th>
                      <th className="py-2 px-2">রসিদ নং</th>
                      <th className="py-2 px-2">ধরন</th>
                      <th className="py-2 px-2 text-right">টাকা</th>
                      <th className="py-2 px-2 text-right">ব্যালেন্স</th>
                      <th className="py-2 px-2 text-center">মাধ্যম</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-[11px] sm:text-xs">
                    {memberSavings.map((tx) => (
                      <tr key={tx.id}>
                        <td className="py-2 px-2 whitespace-nowrap">{formatCollectionDate(tx.date)}</td>
                        <td className="py-2 px-2 font-mono text-slate-500 whitespace-nowrap">{tx.receiptNo}</td>
                        <td className="py-2 px-2 font-bold whitespace-nowrap">
                          {tx.type === 'deposit' ? (
                            <span className="text-emerald-600">+ জমা</span>
                          ) : (
                            <span className="text-rose-600">- উত্তোলন</span>
                          )}
                        </td>
                        <td className="py-2 px-2 text-right font-black whitespace-nowrap">{formatTaka(tx.amount)}</td>
                        <td className="py-2 px-2 text-right font-bold text-slate-700 dark:text-slate-300 whitespace-nowrap">
                          {tx.balanceAfter !== undefined ? formatTaka(tx.balanceAfter) : '—'}
                        </td>
                        <td className="py-2 px-2 text-center whitespace-nowrap">{tx.paymentMethod}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* Verification Signatures (Visible on Print and Responsive on Screen) */}
          <div className="pt-6 border-t border-slate-200 dark:border-slate-800 grid grid-cols-3 gap-2 sm:gap-6 text-center text-[10px] sm:text-xs text-slate-600 dark:text-slate-400">
            <div className="flex flex-col items-center">
              <div className="w-full max-w-[90px] sm:max-w-[150px] border-b border-slate-400 mb-1.5" />
              <span className="leading-tight">সদস্যের স্বাক্ষর</span>
            </div>
            <div className="flex flex-col items-center">
              <div className="w-full max-w-[90px] sm:max-w-[150px] border-b border-slate-400 mb-1.5" />
              <span className="leading-tight">মাঠকর্মী / ক্যাশিয়ার</span>
            </div>
            <div className="flex flex-col items-center">
              <div className="w-full max-w-[90px] sm:max-w-[150px] border-b border-slate-400 mb-1.5" />
              <span className="leading-tight">ব্যবস্থাপক / সভাপতি</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
