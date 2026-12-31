import React, { useEffect, useMemo, useState } from "react";
import { getLedger } from "../ledgerApi";
import { balanceReport, balanceStart, expenseReport, todayInKorea } from "../ledgerReports";
import "./LedgerReports.css";

const won = value => `${value.toLocaleString("ko-KR")}원`;
const colors = ["#217a65", "#73ad89", "#e5ab55", "#4e73a1", "#a46e9b", "#aa674f", "#638490"];

export function ExpenseView({ transactions, initialMonth, loading, error }) {
  const [month, setMonth] = useState(initialMonth);
  const report = useMemo(() => expenseReport(transactions, month), [transactions, month]);
  const positiveTotal = report.groups.reduce((sum, group) => sum + Math.max(0, group.total), 0);
  let position = 0;
  const segments = report.groups.map((group, index) => {
    const share = positiveTotal ? Math.max(0, group.total) / positiveTotal * 100 : 0;
    const from = position;
    position += share;
    return { ...group, share, from, to: position, color: colors[index % colors.length] };
  });
  const gradient = segments.filter(g => g.share > 0).map(g => `${g.color} ${g.from}% ${g.to}%`).join(", ");
  return <section className="ledger-report">
    <div className="report-heading"><h2>월별 지출</h2>
      <label>조회 월 <input type="month" value={month} onChange={e => e.target.value && setMonth(e.target.value)} /></label>
    </div>
    {loading ? <p role="status">거래 내역을 불러오는 중…</p> : error ? <p role="alert">{error}</p> : <>
      <dl className="report-metrics">
        {[["수입 총액", report.income], ["경비 총액", report.expense], ["순손익", report.profit], ["저축액", report.savings]].map(([label, value]) =>
          <div key={label}><dt>{label}</dt><dd>{won(value)}</dd></div>)}
      </dl>
      <p className="report-note">수입·경비는 부가세 제외 · 저축액은 증권예수금 입금과 유형자산 매입 합계</p>
      {positiveTotal > 0 && <figure className="expense-chart">
        <div className="expense-pie" role="img" aria-label="경비 계정별 지출 비중" style={{ background: `conic-gradient(${gradient})` }} />
        <figcaption>경비 계정별 비중</figcaption>
      </figure>}
      {segments.some(group => group.total < 0) && <p className="report-note">순액이 음수인 계정은 합계와 상세에 표시하고 파이에서는 제외합니다.</p>}
      {!segments.length && <p>이 달에 경비 내역이 없습니다.</p>}
      <div key={month} className="expense-groups">
        {segments.map(group => <details key={group.name}>
          <summary><span className="expense-dot" style={{ backgroundColor: group.color }} />
            <span>{group.name}</span><strong>{won(group.total)}</strong><small>{group.share.toFixed(1)}%</small>
          </summary>
          <ul>{group.entries.map((entry, index) => <li key={entry.id ?? index}>
            <div>{entry.description || entry.note || group.name}<small>{entry.date}{entry.description && entry.note ? ` · ${entry.note}` : ""}</small></div>
            <strong>{won(entry.net)}</strong>
          </li>)}</ul>
        </details>)}
      </div>
    </>}
  </section>;
}

export function BalanceView({ transactions, loading, error }) {
  const [asOf, setAsOf] = useState(todayInKorea);
  const [ledger, setLedger] = useState(null);
  const [ledgerError, setLedgerError] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const profile = process.env.REACT_APP_BALANCE_PROFILE;
  const configured = profile === "corporate" || profile === "mc";

  useEffect(() => {
    if (!configured) return;
    let active = true;
    getLedger().then(({ data }) => {
      if (!Array.isArray(data)) throw new Error("원장 응답 오류");
      if (active) setLedger(data);
    }).catch(() => { if (active) setLedgerError(true); });
    return () => { active = false; };
  }, [configured, attempt]);

  const report = useMemo(() => configured && ledger && !loading && !error
    ? balanceReport(ledger, transactions, asOf, profile) : null,
  [configured, ledger, loading, error, transactions, asOf, profile]);

  return <section className="ledger-report">
    <div className="report-heading"><h2>계정 잔액</h2>
      <label>기준일 <input type="date" min={balanceStart} value={asOf}
        onChange={e => e.target.value >= balanceStart && setAsOf(e.target.value)} /></label>
    </div>
    <p className="report-note">2024년 말 기초값과 기준일 당일까지의 분개를 반영합니다.</p>
    {!configured ? <p role="alert">이 사이트의 계정잔액 기초값 설정이 필요합니다.</p>
      : ledgerError || error ? <p role="alert">{error || "원장을 불러오지 못했습니다."} {ledgerError &&
        <button onClick={() => { setLedgerError(false); setAttempt(n => n + 1); }}>다시 조회</button>}</p>
      : !report ? <p role="status">계정 잔액을 계산하는 중…</p>
      : <>
        {report.undated > 0 && <p role="status">날짜를 확인할 수 없는 분개 {report.undated}행을 제외했습니다.</p>}
        <div className="balance-scroll"><table className="balance-table">
          <thead><tr>{["계정", "잔액", "차변", "대변", "기초 잔액"].map(label => <th key={label} scope="col">{label}</th>)}</tr></thead>
          <tbody>{report.rows.map(row => <tr key={row.name}>
            <th scope="row">{row.name}</th>
            {[row.balance, row.debit, row.credit, row.base].map((value, i) =>
              <td key={i}>{value == null ? "—" : won(value)}</td>)}
          </tr>)}</tbody>
        </table></div>
      </>}
  </section>;
}
