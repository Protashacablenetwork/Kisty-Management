import jsPDF from 'jspdf';
import { Member, CollectionRecord, SavingsTransaction, DpsTransaction } from '../types';
import { formatTaka, getMemberMetrics, getMemberInstallmentMonths, getPaidAmountForMonth, MONTH_NAMES_BN } from './calculations';

/**
 * Downloads a CSV file with BOM so Excel correctly renders UTF-8 Bengali characters
 */
export function downloadExcelCsv(filename: string, headers: string[], rows: (string | number)[][]) {
  const csvContent =
    '\uFEFF' + // UTF-8 Byte Order Mark (BOM) for Excel
    [
      headers.map((h) => `"${String(h).replace(/"/g, '""')}"`).join(','),
      ...rows.map((row) =>
        row.map((cell) => `"${String(cell ?? '').replace(/"/g, '""')}"`).join(',')
      )
    ].join('\r\n');

  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.setAttribute('href', url);
  link.setAttribute('download', `${filename}.csv`);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

/**
 * Generates and downloads Member Passbook / Ledger Statement PDF
 */
export function generateMemberPassbookPdf(
  member: Member,
  somitiName: string = 'দশ তারা সমবায় সমিতি',
  somitiAddress: string = 'টানা ব্রীজ আনন্দ বাজার, ইসলামপুর,জামালপুর',
  collections: CollectionRecord[] = [],
  savingsList: SavingsTransaction[] = [],
  dpsList: DpsTransaction[] = []
) {
  const doc = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: 'a4'
  });

  const metrics = getMemberMetrics(member);
  const memberCols = collections.filter((c) => String(c.memberId) === String(member.id));
  const memberSav = savingsList.filter((s) => String(s.memberId) === String(member.id));
  const memberDps = dpsList.filter((d) => String(d.memberId) === String(member.id));

  // Primary Colors
  doc.setFillColor(30, 58, 138); // Blue 900
  doc.rect(0, 0, 210, 32, 'F');

  // Header Title
  doc.setTextColor(255, 255, 255);
  doc.setFontSize(18);
  doc.text(somitiName, 105, 12, { align: 'center' });

  doc.setFontSize(10);
  doc.text(somitiAddress, 105, 18, { align: 'center' });
  doc.text('সদস্য ব্যক্তিগত পাসবুক ও হিসাব বিবরণী (Member Passbook & Ledger)', 105, 25, { align: 'center' });

  // Member Info Card
  doc.setFillColor(241, 245, 249);
  doc.roundedRect(12, 38, 186, 38, 3, 3, 'F');
  doc.setDrawColor(203, 213, 225);
  doc.roundedRect(12, 38, 186, 38, 3, 3, 'S');

  doc.setTextColor(15, 23, 42);
  doc.setFontSize(11);
  doc.text(`সদস্যের নাম: ${member.name}`, 18, 46);
  doc.text(`সদস্য আইডি: ${member.id}`, 18, 53);
  doc.text(`মোবাইল: ${member.phone || '—'}`, 18, 60);
  doc.text(`ঠিকানা/এলাকা: ${member.address || member.area || '—'}`, 18, 67);

  doc.text(`মূল ঋণ: Tk ${member.taka.toLocaleString()}`, 115, 46);
  doc.text(`মোট প্রদেয়: Tk ${metrics.totalPayable.toLocaleString()}`, 115, 53);
  doc.text(`পরিশোধিত: Tk ${metrics.totalPaid.toLocaleString()}`, 115, 60);
  doc.text(`বকেয়া ঋণ: Tk ${metrics.dueAmount.toLocaleString()}`, 115, 67);

  // Summary Metrics Banner
  let y = 84;
  doc.setFillColor(236, 253, 245); // Emerald-50
  doc.roundedRect(12, y, 60, 20, 2, 2, 'F');
  doc.setTextColor(4, 120, 87);
  doc.setFontSize(9);
  doc.text('সাধারণ সঞ্চয় স্থিতি', 42, y + 7, { align: 'center' });
  doc.setFontSize(12);
  doc.text(`Tk ${(member.savingsBalance || 0).toLocaleString()}`, 42, y + 15, { align: 'center' });

  doc.setFillColor(238, 242, 255); // Indigo-50
  doc.roundedRect(75, y, 60, 20, 2, 2, 'F');
  doc.setTextColor(67, 56, 202);
  doc.setFontSize(9);
  doc.text('ডিপিএস জমাকৃত মূলধন', 105, y + 7, { align: 'center' });
  doc.setFontSize(12);
  doc.text(`Tk ${(member.dpsAccount?.totalDeposited || 0).toLocaleString()}`, 105, y + 15, { align: 'center' });

  doc.setFillColor(254, 242, 242); // Rose-50
  doc.roundedRect(138, y, 60, 20, 2, 2, 'F');
  doc.setTextColor(185, 28, 28);
  doc.setFontSize(9);
  doc.text('ঋণের বর্তমান স্থিতি', 168, y + 7, { align: 'center' });
  doc.setFontSize(12);
  doc.text(metrics.isFullyPaid ? 'পরিশোধিত' : `বকেয়া Tk ${metrics.dueAmount.toLocaleString()}`, 168, y + 15, { align: 'center' });

  // Loan Schedule Table
  y = 112;
  doc.setTextColor(30, 41, 59);
  doc.setFontSize(11);
  doc.text('১. ঋণ কিস্তি পরিশোধ বিবরণী (Loan Installments):', 14, y);

  y += 5;
  doc.setFillColor(226, 232, 240);
  doc.rect(14, y, 182, 8, 'F');
  doc.setFontSize(9);
  doc.setTextColor(51, 65, 85);
  doc.text('কিস্তি নং', 20, y + 5.5);
  doc.text('মাস', 45, y + 5.5);
  doc.text('নির্ধারিত কিস্তি', 85, y + 5.5);
  doc.text('পরিশোধিত টাকা', 130, y + 5.5);
  doc.text('অবস্থা', 170, y + 5.5);

  const months = getMemberInstallmentMonths(member);
  y += 8;

  months.forEach((m, idx) => {
    if (y > 270) {
      doc.addPage();
      y = 20;
    }
    const paid = getPaidAmountForMonth(member.months, m.key);
    const isPaid = paid !== null && paid >= metrics.monthlyInstallment;
    const isPartial = paid !== null && paid > 0 && paid < metrics.monthlyInstallment;

    if (idx % 2 === 1) {
      doc.setFillColor(248, 250, 252);
      doc.rect(14, y, 182, 7, 'F');
    }

    doc.setTextColor(15, 23, 42);
    doc.setFontSize(8.5);
    doc.text(`${idx + 1}`, 22, y + 4.8);
    doc.text(`${MONTH_NAMES_BN[m.monthIndex]} ${m.year}`, 45, y + 4.8);
    doc.text(`Tk ${metrics.monthlyInstallment.toLocaleString()}`, 85, y + 4.8);
    doc.text(paid !== null ? `Tk ${paid.toLocaleString()}` : '—', 130, y + 4.8);

    if (isPaid) {
      doc.setTextColor(16, 185, 129);
      doc.text('পরিশোধিত', 170, y + 4.8);
    } else if (isPartial) {
      doc.setTextColor(245, 158, 11);
      doc.text('আংশিক', 170, y + 4.8);
    } else {
      doc.setTextColor(239, 68, 68);
      doc.text('বকেয়া', 170, y + 4.8);
    }

    y += 7;
  });

  // Nominee & Verification Footer
  if (y > 245) {
    doc.addPage();
    y = 20;
  } else {
    y += 10;
  }

  doc.setFillColor(241, 245, 249);
  doc.roundedRect(14, y, 182, 22, 2, 2, 'F');
  doc.setTextColor(30, 41, 59);
  doc.setFontSize(9);
  doc.text(`নমিনীর নাম: ${member.nomineeName || '—'}  |  সম্পর্ক: ${member.nomineeRelation || '—'}  |  মোবাইল: ${member.nomineePhone || '—'}`, 20, y + 8);
  doc.text(`এনআইডি: ${member.nid || '—'}  |  নমিনী এনআইডি: ${member.nomineeNid || '—'}`, 20, y + 15);

  // Signatures
  y += 35;
  if (y > 275) {
    doc.addPage();
    y = 35;
  }
  doc.setDrawColor(148, 163, 184);
  doc.line(25, y, 75, y);
  doc.line(135, y, 185, y);
  doc.setFontSize(9);
  doc.setTextColor(71, 85, 105);
  doc.text('সদস্যের স্বাক্ষর', 50, y + 5, { align: 'center' });
  doc.text('ম্যানেজার / ক্যাশিয়ার স্বাক্ষর', 160, y + 5, { align: 'center' });

  // Save the PDF
  doc.save(`passbook_${member.id}_${member.name.replace(/\s+/g, '_')}.pdf`);
}

