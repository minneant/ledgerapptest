import React, { useEffect, useMemo, useState } from "react";
import { getLedger } from "../ledgerApi";
import { balanceReport, balanceStart, dateOnly, expenseReport, todayInKorea } from "../ledgerReports";
import "./LedgerReports.css";

const won = value => `${value.toLocaleString("ko-KR")}원`;
const colors = ["#217a65", "#73ad89", "#e5ab55", "#4e73a1", "#a46e9b", "#aa674f", "#638490"];

export function ExpenseView({ transactions, initialMonth, loading, error }) {
  const [month, setMonth] = useState(initialMonth);
  const [mode, setMode] = useState("month");
  const [start, setStart] = useState(initialMonth + "-01");
  const [end, setEnd] = useState(() => { const [year, month] = initialMonth.split("-").map(Number); return `${initialMonth}-${String(new Date(year, month, 0).getDate()).padStart(2, "0")}`; });
  const [selected, setSelected] = useState(null);
  const year = Number(month.slice(0, 4));
  const monthNumber = Number(month.slice(5));
  const quarter = Math.ceil(monthNumber / 3);
  const years = useMemo(() => {
    const available = new Set([Number(todayInKorea().slice(0, 4))]);
    for (const transaction of transactions) {
      const date = dateOnly(transaction.date);
      if (date) available.add(Number(date.slice(0, 4)));
    }
    return [...available].sort((a, b) => b - a);
  }, [transactions]);
  const yearOptions = years.includes(year) ? years : [...years, year].sort((a, b) => b - a);
  const lastDay = (y, m) => new Date(y, m, 0).getDate();
  const monthText = m => String(m).padStart(2, "0");
  const firstMonth = mode === "year" ? 1 : mode === "quarter" ? (quarter - 1) * 3 + 1 : monthNumber;
  const lastMonth = mode === "year" ? 12 : mode === "quarter" ? quarter * 3 : monthNumber;
  const firstDate = mode === "custom" ? start : `${year}-${monthText(firstMonth)}-01`;
  const lastDate = mode === "custom" ? end : `${year}-${monthText(lastMonth)}-${lastDay(year, lastMonth)}`;
  const validRange = Boolean(firstDate && lastDate && firstDate <= lastDate);
  const report = useMemo(() => validRange ? expenseReport(transactions, firstDate, lastDate)
    : { income: 0, expense: 0, profit: 0, savings: 0, groups: [] },
  [transactions, firstDate, lastDate, validRange]);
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
    <div className="report-heading"><h2>지출 분석</h2>
      <label>조회 기간 <select value={mode} onChange={e => { setMode(e.target.value); setSelected(null); }}>
        <option value="month">월별</option><option value="quarter">분기별</option>
        <option value="year">연별</option><option value="custom">직접 선택</option>
      </select></label>
    </div>
    <div className="period-controls">
      {mode === "month" && <label>조회 월 <input type="month" value={month} onChange={e => e.target.value && setMonth(e.target.value)} /></label>}
      {(mode === "quarter" || mode === "year") && <label>연도 <select value={year} onChange={e => {
        setMonth(`${e.target.value}-${monthText(monthNumber)}`);
        setSelected(null);
      }}>
        {yearOptions.map(option => <option key={option} value={option}>{option}년</option>)}
      </select></label>}
      {mode === "quarter" && <label>분기 <select value={quarter} onChange={e => setMonth(`${year}-${monthText((Number(e.target.value) - 1) * 3 + 1)}`)}>
        {[1, 2, 3, 4].map(q => <option key={q} value={q}>{q}분기</option>)}</select></label>}
      {mode === "custom" && <><label>시작일 <input type="date" value={start} onChange={e => setStart(e.target.value)} /></label>
        <label>종료일 <input type="date" value={end} onChange={e => setEnd(e.target.value)} /></label></>}
    </div>
    {!validRange && <p role="alert">시작일과 종료일을 확인해 주세요.</p>}
    {loading ? <p role="status">거래 내역을 불러오는 중…</p> : error ? <p role="alert">{error}</p> : <>
      <dl className="report-metrics">
        {[["수입 총액", report.income], ["경비 총액", report.expense], ["순손익", report.profit], ["저축액", report.savings]].map(([label, value]) =>
          <div key={label}><dt>{label}</dt><dd>{won(value)}</dd></div>)}
      </dl>
      <p className="report-note">수입·경비는 부가세 제외 · 저축액은 증권예수금 입금과 유형자산 매입 합계</p>
      {positiveTotal > 0 && <figure className="expense-chart">
        <div className="expense-pie" role="img" aria-label="경비 계정별 지출 비중" style={{ background: `conic-gradient(${gradient})` }}>
          {segments.filter(g => g.share >= 7).map(g => {
            const angle = ((g.from + g.to) / 2 / 100 * 2 * Math.PI) - Math.PI / 2;
            return <span key={g.name} className="pie-label" style={{ left: `${50 + 32 * Math.cos(angle)}%`, top: `${50 + 32 * Math.sin(angle)}%` }}>{g.share.toFixed(1)}%</span>;
          })}
          {selected && segments.filter(g => g.name === selected && g.share > 0).map(g =>
            <div key={g.name} className="pie-highlight" style={{ background: `conic-gradient(transparent 0% ${g.from}%, ${g.color} ${g.from}% ${g.to}%, transparent ${g.to}% 100%)` }} />)}
        </div>
        <figcaption>경비 계정별 비중</figcaption>
      </figure>}
      {segments.some(group => group.total < 0) && <p className="report-note">순액이 음수인 계정은 합계와 상세에 표시하고 파이에서는 제외합니다.</p>}
      {!segments.length && <p>조회 기간에 경비 내역이 없습니다.</p>}
      <div key={firstDate + lastDate} className="expense-groups">
        {segments.map(group => <details key={group.name} open={selected === group.name}>
          <summary onClick={event => { event.preventDefault(); setSelected(selected === group.name ? null : group.name); }}><span className="expense-dot" style={{ backgroundColor: group.color }} />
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
