import { BalanceView, ExpenseView } from "./components/LedgerReports";
import React, { useState, useEffect, useRef, useCallback, useMemo } from "react";
import FullCalendar from "@fullcalendar/react";
import dayGridPlugin from "@fullcalendar/daygrid";
import interactionPlugin from "@fullcalendar/interaction";
import TransactionModal from "./components/TransactionModal";
import TransactionList from "./components/TransactionList";
import ChartView from "./components/ChartView";
import AccountManageView from "./components/AccountManageView";
import EditTransactionModal from "./components/EditTransactionModal.js";
import { WEB_APP_URL, getTransactions } from "./ledgerApi";
import { calendarEvents, monthlySummary, isDisplayType } from "./transactionSummary";
import "./styles.css";

function App() {
  const [showModal, setShowModal] = useState(false);
  const [isCopying, setIsCopying] = useState(false);
  const [showDatePicker, setShowDatePicker] = useState(false);
  const [activeTab, setActiveTab] = useState("calendar");
  const [exportLedger, setExportLedger] = useState(null);
  const [selectedDate, setSelectedDate] = useState(null);
  const [reportLoading, setReportLoading] = useState(true);
  const [reportError, setReportError] = useState("");
  const [transactions, setTransactions] = useState([]);
  const [selectedYear, setSelectedYear] = useState(new Date().getFullYear());
  const [selectedMonth, setSelectedMonth] = useState(new Date().getMonth() + 1);
  const [currentCalendarDate, setCurrentCalendarDate] = useState(
    new Date().toISOString().split("T")[0]
  );
  const [selectedTransactionId, setSelectedTransactionId] = useState(null);
  const [calendarTitle, setCalendarTitle] = useState("월 선택");
  const calendarRef = useRef(null);

  const fetchTransactions = useCallback(async () => {
    try {
      const response = await getTransactions();
      if (!Array.isArray(response.data)) throw new Error("거래 응답 오류");
      setTransactions(response.data);
      setReportError("");
    } catch (error) {
      console.error("거래내역 조회 오류:", error);
      setReportError("거래 내역을 불러오지 못했습니다.");
      return false;
    } finally {
      setReportLoading(false);
    }
    return true;
  }, []);

  useEffect(() => {
    fetchTransactions();
  }, [fetchTransactions]);

  const events = useMemo(() => calendarEvents(transactions), [transactions]);
  const selectedTransactions = useMemo(() => transactions.filter(
    (item) => item.date.split("T")[0] === selectedDate && isDisplayType(item.type)
  ), [transactions, selectedDate]);

  const handleDateClick = ({ dateStr }) => {
    if (!isCopying) setSelectedDate(dateStr);
  };

  const handleDateSelect = () => {
    if (calendarRef.current) {
      const calendarApi = calendarRef.current.getApi();
      calendarApi.gotoDate(
        `${selectedYear}-${selectedMonth.toString().padStart(2, "0")}-01`
      );
    }
    setShowDatePicker(false);
  };

  const handleModalClose = () => {
    setShowModal(false);
  };

  const handleEditModalClose = () => {
    setSelectedTransactionId(null);
  };

  const handleTransactionClick = (id) => {
    setSelectedTransactionId(id);
  };

  const { income, expense, total } = useMemo(
    () => monthlySummary(transactions, selectedYear, selectedMonth),
    [transactions, selectedYear, selectedMonth]
  );

  const years = Array.from(
    { length: 11 },
    (_, i) => new Date().getFullYear() - i
  );
  const months = Array.from({ length: 12 }, (_, i) => i + 1);

  return (
    <div className="app">
      {activeTab === "calendar" && <header>
        <button
          className="toggle-btn"
          disabled={isCopying}
          onClick={() => {
            if (activeTab === "calendar") setActiveTab("expenses");
            else setActiveTab("calendar");
          }}
        >
          {activeTab === "calendar" ? "📊" : "📅"}
        </button>

        <div style={{ textAlign: "center", marginTop: "1rem" }}>
          <div
            style={{
              fontSize: "2.5rem",
              fontWeight: "bold",
              color: total >= 0 ? "limegreen" : "tomato",
            }}
          >
            {total >= 0 ? "" : "-"}
            {Math.abs(total).toLocaleString()}원
          </div>
          <div
            style={{
              fontSize: "1.1rem",
              marginTop: "0.5rem",
              color: "#333",
              display: "flex",
              justifyContent: "center",
              gap: "2rem",
            }}
          >
            <span>
              <span style={{ color: "#666" }}>수입 </span>
              <span style={{ color: "limegreen" }}>
                {income.toLocaleString()}원
              </span>
            </span>
            <span>
              <span style={{ color: "#666" }}>경비 </span>
              <span style={{ color: "tomato" }}>
                {expense.toLocaleString()}원
              </span>
            </span>
          </div>
        </div>
      </header>}
      {["expenses", "chart", "balance"].includes(activeTab) && <nav className="ledger-nav" aria-label="장부 화면">
        {[["calendar", "달력"], ["expenses", "월별 지출"], ["chart", "차대변"], ["balance", "계정 잔액"]].map(([tab, label]) =>
          <button key={tab} type="button" aria-current={activeTab === tab ? "page" : undefined}
            onClick={() => setActiveTab(tab)}>{label}</button>)}
      </nav>}

      {activeTab === "accounts" ? (
        <AccountManageView
          webAppUrl={WEB_APP_URL}
          onBack={() => setActiveTab("chart")}
        />
      ) : activeTab === "expenses" ? (
        <ExpenseView transactions={transactions} loading={reportLoading} error={reportError}
          initialMonth={`${selectedYear}-${String(selectedMonth).padStart(2, "0")}`} />
      ) : activeTab === "balance" ? (
        <BalanceView transactions={transactions} loading={reportLoading} error={reportError} />
      ) : activeTab === "chart" ? (
        <div>
          <div
            style={{
              display: "flex",
              justifyContent: "space-between",
              marginBottom: "12px",
              alignItems: "center",
              gap: "8px",
            }}
          >
            <button
              onClick={() => exportLedger && exportLedger()}
              style={{
                border: "1px solid #ccc",
                background: "#fff",
                padding: "8px 12px",
                cursor: "pointer",
                borderRadius: "6px",
                fontSize: "14px",
              }}
              disabled={!exportLedger}
            >
              기간별 장부 CSV 내보내기
            </button>
            <button
              onClick={() => setActiveTab("accounts")}
              style={{
                border: "1px solid #ccc",
                background: "#fff",
                padding: "8px 12px",
                cursor: "pointer",
                borderRadius: "6px",
                fontSize: "14px",
              }}
            >
              계정관리
            </button>
          </div>
          <ChartView
            onExport={setExportLedger}
            initialStartDate={`${selectedYear}-${String(selectedMonth).padStart(
              2,
              "0"
            )}-01`}
            initialEndDate={`${selectedYear}-${String(selectedMonth).padStart(
              2,
              "0"
            )}-${String(
              new Date(selectedYear, selectedMonth, 0).getDate()
            ).padStart(2, "0")}`}
          />
        </div>
      ) : (
        <>
          <FullCalendar
            ref={calendarRef}
            plugins={[dayGridPlugin, interactionPlugin]}
            initialView="dayGridMonth"
            initialDate={currentCalendarDate}
            events={events}
            dateClick={handleDateClick}
            customButtons={{
              selectMonth: {
                text: calendarTitle,
                hint: "월 선택",
                click: () => setShowDatePicker(true),
              },
            }}
            headerToolbar={{
              left: "prev",
              center: "selectMonth",
              right: "next",
            }}
            eventBackgroundColor="transparent"
            eventBorderColor="transparent"
            eventDisplay="block"
            eventContent={(arg) => {
              const { income = 0, expense = 0 } = arg.event.extendedProps;
              return (
                <div style={{ textAlign: "left" }}>
                  {income > 0 && (
                    <div style={{ color: "limegreen" }}>
                      +{income.toLocaleString()}
                    </div>
                  )}
                  {expense > 0 && (
                    <div style={{ color: "tomato" }}>
                      -{expense.toLocaleString()}
                    </div>
                  )}
                </div>
              );
            }}
            datesSet={(dateInfo) => {
              setCalendarTitle(dateInfo.view.title);
              setSelectedYear(dateInfo.view.currentStart.getFullYear());
              setSelectedMonth(dateInfo.view.currentStart.getMonth() + 1);
              setCurrentCalendarDate(
                dateInfo.view.currentStart.toISOString().split("T")[0]
              );
            }}
          />

          <TransactionList
            key={selectedDate || "no-date"}
            date={selectedDate}
            transactions={selectedTransactions}
            webAppUrl={WEB_APP_URL}
            onEdit={handleTransactionClick}
            onBusyChange={setIsCopying}
            onRefresh={async () => {
              if (!(await fetchTransactions())) throw new Error("내역 조회 실패");
            }}
          />
        </>
      )}

      {activeTab === "calendar" && !isCopying && (
        <button className="add-btn" onClick={() => setShowModal(true)}>
          +
        </button>
      )}

      {showModal && (
        <TransactionModal
          onClose={handleModalClose}
          onSaved={fetchTransactions}
          initialDate={selectedDate || new Date().toISOString().split("T")[0]}
        />
      )}

      {showDatePicker && (
        <div className="modal">
          <div className="modal-content">
            <h2>월 선택</h2>
            <div className="date-picker">
              <select
                value={selectedYear}
                onChange={(e) => setSelectedYear(parseInt(e.target.value))}
              >
                {years.map((year) => (
                  <option key={year} value={year}>
                    {year}
                  </option>
                ))}
              </select>
              <select
                value={selectedMonth}
                onChange={(e) => setSelectedMonth(parseInt(e.target.value))}
              >
                {months.map((month) => (
                  <option key={month} value={month}>
                    {month}월
                  </option>
                ))}
              </select>
            </div>
            <button onClick={handleDateSelect}>확인</button>
            <button onClick={() => setShowDatePicker(false)}>취소</button>
          </div>
        </div>
      )}

      {selectedTransactionId && (
        <EditTransactionModal
          key={selectedTransactionId}
          id={selectedTransactionId}
          onClose={handleEditModalClose}
          onUpdate={fetchTransactions}
          webAppUrl={WEB_APP_URL}
        />
      )}
    </div>
  );
}

export default App;
