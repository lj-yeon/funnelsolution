import React, { useMemo, useCallback } from "react";
import ReservationItem from "./ReservationItem";
import "./CalendarGrid.css";

const CalendarGrid = ({ 
  year, 
  month, 
  reservations, 
  visitStatus, 
  onReservationClick 
}) => {
  // 달력 생성 함수 - useMemo로 멘모이제이션
  const calendarDays = useMemo(() => {
    const firstDayOfMonth = new Date(year, month - 1, 1);
    const lastDayOfMonth = new Date(year, month, 0);
    const days = [];
    const startDay = firstDayOfMonth.getDay();
    const totalDays = lastDayOfMonth.getDate();
    const lastDayOfWeek = lastDayOfMonth.getDay();

    // 이전 달 공백 채우기
    for (let i = 0; i < startDay; i++) {
      days.push(null);
    }

    // 해당 월의 날짜 추가
    for (let day = 1; day <= totalDays; day++) {
      days.push(day);
    }

    // 다음 달의 시작 공백 채우기
    for (let i = lastDayOfWeek + 1; i < 7; i++) {
      days.push(null);
    }

    return days;
  }, [year, month]);

  // 특정 날짜의 예약 데이터 반환 - useCallback으로 멘모이제이션
  const getReservationsForDate = useCallback(
    (date) => {
      return reservations.filter((reservation) => {
        const reservationDate = reservation.reservation_date.split('T')[0];
        const [resYear, resMonth, resDay] = reservationDate.split('-').map(Number);
        return resDay === date && resMonth === month && resYear === year;
      });
    },
    [reservations, year, month]
  );

  // 요일 배열 - 상수로 분리
  const weekDays = useMemo(
    () => ["일", "월", "화", "수", "목", "금", "토"],
    []
  );

  // 오늘 날짜
  const today = useMemo(() => new Date(), []);

  return (
    <div className="calendar">
      <div className="calendar-header">
        {weekDays.map((day, index) => (
          <div
            key={day}
            className={`calendar-day ${
              index === 0 ? "sunday" : ""
            } ${
              index === 6 ? "saturday" : ""
            }`}
          >
            {day}
          </div>
        ))}
      </div>

      <div className="calendar-grid">
        {calendarDays.map((day, index) => {
          const isToday =
            day === today.getDate() &&
            today.getMonth() + 1 === month &&
            today.getFullYear() === year;

          return (
            <div
              key={index}
              className={`calendar-cell ${isToday ? "today" : ""}`}
            >
              {day && (
                <>
                  <div className="calendar-date">{day}</div>
                  <div className="calendar-reservation-list">
                    {getReservationsForDate(day).map((reservation) => (
                      <ReservationItem
                        key={reservation.id}
                        reservation={reservation}
                        visitStatus={visitStatus}
                        onReservationClick={onReservationClick}
                      />
                    ))}
                  </div>
                </>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
};

export default CalendarGrid;