/**
 * Generates and downloads Monthly Somiti Audit Report PDF
 */
export function generateMonthlyAuditReportPdf(
  monthName: string,
  year: number,
  somitiName: string,
  somitiAddress: string,
  members: Member[],
  collections: CollectionRecord[],
  totalLoanDistributed: number,
  totalLoanCollected: number,
  totalLoanDue: number,
  totalSavingsBalance: number,
  totalDpsCapital: number
) {
  const doc = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: 'a4'
  });

  // Top Banner
  doc.setFillColor(15, 23, 42); // Slate 900
  doc.rect(0, 0, 210, 34, 'F');

  doc.setTextColor(255, 255, 255);
  doc.setFontSize(18);
  doc.text(somitiName, 105, 12, { align: 'center' });

  doc.setFontSize(9);
  doc.text(somitiAddress, 105, 18, { align: 'center' });
  doc.setFontSize(11);
  doc.text(`মাসিক অডিট ও লাভ-ক্ষতি প্রতিবেদন: ${monthName} ${year}`, 105, 26, { align: 'center' });

  // Key KPI Summary
  let y = 42;
  const kpis = [
    { title: 'মোট বিতরণকৃত ঋণ', val: `Tk ${totalLoanDistributed.toLocaleString()}`, color: [30, 58, 138] },
    { title: 'মাসিক মোট আদায়', val: `Tk ${totalLoanCollected.toLocaleString()}`, color: [4, 120, 87] },
    { title: 'মোট অবশিষ্ট বকেয়া', val: `Tk ${totalLoanDue.toLocaleString()}`, color: [185, 28, 28] },
    { title: 'মোট সঞ্চয় স্থিতি', val: `Tk ${totalSavingsBalance.toLocaleString()}`, color: [109, 40, 217] }
  ];

  kpis.forEach((kpi, idx) => {
    const x = 14 + (idx % 2) * 94;
    const boxY = y + Math.floor(idx / 2) * 22;
    doc.setFillColor(248, 250, 252);
    doc.roundedRect(x, boxY, 88, 18, 2, 2, 'F');
    doc.setDrawColor(226, 232, 240);
    doc.roundedRect(x, boxY, 88, 18, 2, 2, 'S');

    doc.setTextColor(100, 116, 139);
    doc.setFontSize(8.5);
    doc.text(kpi.title, x + 6, boxY + 6);

    doc.setTextColor(kpi.color[0], kpi.color[1], kpi.color[2]);
    doc.setFontSize(11);
    doc.text(kpi.val, x + 6, boxY + 14);
  });

  // Table
  y = 92;
  doc.setTextColor(15, 23, 42);
  doc.setFontSize(11);
  doc.text(`সদস্য ভিত্তিক আদায় বিবরণী (${monthName} ${year}):`, 14, y);

  y += 5;
  doc.setFillColor(226, 232, 240);
  doc.rect(14, y, 182, 8, 'F');
  doc.setFontSize(9);
  doc.setTextColor(51, 65, 85);
  doc.text('আইডি', 18, y + 5.5);
  doc.text('সদস্যের নাম', 42, y + 5.5);
  doc.text('এলাকা', 82, y + 5.5);
  doc.text('কিস্তি (টাকা)', 118, y + 5.5);
  doc.text('আদায় (টাকা)', 148, y + 5.5);
  doc.text('অবস্থা', 178, y + 5.5);

  y += 8;
  const monthKey = `${monthName} ${year}`;

  members.forEach((m, idx) => {
    if (y > 270) {
      doc.addPage();
      y = 20;
    }
    const metrics = getMemberMetrics(m);
    const paid = getPaidAmountForMonth(m.months, monthKey);
    const isPaid = paid !== null && paid >= metrics.monthlyInstallment;

    if (idx % 2 === 1) {
      doc.setFillColor(248, 250, 252);
      doc.rect(14, y, 182, 7, 'F');
    }

    doc.setTextColor(15, 23, 42);
    doc.setFontSize(8.5);
    doc.text(String(m.id), 18, y + 4.8);
    doc.text(m.name.length > 18 ? m.name.substring(0, 18) + '...' : m.name, 42, y + 4.8);
    doc.text(m.area || m.address ? (m.area || m.address).substring(0, 14) : '—', 82, y + 4.8);
    doc.text(`Tk ${metrics.monthlyInstallment.toLocaleString()}`, 118, y + 4.8);
    doc.text(paid !== null ? `Tk ${paid.toLocaleString()}` : '0', 148, y + 4.8);

    if (isPaid) {
      doc.setTextColor(16, 185, 129);
      doc.text('পরিশোধ', 178, y + 4.8);
    } else {
      doc.setTextColor(239, 68, 68);
      doc.text('বকেয়া', 178, y + 4.8);
    }

    y += 7;
  });

  // Footer signature
  y += 20;
  if (y > 270) {
    doc.addPage();
    y = 30;
  }
  doc.setDrawColor(148, 163, 184);
  doc.line(25, y, 75, y);
  doc.line(135, y, 185, y);
  doc.setFontSize(9);
  doc.setTextColor(71, 85, 105);
  doc.text('অডিটর / হিসাবরক্ষক', 50, y + 5, { align: 'center' });
  doc.text('সভাপতি / সাধারণ সম্পাদক', 160, y + 5, { align: 'center' });

  doc.save(`audit_report_${monthName}_${year}.pdf`);
}

