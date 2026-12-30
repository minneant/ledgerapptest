import React, { useEffect, useState } from "react";
import FullCalendar from "@fullcalendar/react";
import dayGridPlugin from "@fullcalendar/daygrid";
import interactionPlugin from "@fullcalendar/interaction";
import { getTransactions } from "../ledgerApi";


const CalendarView = () => {
  const [events, setEvents] = useState([]);

  useEffect(() => {
    const fetchData = async () => {
      try {
        const response = await getTransactions();
        const transactions = response.data;
        const calendarEvents = transactions.map((trans) => ({
          title: `${trans.description} (${trans.amount}원)`,
          start: trans.date,
        }));
        setEvents(calendarEvents);
      } catch (error) {
        console.error("거래내역 조회 오류:", error);
      }
    };
    fetchData();
  }, []);

  return (
    <div className="calendar-view">
      <h2>달력 뷰</h2>
      <FullCalendar
        plugins={[dayGridPlugin, interactionPlugin]}
        initialView="dayGridMonth"
        events={events}
      />
    </div>
  );
};

export default CalendarView;
