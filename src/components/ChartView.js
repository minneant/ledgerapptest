import AccountFilter from "./AccountFilter";
import "./ChartView.css";
import { getLedger, getAccounts } from "../ledgerApi";
import React, { useCallback, useEffect, useMemo, useState } from "react";

const toDateOnly = (value) => {
  if (!value) return "";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  return date.toISOString().split("T")[0];
};

const parseAmount = (value) => Number(value) || 0;

const csvEscape = (value) => {
  const text = String(value ?? "");
  if (/[",\n]/.test(text)) {
    return `"${text.replace(/"/g, '""')}"`;
  }
  return text;
};

const normalizeLedgerEntries = (rows) => {
  if (!Array.isArray(rows)) return [];
  return rows
    .map((row) => {
      if (Array.isArray(row)) {
        return {
          id: row[0],
          quarter: row[1],
          month: row[2],
          date: row[3],
          description: row[4],
          note: row[5],
          account: row[6],
          debit: row[7],
          credit: row[8],
        };
      }
      return {
        id: row.id,
        quarter: row.quarter,
        month: row.month,
        date: row.date,
        description: row.description,
        note: row.note,
        account: row.account || row.accountName || row.account_name,
        debit: row.debit,
        credit: row.credit,
      };
    })
    .filter((entry) => entry.account);
};

function ChartView({ onExport, initialStartDate = "", initialEndDate = "" }) {
  const [transactions, setTransactions] = useState([]);
  const [accounts, setAccounts] = useState([]);
  const [loading, setLoading] = useState(false);
  const [startDate, setStartDate] = useState(initialStartDate);
  const [endDate, setEndDate] = useState(initialEndDate);
  const [debitAccounts, setDebitAccounts] = useState([]);
  const [creditAccounts, setCreditAccounts] = useState([]);
  const [debitSearch, setDebitSearch] = useState("");
  const [creditSearch, setCreditSearch] = useState("");

  useEffect(() => {
    const fetchData = async () => {
      setLoading(true);
      try {
        const [ledgerResponse, accountResponse] = await Promise.all([
          getLedger(),
          getAccounts(),
        ]);
        setTransactions(normalizeLedgerEntries(ledgerResponse.data));
        setAccounts(accountResponse.data || []);
      } catch (error) {
        console.error("복식부기장부 조회 오류:", error);
      } finally {
        setLoading(false);
      }
    };
    fetchData();
  }, []);

  const accountMetaMap = useMemo(() => {
    const map = new Map();
    accounts.forEach((acc) => {
      if (acc && acc.name) map.set(acc.name, acc);
    });
    return map;
  }, [accounts]);

  const accountOptions = useMemo(() => {
    if (accounts.length > 0) {
      return accounts
        .map((acc) => acc.name)
        .filter(Boolean)
        .sort((a, b) => a.localeCompare(b));
    }
    const set = new Set();
    transactions.forEach((entry) => {
      if (entry.account) set.add(entry.account);
    });
    return Array.from(set).sort((a, b) => a.localeCompare(b));
  }, [accounts, transactions]);

  const incomeAccounts = useMemo(
    () =>
      accountOptions.filter(
        (name) => accountMetaMap.get(name)?.type === "수입"
      ),
    [accountOptions, accountMetaMap]
  );

  const expenseAccounts = useMemo(
    () =>
      accountOptions.filter(
        (name) => accountMetaMap.get(name)?.type === "비용"
      ),
    [accountOptions, accountMetaMap]
  );

  const vatAccounts = useMemo(
    () => accountOptions.filter((name) => name.includes("부가세")),
    [accountOptions]
  );

  const capitalAccounts = useMemo(
    () =>
      accountOptions.filter(
        (name) => accountMetaMap.get(name)?.type === "자본"
      ),
    [accountOptions, accountMetaMap]
  );

  useEffect(() => {
    if (debitAccounts.length > 0 || creditAccounts.length > 0) return;
    if (expenseAccounts.length === 0 && incomeAccounts.length === 0) return;
    setDebitAccounts(expenseAccounts);
    setCreditAccounts(incomeAccounts);
  }, [
    debitAccounts.length,
    creditAccounts.length,
    expenseAccounts,
    incomeAccounts,
  ]);

  const filteredTransactions = useMemo(() => {
    const start = startDate ? new Date(`${startDate}T00:00:00`) : null;
    const end = endDate ? new Date(`${endDate}T23:59:59`) : null;

    return transactions.filter((entry) => {
      const entryDate = new Date(entry.date);
      if (Number.isNaN(entryDate.getTime())) return false;

      if (start && entryDate < start) return false;
      if (end && entryDate > end) return false;

      const debitFilterOn = debitAccounts.length > 0;
      const creditFilterOn = creditAccounts.length > 0;
      const debitMatch =
        parseAmount(entry.debit) > 0 && debitAccounts.includes(entry.account);
      const creditMatch =
        parseAmount(entry.credit) > 0 && creditAccounts.includes(entry.account);

      if (debitFilterOn || creditFilterOn) {
        if (debitFilterOn && creditFilterOn) {
          if (!debitMatch && !creditMatch) return false;
        } else if (debitFilterOn) {
          if (!debitMatch) return false;
        } else if (creditFilterOn) {
          if (!creditMatch) return false;
        }
      }

      return true;
    });
  }, [transactions, startDate, endDate, debitAccounts, creditAccounts]);

  const filteredDebitOptions = useMemo(() => {
    const keyword = debitSearch.trim().toLowerCase();
    if (!keyword) return accountOptions;
    return accountOptions.filter((name) => name.toLowerCase().includes(keyword));
  }, [accountOptions, debitSearch]);

  const filteredCreditOptions = useMemo(() => {
    const keyword = creditSearch.trim().toLowerCase();
    if (!keyword) return accountOptions;
    return accountOptions.filter((name) =>
      name.toLowerCase().includes(keyword)
    );
  }, [accountOptions, creditSearch]);

  const groups = [["전체", accountOptions], ["수입", incomeAccounts], ["경비", expenseAccounts], ["부가세", vatAccounts], ["자본", capitalAccounts]];

  const accountSummary = useMemo(() => {
    const map = new Map();
    filteredTransactions.forEach((entry) => {
      const account = entry.account;
      if (!account) return;
      const debit = parseAmount(entry.debit);
      const credit = parseAmount(entry.credit);
      const prev = map.get(account) || { debit: 0, credit: 0 };
      map.set(account, {
        debit: prev.debit + debit,
        credit: prev.credit + credit,
      });
    });

    return Array.from(map.entries())
      .map(([account, sums]) => ({ account, ...sums }))
      .sort((a, b) => a.account.localeCompare(b.account));
  }, [filteredTransactions]);

  const totals = useMemo(() => {
    return accountSummary.reduce(
      (acc, row) => ({
        debit: acc.debit + row.debit,
        credit: acc.credit + row.credit,
      }),
      { debit: 0, credit: 0 }
    );
  }, [accountSummary]);

  const handleExport = useCallback(() => {
    const header = [
      "id",
      "quarter",
      "month",
      "date",
      "description",
      "note",
      "account",
      "debit",
      "credit",
    ];
    const rows = filteredTransactions.map((entry) => [
      entry.id,
      entry.quarter,
      entry.month,
      toDateOnly(entry.date),
      entry.description,
      entry.note,
      entry.account,
      parseAmount(entry.debit),
      parseAmount(entry.credit),
    ]);

    const csv = [header, ...rows]
      .map((row) => row.map(csvEscape).join(","))
      .join("\n");

    const bom = "\uFEFF";
    const blob = new Blob([bom + csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    const labelStart = startDate || "all";
    const labelEnd = endDate || "all";
    link.href = url;
    link.download = `ledger_${labelStart}_${labelEnd}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  }, [filteredTransactions, startDate, endDate]);

  useEffect(() => {
    if (typeof onExport === "function") {
      onExport(() => handleExport);
    }
  }, [onExport, handleExport]);

  return (
    <div style={{ padding: "12px" }}>
      <div style={{ marginBottom: "12px" }}>
        <h2 style={{ margin: 0 }}>기간/계정별 차변·대변 합계</h2>
        <p style={{ margin: "6px 0 0", color: "#666" }}>
          기간과 계정을 선택하면 해당 기간의 계정별 합계를 확인할 수
          있습니다.
        </p>
      </div>

      <div className="chart-filter-grid">
        <label>
          시작일
          <input
            type="date"
            value={startDate}
            onChange={(e) => setStartDate(e.target.value)}
            style={{ width: "100%", padding: "8px", marginTop: "8px" }}
          />
        </label>
        <label>
          종료일
          <input
            type="date"
            value={endDate}
            onChange={(e) => setEndDate(e.target.value)}
            style={{ width: "100%", padding: "8px", marginTop: "8px" }}
          />
        </label>
        <AccountFilter
          title="차변 계정 선택"
          search={debitSearch}
          onSearch={setDebitSearch}
          options={filteredDebitOptions}
          selected={debitAccounts}
          setSelected={setDebitAccounts}
          groups={groups}
        />
        <AccountFilter
          title="대변 계정 선택"
          search={creditSearch}
          onSearch={setCreditSearch}
          options={filteredCreditOptions}
          selected={creditAccounts}
          setSelected={setCreditAccounts}
          groups={groups}
        />
      </div>

      {loading ? (
        <p>불러오는 중...</p>
      ) : (
        <div style={{ overflowX: "auto" }}>
          <table className="chart-summary">
            <thead>
              <tr>
                <th>계정</th>
                <th>
                  차변 합계
                </th>
                <th>
                  대변 합계
                </th>
                <th>
                  대변-차변
                </th>
              </tr>
            </thead>
            <tbody>
              {accountSummary.map((row) => (
                <tr key={row.account}>
                  <td>
                    {row.account}
                  </td>
                  <td
                  >
                    {row.debit.toLocaleString()}
                  </td>
                  <td
                  >
                    {row.credit.toLocaleString()}
                  </td>
                  <td className={row.credit >= row.debit ? "positive" : "negative"}
                  >
                    {(row.credit - row.debit).toLocaleString()}
                  </td>
                </tr>
              ))}
              {accountSummary.length === 0 && (
                <tr>
                  <td colSpan={4}>
                    조건에 해당하는 데이터가 없습니다.
                  </td>
                </tr>
              )}
            </tbody>
            {accountSummary.length > 0 && (
              <tfoot>
                <tr>
                  <td>합계</td>
                  <td>
                    {totals.debit.toLocaleString()}
                  </td>
                  <td>
                    {totals.credit.toLocaleString()}
                  </td>
                  <td>
                    {(totals.credit - totals.debit).toLocaleString()}
                  </td>
                </tr>
              </tfoot>
            )}
          </table>
        </div>
      )}
    </div>
  );
}

export default ChartView;
