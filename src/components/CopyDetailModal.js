import React, { useEffect, useState } from "react";
import { getAccounts } from "../ledgerApi";
import TransactionFields from "./TransactionFields";
import TransactionModalFrame from "./TransactionModalFrame";

export default function CopyDetailModal({ item, webAppUrl, onApply, onClose }) {
  const [draft, setDraft] = useState({ ...item, note: item.note || "", description: item.description || "" });
  const [accounts, setAccounts] = useState([]);
  const [accountError, setAccountError] = useState(false);

  useEffect(() => {
    let active = true;
    getAccounts(webAppUrl).then(({ data }) => {
      if (!Array.isArray(data)) throw new Error();
      if (active) setAccounts(data);
    }).catch(() => {
      if (active) setAccountError(true);
    });
    return () => { active = false; };
  }, [webAppUrl]);

  function change(event) {
    const { name, value } = event.target;
    setDraft(previous => ({ ...previous, [name]: value }));
  }

  return (
    <TransactionModalFrame>
      <form role="dialog" aria-modal="true" aria-labelledby="copy-detail-title"
        onSubmit={event => { event.preventDefault(); onApply(draft); }}>
        <h2 id="copy-detail-title">복사본 상세</h2>
        <p>복사 날짜는 마지막 단계에서 선택합니다.</p>
        {accountError && <p role="status">계정 목록을 불러오지 못했습니다. 현재 계정으로 편집할 수 있습니다.</p>}
        <TransactionFields formData={draft} accounts={accounts} handleChange={change} copyMode />
        <div className="button-group">
          <button type="submit" disabled={!(Number(draft.amount) > 0 && draft.debitAccount && draft.creditAccount)}>복사본에 적용</button>
          <button type="button" onClick={onClose}>취소</button>
        </div>
      </form>
    </TransactionModalFrame>
  );
}
