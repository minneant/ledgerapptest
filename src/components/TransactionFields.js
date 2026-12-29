export default function TransactionFields({ formData, accounts, handleChange, copyMode = false }) {
  return (<>
    <div className="form-group">
      <label htmlFor={"transaction-date"}>날짜:</label>
      <input
        type="date"
        readOnly={copyMode}
        name="date" id="transaction-date"
        value={formData.date}
        onChange={handleChange}
      />
    </div>
    <div className="form-group">
      <label htmlFor={"transaction-type"}>유형:</label>
      <select name="type" id="transaction-type" value={formData.type} onChange={handleChange}>
        {copyMode ? ["경비", "현금유출", "현금유입"].map(type => (
          <option key={type} value={type}>{type}</option>
        )) : <option value="지출">지출</option>}
        <option value="수입">수입</option>
      </select>
    </div>
    <div className="form-group">
      <label htmlFor={"transaction-amount"}>금액:</label>
      <input
        type="number"
        name="amount" id="transaction-amount"
        value={formData.amount}
        onChange={handleChange}
      />
    </div>
    <div className="form-group">
      <label htmlFor={"transaction-debitAccount"}>차변 계정:</label>
      <select
        name="debitAccount" id="transaction-debitAccount"
        value={formData.debitAccount}
        onChange={handleChange}
      >
        <option value="">선택</option>
        {copyMode && formData.debitAccount && !accounts.some(a => a.name === formData.debitAccount) && <option>{formData.debitAccount}</option>}
        {accounts.map((account) => (
          <option key={account.name} value={account.name}>
            {account.name}
          </option>
        ))}
      </select>
    </div>
    <div className="form-group">
      <label htmlFor={"transaction-creditAccount"}>대변 계정:</label>
      <select
        name="creditAccount" id="transaction-creditAccount"
        value={formData.creditAccount}
        onChange={handleChange}
      >
        <option value="">선택</option>
        {copyMode && formData.creditAccount && !accounts.some(a => a.name === formData.creditAccount) && <option>{formData.creditAccount}</option>}
        {accounts.map((account) => (
          <option key={account.name} value={account.name}>
            {account.name}
          </option>
        ))}
      </select>
    </div>
    <div className="form-group">
      <label htmlFor={"transaction-description"}>적요:</label>
      <input
        type="text"
        name="description" id="transaction-description"
        value={formData.description}
        onChange={handleChange}
      />
    </div>
    <div className="form-group">
      <label htmlFor={"transaction-note"}>비고:</label>
      <input
        type="text"
        name="note" id="transaction-note"
        value={formData.note}
        onChange={handleChange}
      />
    </div>
  </>);
}
