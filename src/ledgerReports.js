export const accountLabel = name => String(name ?? "").replace(/^[^.]+\./, "");
const amount = value => Number(value) || 0;
export const dateOnly = value => String(value ?? "").match(/^\d{4}-\d{2}-\d{2}(?=$|T| )/)?.[0] || "";
export const todayInKorea = () => new Date(Date.now() + 9 * 3600000).toISOString().slice(0, 10);

export function expenseReport(transactions, startDate, endDate) {
  if (!endDate) { endDate = startDate + "-31"; startDate += "-01"; }
  let income = 0, expense = 0, savings = 0;
  const groups = new Map();
  for (const transaction of transactions) {
    const date = dateOnly(transaction.date);
    if (!date || date < startDate || date > endDate) continue;
    const gross = amount(transaction.amount);
    const account = accountLabel(transaction.debitAccount);
    if (transaction.type === "수입") income += gross - amount(transaction.vatOutput);
    if (transaction.type === "현금유출" &&
      (account === "증권예수금" || account.startsWith("유형자산-"))) savings += gross;
    if (transaction.type !== "경비") continue;
    const net = gross - amount(transaction.vatInput);
    expense += net;
    const name = account || "미지정 계정";
    if (!groups.has(name)) groups.set(name, { name, total: 0, entries: [] });
    const group = groups.get(name);
    group.total += net;
    group.entries.push({ ...transaction, date, net });
  }
  for (const group of groups.values()) group.entries.sort((a, b) => b.date.localeCompare(a.date));
  return { income, expense, savings, profit: income - expense,
    groups: [...groups.values()].sort((a, b) => b.total - a.total) };
}

const vatInput = "부가세매입세액";
const vatOutput = "부가세매출세액";
const refund = "미수금(부가세환급)";
const machinery = "유형자산-기계장치";
const vehicle = "유형자산-차량운반구";
const machineryDep = "감가상각누계액-기계장치";
const vehicleDep = "감가상각누계액-차량운반구";
const insurance = "선급비용(보험료)";

// 계정잔액 G열의 2024년 12월 말 기초값.
const corporate = [
  ["현금", 421927], ["증권예수금", 0],
  [refund, 1520960, [vatInput, vatOutput, refund]],
  ["카드값", -333981, ["미지급금"]], ["가수금", -31000000],
  ["유가증권(취득원가)", 0], ["유가증권평가액", 0, []], ["미실현손익", 0, []],
  [insurance, 698499], [machinery, 67900000], [vehicle, 32103000],
  [machineryDep, 25867600, [machineryDep], "credit"],
  [vehicleDep, 1605150, [vehicleDep], "credit"],
];
const mc = [
  ["현금", 0], [refund, 0, [vatInput, vatOutput, refund], "mcVat"],
  ["카드값", 0, ["미지급금"]], ["가수금", 0], [insurance, 0],
  [machinery, 0], [vehicle, 0],
  [machineryDep, 0, [machineryDep], "creditOnly"],
  [vehicleDep, 0, [vehicleDep], "creditOnly"],
];
export const balanceStart = "2025-01-01";

export function balanceReport(ledger, transactions, asOf, profile) {
  if (profile !== "corporate" && profile !== "mc") throw new Error("기초 잔액 설정을 확인해 주세요.");
  const txnDates = new Map(transactions.filter(t => t.id != null && t.id !== "")
    .map(t => [String(t.id), dateOnly(t.date)]));
  const totals = new Map();
  let undated = 0;
  for (const entry of ledger) {
    const date = dateOnly(entry.date) || txnDates.get(String(entry.id));
    if (!date) { undated++; continue; }
    if (date < balanceStart || date > asOf) continue;
    const name = accountLabel(entry.account);
    const total = totals.get(name) || { debit: 0, credit: 0 };
    total.debit += amount(entry.debit);
    total.credit += amount(entry.credit);
    totals.set(name, total);
  }
  const rows = (profile === "mc" ? mc : corporate).map(([name, base, accounts = [name], rule]) => {
    const debit = accounts.reduce((sum, key) => sum + (rule === "mcVat" && key === vatOutput ? 0 : totals.get(key)?.debit || 0), 0);
    const credit = accounts.reduce((sum, key) => sum + (rule === "mcVat" && key === vatInput ? 0 : totals.get(key)?.credit || 0), 0);
    const change = rule === "credit" ? credit - debit : rule === "creditOnly" ? credit : debit - credit;
    return { name, base, debit, credit, balance: base + change };
  });
  const value = name => rows.find(row => row.name === name).balance;
  const derived = [
    { name: "잔존가액-기계장치", balance: value(machinery) - value(machineryDep) },
    { name: "잔존가액-차량운반구", balance: value(vehicle) - value(vehicleDep) },
    profile === "mc" ? { name: "총 수익", balance: value("현금") + value("가수금") + value(refund) }
      : { name: "필요 현금", balance: -value(refund) - value("카드값") },
  ];
  return { rows: [...rows, ...derived], undated };
}
