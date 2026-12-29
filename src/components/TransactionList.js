import CopyDetailModal from "./CopyDetailModal";
import { postForm } from "../postForm";
import React, { useRef, useState } from "react";
import TransactionModalFrame from "./TransactionModalFrame";

export default function TransactionList({ date, transactions, webAppUrl, onEdit, onRefresh, onBusyChange }) {
  const [selecting, setSelecting] = useState(false);
  const [selectedIds, setSelectedIds] = useState([]);
  const [showDestination, setShowDestination] = useState(false);
  const [destination, setDestination] = useState(date || "");
  const [drafts, setDrafts] = useState({});
  const [detail, setDetail] = useState(null);
  const [busy, setBusy] = useState(false);
  const [completed, setCompleted] = useState(0);
  const [message, setMessage] = useState("");
  const submitting = useRef(false);

  const toggle = (id) => {
    if (submitting.current) return;
    if (selectedIds.includes(id)) {
      setDrafts(previous => {
        const next = { ...previous };
        delete next[id];
        return next;
      });
    }
    setSelectedIds((ids) => ids.includes(id) ? ids.filter((value) => value !== id) : [...ids, id]);
  };

  const copy = async (event) => {
    event.preventDefault();
    if (submitting.current || !destination || !selectedIds.length) return;
    // Snapshot the clicked order; never send the source ID to the insert API.
    const queue = selectedIds.map((id) => transactions.find((item) => item.id === id));
    if (queue.some((item) => !item)) {
      setMessage("선택한 내역이 변경되었습니다. 다시 선택해 주세요.");
      setShowDestination(false);
      setSelectedIds([]);
      setDrafts({});
      return;
    }
    submitting.current = true;
    setBusy(true);
    onBusyChange(true);
    setCompleted(0);
    setMessage("");
    let saved = 0;
    try {
      for (const source of queue) {
        const item = drafts[source.id] || source;
        const data = {
          date: destination,
          type: item.type,
          amount: Number(String(item.amount).replace(/,/g, "")),
          debitAccount: item.debitAccount,
          creditAccount: item.creditAccount,
          description: item.description || "",
          note: item.note || "",
        };
        const response = await postForm(webAppUrl, `data=${encodeURIComponent(JSON.stringify(data))}`);
        const result = await response.json();
        if (!response.ok || result.status !== "success") {
          throw new Error(result.message || "저장 응답 오류");
        }
        saved += 1;
        setCompleted(saved);
      }
      setMessage(`${destination}에 ${saved}건을 선택한 순서대로 복사했습니다.`);
    } catch (error) {
      // A lost response can still mean the server saved the current item. Do not retry automatically.
      setMessage(`${saved}/${queue.length}건 완료 확인 후 ${saved + 1}번째 복사에서 중단되었습니다. ${destination}의 내역을 확인한 뒤 미복사 항목만 다시 선택해 주세요. 마지막 요청은 저장되었을 수 있습니다. (${error.message})`);
    } finally {
      try {
        await onRefresh();
      } catch {
        setMessage((value) => `${value} 내역 새로고침에 실패했습니다. 다시 조회해 주세요.`);
      }
      setShowDestination(false);
      setSelecting(false);
      setSelectedIds([]);
      setDrafts({});
      setBusy(false);
      submitting.current = false;
      onBusyChange(false);
    }
  };

  return (
    <div className="transaction-list">
      <h2>{date ? `${date} 거래 내역` : "날짜를 선택하세요"}</h2>
      {transactions.length ? (
        <>
          {selecting && <p>체크한 순서대로 복사합니다. 선택을 해제하고 다시 체크하면 마지막 순서가 됩니다.</p>}
          <table className={selecting ? "copy-select-table" : ""}>
            <thead><tr>{selecting && <th className="copy-check-cell">선택</th>}<th>금액</th><th>계정</th><th>메모</th></tr></thead>
            <tbody>
              {transactions.map((source) => {
                const item = drafts[source.id] || source;
                const income = ["수입", "현금유입"].includes(item.type);
                const account = income ? item.creditAccount : item.debitAccount;
                const order = selectedIds.indexOf(item.id);
                const activate = () => selecting ? toggle(item.id) : onEdit(item.id);
                return (
                  <tr key={item.id} className={selecting && order >= 0 ? "copy-selected" : ""}>
                    {selecting && <td className="copy-check-cell">
                      <label className="copy-check-label">
                        <input type="checkbox" aria-label={`거래 ${item.id} 선택`} checked={order >= 0} disabled={busy} onChange={() => toggle(item.id)} />
                        {order >= 0 && <span className="copy-order" aria-label={`복사 순서 ${order + 1}`}>{order + 1}</span>}
                      </label>
                      {order >= 0 && <button className="copy-detail" type="button" disabled={busy}
                        aria-label={`거래 ${item.id} 상세`} onClick={() => setDetail(source)}>상세</button>}
                    </td>}
                    <td style={{ color: income ? "limegreen" : "tomato", cursor: "pointer" }} onClick={activate}>{income ? "+" : "-"}{Number(item.amount).toLocaleString()}</td>
                    <td style={{ cursor: "pointer" }} onClick={activate}>{account?.split(".").pop()}</td>
                    <td style={{ cursor: "pointer" }} onClick={activate}>{item.note || "-"} {drafts[item.id] && <small>수정됨</small>}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
          <div className="copy-actions">
            {selecting ? <>
              <button type="button" disabled={!selectedIds.length || busy} onClick={() => setShowDestination(true)}>복사{selectedIds.length ? ` (${selectedIds.length}건)` : ""}</button>
              <button type="button" disabled={busy} onClick={() => { setSelecting(false); setSelectedIds([]); setDrafts({}); }}>취소</button>
            </> : <button type="button" onClick={() => { setSelecting(true); setMessage(""); }}>선택복사</button>}
          </div>
        </>
      ) : <p>선택한 날짜에 거래 내역이 없습니다.</p>}
      {message && <p role="status" className="copy-message">{message}</p>}
      {detail && <CopyDetailModal item={drafts[detail.id] || detail} webAppUrl={webAppUrl}
        onClose={() => setDetail(null)}
        onApply={item => {
          setDrafts(previous => {
            const next = { ...previous };
            if (["type", "amount", "debitAccount", "creditAccount", "description", "note"]
              .some(key => String(item[key] ?? "") !== String(detail[key] ?? ""))) next[detail.id] = item;
            else delete next[detail.id];
            return next;
          });
          setDetail(null);
        }} />}
      {showDestination && <TransactionModalFrame className="copy-modal-overlay">
        <form onSubmit={copy} role="dialog" aria-modal="true" aria-labelledby="copy-title">
          <h2 id="copy-title">복사할 날짜 선택</h2>
          <p>{selectedIds.length}건을 체크한 순서대로 복사합니다. {Object.keys(drafts).length > 0 && `(${Object.keys(drafts).length}건 편집됨)`}</p>
          <div className="form-group">
            <label htmlFor="copy-date">대상 날짜</label>
            <input id="copy-date" type="date" required value={destination} disabled={busy} onChange={(event) => setDestination(event.target.value)} />
          </div>
          {destination === date && <p>원본과 같은 날짜입니다. 해당 날짜에 내역이 추가됩니다.</p>}
          {busy && <p role="status">{completed}/{selectedIds.length}건 완료 · {completed === selectedIds.length ? "내역 갱신 중" : "복사 중…"}</p>}
          <div className="button-group">
            <button type="submit" disabled={busy || !destination}>{busy ? "복사 중…" : "복사 실행"}</button>
            <button type="button" disabled={busy} onClick={() => setShowDestination(false)}>취소</button>
          </div>
        </form>
      </TransactionModalFrame>}
    </div>
  );
}
