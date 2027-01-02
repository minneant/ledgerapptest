import { balanceReport, expenseReport } from "./ledgerReports";

test("monthly expense details and headline exclude VAT, and savings excludes sales", () => {
  const t = (type, amount, extra) => ({ type, amount, date: "2026-12-31", ...extra });
  const report = expenseReport([
    t("수입", 110, { vatOutput: 10 }),
    t("경비", 55, { vatInput: 5, debitAccount: "01.상품매입" }),
    t("현금유출", 50, { debitAccount: "A11.증권예수금" }),
    t("현금유출", 30, { debitAccount: "A06.유형자산-기계장치" }),
    t("현금유입", 60, { debitAccount: "A11.증권예수금" }),
    t("경비", 900, { date: "2027-01-01" }),
  ], "2026-12");
  expect(report).toMatchObject({ income: 100, expense: 50, profit: 50, savings: 80,
    groups: [{ name: "상품매입", total: 50, entries: [{ net: 50 }] }] });
});

test("uses opening balances, inclusive date, renamed codes, and parent date for undated journal rows", () => {
  const ledger = [
    { date: "2024-12-31", account: "A01.현금", debit: 999 },
    { date: "2026-12-31T14:00:00", account: "A42.현금", debit: 500 },
    { date: "", id: "1", account: "A12.현금", credit: 100 },
    { date: "2027-01-01", account: "A01.현금", credit: 999 },
    { account: "A01.현금", debit: 999 },
  ];
  const tx = [{ id: 1, date: "2026-12-31" }];
  const company = balanceReport(ledger, tx, "2026-12-31", "corporate");
  expect(company.undated).toBe(1);
  expect(company.rows[0]).toMatchObject({ debit: 500, credit: 100, balance: 422327 });
  expect(balanceReport(ledger, tx, "2026-12-31", "mc").rows[0].balance).toBe(400);
});
test("custom ranges include both endpoints and exclude adjacent days", () => {
  const rows = ["2026-03-31", "2026-04-01", "2026-06-30", "2026-07-01"].map(date =>
    ({ date, type: "경비", amount: 100, debitAccount: "01.식비" }));
  expect(expenseReport(rows, "2026-04-01", "2026-06-30").expense).toBe(200);
});