/**
 * Generates and downloads Individual Member Monthly Statement PDF
 */
export function generateMemberMonthlyStatementPdf(
  member: Member,
  monthName: string,
  year: number,
  somitiName: string = 'দশ তারা সমবায় সমিতি',
  somitiAddress: string = 'টানা ব্রীজ আনন্দ বাজার, ইসলামপুর,জামালপুর',
  collections: CollectionRecord[] = [],
  savingsList: SavingsTransaction[] = [],
  dpsList: DpsTransaction[] = []
) {
  const doc = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: 'a4'
  });

  const metrics = getMemberMetrics(member);
  const monthKey = `${monthName} ${year}`;
  const normalizedTargetKey = `${monthName.toLowerCase()} ${year}`;

  // Filter collections for this member and this specific month
  const memberMonthCols = collections.filter((c) => {
    if (String(c.memberId) !== String(member.id)) return false;
    const cMonthKey = (c.monthKey || '').toLowerCase();
    return cMonthKey.includes(normalizedTargetKey) || cMonthKey.includes(monthName.toLowerCase());
  });

  // Calculate month payment
  const paidInMonth = memberMonthCols.reduce((sum, c) => sum + Number(c.amount || 0), 0);
  const isPaidInMonth = paidInMonth >= metrics.monthlyInstallment;
  const isPartialInMonth = paidInMonth > 0 && paidInMonth < metrics.monthlyInstallment;

  // Filter savings & dps in this month
  const memberMonthSavings = savingsList.filter((s) => {
    if (String(s.memberId) !== String(member.id)) return false;
    return s.date && s.date.startsWith(`${year}`);
  });

  const memberMonthDps = dpsList.filter((d) => {
    if (String(d.memberId) !== String(member.id)) return false;
    return d.date && d.date.startsWith(`${year}`);
  });

  // Header Banner
  doc.setFillColor(30, 58, 138); // Blue 900
  doc.rect(0, 0, 210, 34, 'F');

  doc.setTextColor(255, 255, 255);
  doc.setFontSize(18);
  doc.text(somitiName, 105, 11, { align: 'center' });

  doc.setFontSize(9);
  doc.text(somitiAddress, 105, 17, { align: 'center' });
  doc.setFontSize(11);
  doc.text(`সদস্য একক মাসিক কিস্তি ও স্টেটমেন্ট: ${monthName} ${year}`, 105, 25, { align: 'center' });

  // Date badge
  doc.setFontSize(8.5);
  doc.text(`ইস্যু তারিখ: ${new Date().toLocaleDateString('bn-BD')}`, 105, 30, { align: 'center' });

  // Member Information Card
  let y = 40;
  doc.setFillColor(241, 245, 249);
  doc.roundedRect(12, y, 186, 36, 3, 3, 'F');
  doc.setDrawColor(203, 213, 225);
  doc.roundedRect(12, y, 186, 36, 3, 3, 'S');

  doc.setTextColor(15, 23, 42);
  doc.setFontSize(10.5);
  doc.text(`সদস্যের নাম: ${member.name}`, 18, y + 8);
  doc.text(`আইডি: #${member.id}`, 18, y + 15);
  doc.text(`মোবাইল: ${member.phone || '—'}`, 18, y + 22);
  doc.text(`ঠিকানা/এলাকা: ${member.address || member.area || '—'}`, 18, y + 29);

  doc.text(`মূল ঋণ: Tk ${member.taka.toLocaleString()}`, 115, y + 8);
  doc.text(`মোট প্রদেয়: Tk ${metrics.totalPayable.toLocaleString()}`, 115, y + 15);
  doc.text(`নমিনী: ${member.nomineeName || '—'} (${member.nomineeRelation || '—'})`, 115, y + 22);
  doc.text(`নমিনী মোবাইল: ${member.nomineePhone || '—'}`, 115, y + 29);

  // Month Specific Repayment Progress Banner
  y = 82;
  doc.setTextColor(30, 41, 59);
  doc.setFontSize(11);
  doc.text(`১. ${monthName} ${year} মাসের কিস্তি পরিশোধের তথ্য:`, 14, y);

  y += 5;
  doc.setFillColor(238, 242, 255); // Indigo 50
  doc.roundedRect(12, y, 60, 20, 2, 2, 'F');
  doc.setTextColor(67, 56, 202);
  doc.setFontSize(8.5);
  doc.text('নির্ধারিত মাসিক কিস্তি', 42, y + 6, { align: 'center' });
  doc.setFontSize(11);
  doc.text(`Tk ${metrics.monthlyInstallment.toLocaleString()}`, 42, y + 14, { align: 'center' });

  doc.setFillColor(236, 253, 245); // Emerald 50
  doc.roundedRect(75, y, 60, 20, 2, 2, 'F');
  doc.setTextColor(4, 120, 87);
  doc.setFontSize(8.5);
  doc.text(`${monthName} মাসে আদায়`, 105, y + 6, { align: 'center' });
  doc.setFontSize(11);
  doc.text(`Tk ${paidInMonth.toLocaleString()}`, 105, y + 14, { align: 'center' });

  doc.setFillColor(isPaidInMonth ? 236 : (isPartialInMonth ? 254 : 254), isPaidInMonth ? 253 : (isPartialInMonth ? 243 : 242), isPaidInMonth ? 245 : (isPartialInMonth ? 199 : 242));
  doc.roundedRect(138, y, 60, 20, 2, 2, 'F');
  doc.setTextColor(isPaidInMonth ? 4 : (isPartialInMonth ? 180 : 185), isPaidInMonth ? 120 : (isPartialInMonth ? 83 : 28), isPaidInMonth ? 87 : (isPartialInMonth ? 9 : 28));
  doc.setFontSize(8.5);
  doc.text('চলতি মাসের অবস্থা', 168, y + 6, { align: 'center' });
  doc.setFontSize(11);
  doc.text(isPaidInMonth ? 'পরিশোধিত' : (isPartialInMonth ? 'আংশিক জমা' : 'বকেয়া'), 168, y + 14, { align: 'center' });

  // Collections Table for this Month
  y += 28;
  doc.setTextColor(30, 41, 59);
  doc.setFontSize(10);
  doc.text(`${monthName} ${year} মাসের কিস্তি আদায়ের রসিদ তালিকা:`, 14, y);

  y += 5;
  doc.setFillColor(226, 232, 240);
  doc.rect(14, y, 182, 8, 'F');
  doc.setFontSize(8.5);
  doc.setTextColor(51, 65, 85);
  doc.text('রসিদ নং', 20, y + 5.5);
  doc.text('তারিখ', 60, y + 5.5);
  doc.text('আদায় মাধ্যম', 100, y + 5.5);
  doc.text('সংগ্রহকারী', 140, y + 5.5);
  doc.text('টাকা', 178, y + 5.5);

  y += 8;
  if (memberMonthCols.length === 0) {
    doc.setFillColor(248, 250, 252);
    doc.rect(14, y, 182, 8, 'F');
    doc.setTextColor(148, 163, 184);
    doc.setFontSize(8.5);
    doc.text(`এই মাসে (${monthName} ${year}) কোনো কিস্তি আদায়ের তথ্য পাওয়া যায়নি।`, 105, y + 5.5, { align: 'center' });
    y += 10;
  } else {
    memberMonthCols.forEach((col, idx) => {
      if (y > 260) {
        doc.addPage();
        y = 20;
      }
      if (idx % 2 === 1) {
        doc.setFillColor(248, 250, 252);
        doc.rect(14, y, 182, 7, 'F');
      }
      doc.setTextColor(15, 23, 42);
      doc.setFontSize(8.5);
      doc.text(col.receiptNo || '—', 20, y + 4.8);
      doc.text(col.date || '—', 60, y + 4.8);
      doc.text(col.paymentMethod || 'Cash', 100, y + 4.8);
      doc.text(col.collectorName || '—', 140, y + 4.8);
      doc.text(`Tk ${col.amount.toLocaleString()}`, 178, y + 4.8);
      y += 7;
    });
    y += 4;
  }

  // Cumulative Loan Overview as of this month
  y += 5;
  doc.setTextColor(30, 41, 59);
  doc.setFontSize(11);
  doc.text('২. সামগ্রিক ঋণ ও একাউন্ট স্থিতি (Overall Loan Summary):', 14, y);

  y += 5;
  doc.setFillColor(241, 245, 249);
  doc.roundedRect(12, y, 186, 26, 2, 2, 'F');
  doc.setTextColor(15, 23, 42);
  doc.setFontSize(9);

  doc.text(`সর্বমোট প্রদেয়: Tk ${metrics.totalPayable.toLocaleString()}`, 18, y + 7);
  doc.text(`সর্বমোট পরিশোধিত: Tk ${metrics.totalPaid.toLocaleString()}`, 18, y + 14);
  doc.text(`অবশিষ্ট মোট বকেয়া: Tk ${metrics.totalDue.toLocaleString()}`, 18, y + 21);

  doc.text(`পরিশোধিত কিস্তি: ${metrics.monthsPaid} / 10 টি`, 115, y + 7);
  doc.text(`সাধারণ সঞ্চয় স্থিতি: Tk ${(member.savingsBalance || 0).toLocaleString()}`, 115, y + 14);
  doc.text(`ডিপিএস জমাকৃত মূলধন: Tk ${(member.dpsAccount?.totalDeposited || 0).toLocaleString()}`, 115, y + 21);

  // Signatures at bottom
  y += 38;
  if (y > 270) {
    doc.addPage();
    y = 40;
  }
  doc.setDrawColor(148, 163, 184);
  doc.line(25, y, 75, y);
  doc.line(135, y, 185, y);
  doc.setFontSize(9);
  doc.setTextColor(71, 85, 105);
  doc.text('সদস্যের স্বাক্ষর', 50, y + 5, { align: 'center' });
  doc.text('ক্যাশিয়ার / ম্যানেজারের স্বাক্ষর', 160, y + 5, { align: 'center' });

  doc.save(`monthly_statement_${member.id}_${monthName}_${year}.pdf`);
}
