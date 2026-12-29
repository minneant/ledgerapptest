const INCOME_TYPE = "수입";
const EXPENSE_TYPE = "경비";
const CASH_IN_TYPE = "현금유입";
const CASH_OUT_TYPE = "현금유출";
const isIncomeType = (type) => type === INCOME_TYPE;
const isExpenseType = (type) => type === EXPENSE_TYPE;
export const isDisplayType = (type) =>
  [INCOME_TYPE, EXPENSE_TYPE, CASH_IN_TYPE, CASH_OUT_TYPE].includes(type);
const isCalendarIncomeType = (type) =>
  type === INCOME_TYPE || type === CASH_IN_TYPE;
const isCalendarExpenseType = (type) =>
  type === EXPENSE_TYPE || type === CASH_OUT_TYPE;

function netOfVat(transaction, amount) {
  const vat = isCalendarIncomeType(transaction.type) ? transaction.vatOutput : transaction.vatInput;
  return amount - (parseInt(vat) || 0);
}

export function calendarEvents(transactions) {
  const dailyMap = {};
  transactions.forEach((trans) => {
    const dateStr = trans.date.split("T")[0];
    const netAmount = netOfVat(trans, parseInt(trans.amount));

    if (!dailyMap[dateStr]) {
      dailyMap[dateStr] = { income: 0, expense: 0 };
    }

    if (isCalendarIncomeType(trans.type)) {
      dailyMap[dateStr].income += netAmount;
    } else if (isCalendarExpenseType(trans.type)) {
      dailyMap[dateStr].expense += netAmount;
    }
  });

  return Object.entries(dailyMap).map(
    ([date, { income, expense }]) => ({
      title: "",
      date,
      income,
      expense,
    })
  );
}

export function monthlySummary(transactions, selectedYear, selectedMonth) {
  let income = 0;
  let expense = 0;

  for (const transaction of transactions) {
    const date = new Date(transaction.date);
    if (date.getFullYear() !== selectedYear || date.getMonth() + 1 !== selectedMonth) continue;
    const amount = parseInt(transaction.amount) || 0;
    if (isIncomeType(transaction.type)) income += netOfVat(transaction, amount);
    if (isExpenseType(transaction.type)) expense += netOfVat(transaction, amount);
  }
  return { income, expense, total: income - expense };
}
