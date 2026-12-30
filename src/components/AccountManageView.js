import React, { useCallback, useEffect, useRef, useState } from "react";
import { postForm } from "../postForm";
import "./AccountManageView.css";

const types = ["수입", "비용", "자본", "자산", "부채"];
const vatNames = ["부가세매입세액", "부가세매출세액"];
const isFixed = row => vatNames.includes(row.originalName.split(".").pop());
const prefixes = { 수입: "", 비용: "", 자본: "A", 자산: "B", 부채: "C" };

export default function AccountManageView({ webAppUrl, onBack }) {
  const [rows, setRows] = useState([]);
  const [baseline, setBaseline] = useState([]);
  const [ready, setReady] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [target, setTarget] = useState(null);
  const drag = useRef(null);
  const nextId = useRef(0);

  const load = useCallback(async () => {
    setReady(false);
    const response = await fetch(`${webAppUrl}?action=getAccounts`);
    const accounts = await response.json();
    if (!response.ok || !Array.isArray(accounts)) throw new Error("계정 목록을 불러오지 못했습니다.");
    const loaded = accounts.map((item, i) => ({
      id: String(i), originalName: item.name, displayName: item.displayName ?? item.name.replace(/^[^.]*\./, ""),
      type: item.type, order: item.order, vatApplicable: item.vatApplicable || "",
    })).sort((a, b) => Number(a.order) - Number(b.order));
    setBaseline(loaded);
    setRows(loaded);
    setReady(true);
  }, [webAppUrl]);

  useEffect(() => { load().catch(error => setMessage(error.message)); }, [load]);

  const fixed = rows.filter(isFixed);
  const editable = rows.filter(row => !isFixed(row));
  const groupTypes = [...new Set([...types, ...editable.map(row => row.type)])];
  const groups = groupTypes.map(type => ({ type, items: editable.filter(row => row.type === type) }));

  const originals = new Map(baseline.map(row => [row.id, row]));
  const remaining = new Set(rows.map(row => row.id));
  const deleted = baseline.filter(row => !remaining.has(row.id));

  function changeLabel(row, index, peers) {
    const original = originals.get(row.id);
    if (!original) return "신규";
    const labels = [];
    if (["type", "displayName", "vatApplicable"].some(key => original[key] !== row[key])) labels.push("수정됨");
    if (row.moved && original.type === row.type && peers.some((peer, i) => {
      const before = originals.get(peer.id);
      return before?.type === original.type && peer.id !== row.id &&
        (Number(before.order) < Number(original.order)) !== (i < index);
    })) {
      labels.push(Number(original.order) === index + 1 ? "순서 변경" : `순서 ${original.order} → ${index + 1}`);
    }
    return labels.join(" · ");
  }

  function change(row, field, value) {
    const updated = { ...row, [field]: value };
    setRows(prev => field === "type" ? [...prev.filter(r => r.id !== row.id), updated]
      : prev.map(r => r.id === row.id ? updated : r));
  }

  function insert(type, anchor, offset = 0) {
    const row = { id: "new-" + nextId.current++, type, originalName: "", displayName: "", vatApplicable: "" };
    setRows(prev => {
      const next = [...prev];
      next.splice(anchor ? next.indexOf(anchor) + offset : next.length, 0, row);
      return next;
    });
  }

  function move(source, destination) {
    if (!destination || source.type !== destination.type || source.id === destination.id) return;
    setRows(prev => {
      const next = [...prev];
      const to = next.findIndex(r => r.id === destination.id);
      const from = next.findIndex(r => r.id === source.id);
      const [moved] = next.splice(from, 1);
      next.splice(to, 0, { ...moved, moved: true });
      return next;
    });
  }

  function underPointer(event, source) {
    const id = document.elementFromPoint(event.clientX, event.clientY)?.closest("[data-row-id]")?.dataset.rowId;
    return editable.find(r => r.id === id && r.type === source.type);
  }

  async function save() {
    const accounts = groups.flatMap(({ items }) => items.map((row, index) => ({ ...row, order: index + 1 }))).concat(fixed)
      .map(({ originalName, displayName, type, order, vatApplicable }) => ({ originalName, displayName: displayName.trim(), type, order, vatApplicable }));
    if (editable.some(row => !row.displayName.trim() || vatNames.includes(row.displayName.trim()))) {
      setMessage("일반 계정명에는 빈 이름이나 고정 부가세 계정명을 사용할 수 없습니다.");
      return;
    }
    setBusy(true);
    try {
      const response = await postForm(`${webAppUrl}?action=saveAccounts`, "data=" + encodeURIComponent(JSON.stringify({ accounts })));
      const result = await response.json();
      if (!response.ok || result.status !== "success") throw new Error(result.message || "저장에 실패했습니다.");
      await load();
      setMessage(result.message || "계정표를 저장했습니다.");
    } catch (error) { setMessage(error.message); }
    finally { setBusy(false); }
  }

  return <main className="account-manager">
    <div className="am-heading"><h2>계정관리</h2><button onClick={onBack} disabled={busy}>← 차트로</button></div>
    {message && <p role="status">{message}</p>}
    {!ready ? <p>{message ? <button onClick={() => load().catch(e => setMessage(e.message))}>다시 조회</button> : "계정 목록을 불러오는 중…"}</p> :
      <fieldset disabled={busy}>
        <p className="am-help">왼쪽 손잡이를 끌거나 손잡이에서 ↑ ↓ 키를 눌러 같은 유형 안의 순서를 바꾸세요.</p>
        {groups.filter(({ type, items }) => types.slice(0, 3).includes(type) || items.length).map(({ type, items }) =>
          <section key={type} className="am-group" data-type={type}>
            <h3>{type} <small>{items.length}개</small></h3>
            {items.map((row, i) => {
              const label = changeLabel(row, i, items);
              return <div data-change={label || undefined} key={row.id} data-row-id={row.id} className={"am-row" + (target === row.id ? " am-target" : "")}>
              <button className="am-grip" aria-label={row.displayName + " 순서 이동"}
                onPointerDown={e => { if (e.button !== 0) return; e.currentTarget.setPointerCapture(e.pointerId); drag.current = row.id; }}
                onPointerMove={e => { if (drag.current === row.id) setTarget(underPointer(e, row)?.id ?? null); }}
                onPointerUp={e => { if (drag.current === row.id) move(row, underPointer(e, row)); drag.current = null; setTarget(null); }}
                onLostPointerCapture={() => { drag.current = null; setTarget(null); }}
                onKeyDown={e => {
                  if (["ArrowUp", "ArrowDown"].includes(e.key)) { e.preventDefault(); move(row, items[i + (e.key === "ArrowUp" ? -1 : 1)]); }
                }}>⠿</button>
              <code>{(prefixes[type] ?? "Z") + String(i + 1).padStart(type === "수입" ? 3 : 2, "0")}</code>
              <input className="am-name" aria-label="계정명" placeholder="계정명" value={row.displayName} onChange={e => change(row, "displayName", e.target.value)} />
              <select aria-label="유형" value={type} onChange={e => change(row, "type", e.target.value)}>{groupTypes.map(t => <option key={t}>{t}</option>)}</select>
              <label><input type="checkbox" checked={row.vatApplicable === "O"} onChange={e => change(row, "vatApplicable", e.target.checked ? "O" : "")} /> 부가세</label>
              <div className="am-actions"><button onClick={() => insert(type, row)}>위 삽입</button><button onClick={() => insert(type, row, 1)}>아래 삽입</button>
                <button className="am-delete" onClick={() => setRows(prev => prev.filter(r => r.id !== row.id))}>삭제</button></div>
              {label && <small className="am-change-label">{label}</small>}
            </div>; })}
            {!items.length && <button className="am-empty" onClick={() => insert(type)}>+ {type} 계정 추가</button>}
          </section>)}
        <section className="am-fixed"><h3>부가세 계정</h3>{fixed.map(row => <div key={row.id}>{row.originalName} <small>수정불가</small></div>)}</section>
        <div className="am-footer"><span>저장하면 계정 코드와 기존 장부에 반영됩니다.</span>
          {deleted.length > 0 && <ul className="am-deleted" aria-label="삭제 예정 계정">{deleted.map(row =>
            <li key={row.id}>{row.originalName} 삭제 예정</li>)}</ul>}
          <button onClick={() => load().catch(e => setMessage(e.message))}>새로고침</button>
          <button className="am-save" onClick={save}>{busy ? "저장 중…" : "전체 저장"}</button></div>
      </fieldset>}
  </main>;
}
