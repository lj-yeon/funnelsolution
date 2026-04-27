import React, { useMemo } from "react";
import "./VacationCalendar.css";

const DAY_LABELS = ["일", "월", "화", "수", "목", "금", "토"];

const ROLE_COLORS = {
  1: { bg: "#e74c3c", label: "최고 관리자" },
  2: { bg: "#f39c12", label: "관리자" },
  3: { bg: "#4880ff", label: "TM 관리자" },
  4: { bg: "#27ae60", label: "TM 직원" },
};
const DEFAULT_COLOR = "#95a5a6";


const VacationCalendar = ({ year, month, vacations, currentUserId, onVacationClick }) => {
  const today = new Date();
  const todayStr = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, "0")}-${String(today.getDate()).padStart(2, "0")}`;

  // 해당 월의 달력 셀 배열 생성 (이전/다음달 날짜로 채움)
  const calendarCells = useMemo(() => {
    const firstDay = new Date(year, month - 1, 1).getDay(); // 0=일
    const lastDate = new Date(year, month, 0).getDate();
    const prevLastDate = new Date(year, month - 1, 0).getDate();

    // 이전달 y/m 계산
    const prevYear = month === 1 ? year - 1 : year;
    const prevMonth = month === 1 ? 12 : month - 1;
    // 다음달 y/m 계산
    const nextYear = month === 12 ? year + 1 : year;
    const nextMonth = month === 12 ? 1 : month + 1;

    const cells = [];

    // 이전달 말일 채우기
    for (let i = firstDay - 1; i >= 0; i--) {
      cells.push({ day: prevLastDate - i, year: prevYear, month: prevMonth, other: true });
    }

    // 이번달 날짜
    for (let d = 1; d <= lastDate; d++) {
      cells.push({ day: d, year, month, other: false });
    }

    // 다음달 앞부분 채우기 (7의 배수 맞추기)
    const remaining = cells.length % 7 === 0 ? 0 : 7 - (cells.length % 7);
    for (let d = 1; d <= remaining; d++) {
      cells.push({ day: d, year: nextYear, month: nextMonth, other: true });
    }

    return cells;
  }, [year, month]);

  // 날짜별 휴가 목록 맵핑
  const vacationsByDate = useMemo(() => {
    const map = {};

    vacations.forEach((v) => {
      const start = new Date(v.start_date);
      const end = new Date(v.end_date);
      const cur = new Date(start);

      while (cur <= end) {
        const key = `${cur.getFullYear()}-${String(cur.getMonth() + 1).padStart(2, "0")}-${String(cur.getDate()).padStart(2, "0")}`;
        if (!map[key]) map[key] = [];
        map[key].push(v);
        cur.setDate(cur.getDate() + 1);
      }
    });

    return map;
  }, [vacations]);

  const makeDateKey = (y, m, d) => {
    return `${y}-${String(m).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
  };

  return (
    <>
    <div className="vacation-calendar">
      <div className="vc-header">
        {DAY_LABELS.map((label, i) => (
          <div
            key={i}
            className={`vc-day-label${i === 0 ? " sunday" : i === 6 ? " saturday" : ""}`}
          >
            {label}
          </div>
        ))}
      </div>

      <div className="vc-grid">
        {calendarCells.map((cell, idx) => {
          const { day, year: cellYear, month: cellMonth, other } = cell;
          const dateKey = makeDateKey(cellYear, cellMonth, day);
          const isToday = dateKey === todayStr;
          const dayVacations = vacationsByDate[dateKey] || [];
          const colIndex = idx % 7;

          return (
            <div
              key={dateKey}
              className={`vc-cell${other ? " vc-cell-other" : ""}${isToday ? " today" : ""}${colIndex === 0 ? " sunday-cell" : colIndex === 6 ? " saturday-cell" : ""}`}
            >
              <div className={`vc-date${isToday ? " today-date" : ""}`}>{day}</div>
              <div className="vc-vacation-list">
                {dayVacations.map((v) => {
                  const baseColor = ROLE_COLORS[v.user_role]?.bg || DEFAULT_COLOR;
                  const style = { backgroundColor: baseColor, color: "#fff" };
                  return (
                    <div
                      key={`${v.id}-${dateKey}`}
                      className="vc-vacation-item"
                      style={style}
                      onClick={() => onVacationClick(v)}
                      title={`${v.user_name} ${v.type}`}
                    >
                      {v.user_name} {v.type}
                    </div>
                  );
                })}
              </div>
            </div>
          );
        })}
      </div>
    </div>

    <div className="vc-legend">
      {Object.entries(ROLE_COLORS).map(([role, { bg, label }]) => (
        <div key={role} className="vc-legend-item">
          <span className="vc-legend-dot" style={{ backgroundColor: bg }} />
          <span className="vc-legend-label">{label}</span>
        </div>
      ))}
      <div className="vc-legend-item">
        <span className="vc-legend-dot" style={{ backgroundColor: DEFAULT_COLOR }} />
        <span className="vc-legend-label">기타</span>
      </div>
    </div>
    </>
  );
};

export default VacationCalendar;
