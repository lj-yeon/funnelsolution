import React, { useState, useEffect } from "react";
import axios from "axios";
import "./VacationModal.css";

const toDateObj = (str) => {
  if (!str) return null;
  const [y, m, d] = str.split("-").map(Number);
  return new Date(y, m - 1, d);
};

const toDateStr = (dateObj) => {
  if (!dateObj) return "";
  const y = dateObj.getFullYear();
  const m = String(dateObj.getMonth() + 1).padStart(2, "0");
  const d = String(dateObj.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
};

const isSameDay = (a, b) => {
  if (!a || !b) return false;
  return (
    a.getFullYear() === b.getFullYear() &&
    a.getMonth() === b.getMonth() &&
    a.getDate() === b.getDate()
  );
};

const isBetween = (date, start, end) => {
  if (!date || !start || !end) return false;
  const d = date.getTime();
  return d > start.getTime() && d < end.getTime();
};

const DAYS = ["일", "월", "화", "수", "목", "금", "토"];
const MONTH_NAMES = ["1월", "2월", "3월", "4월", "5월", "6월", "7월", "8월", "9월", "10월", "11월", "12월"];

const MiniCalendar = ({ startDate, endDate, onSelect, disabled }) => {
  const today = new Date();
  const [viewYear, setViewYear] = useState(() => (startDate || today).getFullYear());
  const [viewMonth, setViewMonth] = useState(() => (startDate || today).getMonth());
  const [hoverDate, setHoverDate] = useState(null);

  // clickStep: 0 = nothing selected, 1 = start selected (waiting for end), 2 = range complete
  const [clickStep, setClickStep] = useState(() => {
    if (!startDate) return 0;
    if (endDate && !isSameDay(startDate, endDate)) return 2;
    return 1;
  });

  useEffect(() => {
    if (startDate) {
      setViewYear(startDate.getFullYear());
      setViewMonth(startDate.getMonth());
      setClickStep(endDate && !isSameDay(startDate, endDate) ? 2 : 1);
    } else {
      setClickStep(0);
    }
  }, [startDate, endDate]);

  const prevMonth = () => {
    if (viewMonth === 0) { setViewYear((y) => y - 1); setViewMonth(11); }
    else setViewMonth((m) => m - 1);
  };

  const nextMonth = () => {
    if (viewMonth === 11) { setViewYear((y) => y + 1); setViewMonth(0); }
    else setViewMonth((m) => m + 1);
  };

  const handleDayClick = (date) => {
    if (disabled) return;
    if (clickStep === 0 || clickStep === 2) {
      // Start fresh: single day selection
      onSelect(date, date);
      setClickStep(1);
    } else {
      // Second click: finalize range
      let s = startDate;
      let e = date;
      if (e < s) { [s, e] = [e, s]; }
      onSelect(s, e);
      setClickStep(2);
      setHoverDate(null);
    }
  };

  const firstDay = new Date(viewYear, viewMonth, 1);
  const lastDay = new Date(viewYear, viewMonth + 1, 0);
  const startOffset = firstDay.getDay();
  const rows = Math.ceil((startOffset + lastDay.getDate()) / 7);

  // Determine effective end for hover preview
  const effectiveEnd = clickStep === 1 && hoverDate
    ? (hoverDate < startDate ? startDate : hoverDate)
    : endDate;
  const effectiveStart = clickStep === 1 && hoverDate && hoverDate < startDate
    ? hoverDate
    : startDate;

  const cells = [];
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < 7; c++) {
      const dayNum = r * 7 + c - startOffset + 1;
      if (dayNum < 1 || dayNum > lastDay.getDate()) {
        cells.push({ empty: true, key: `e-${r}-${c}` });
        continue;
      }
      const date = new Date(viewYear, viewMonth, dayNum);
      const isStart = effectiveStart && isSameDay(date, effectiveStart);
      const isEnd = effectiveEnd && isSameDay(date, effectiveEnd);
      const isInRange = effectiveStart && effectiveEnd && isBetween(date, effectiveStart, effectiveEnd);
      const isSingle = isStart && isEnd;
      cells.push({ dayNum, date, col: c, isStart, isEnd, isInRange, isSingle, key: `d-${r}-${c}` });
    }
  }

  return (
    <div className="vm-calendar">
      <div className="vm-cal-nav">
        <button type="button" className="vm-cal-nav-btn" onClick={prevMonth} disabled={disabled}>&lt;</button>
        <span className="vm-cal-nav-title">{viewYear}년 {MONTH_NAMES[viewMonth]}</span>
        <button type="button" className="vm-cal-nav-btn" onClick={nextMonth} disabled={disabled}>&gt;</button>
      </div>
      <div className="vm-cal-grid">
        {DAYS.map((d, i) => (
          <div key={d} className={`vm-cal-dow${i === 0 ? " vm-cal-sun" : i === 6 ? " vm-cal-sat" : ""}`}>
            {d}
          </div>
        ))}
        {cells.map((cell) => {
          if (cell.empty) return <div key={cell.key} className="vm-cal-cell vm-cal-empty" />;
          const colorCls = cell.col === 0 ? " vm-cal-sun" : cell.col === 6 ? " vm-cal-sat" : "";
          let stateCls = "";
          if (cell.isSingle) stateCls = " vm-cal-selected";
          else if (cell.isStart) stateCls = " vm-cal-range-start";
          else if (cell.isEnd) stateCls = " vm-cal-range-end";
          else if (cell.isInRange) stateCls = " vm-cal-in-range";
          return (
            <div
              key={cell.key}
              className={`vm-cal-cell${colorCls}${stateCls}${disabled ? " vm-cal-disabled" : ""}`}
              onClick={() => handleDayClick(cell.date)}
              onMouseEnter={() => { if (!disabled && clickStep === 1) setHoverDate(cell.date); }}
              onMouseLeave={() => setHoverDate(null)}
            >
              <span className="vm-cal-day-num">{cell.dayNum}</span>
            </div>
          );
        })}
      </div>
    </div>
  );
};

// mode: "new" | "edit" | "readonly"
const VacationModal = ({ mode, vacation, onClose, onSuccess }) => {
  const [form, setForm] = useState({
    type: "연차",
    start_date: "",
    end_date: "",
    memo: "",
  });
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");

  useEffect(() => {
    if (vacation && (mode === "edit" || mode === "readonly")) {
      setForm({
        type: vacation.type || "연차",
        start_date: vacation.start_date || "",
        end_date: vacation.end_date || "",
        memo: vacation.memo || "",
      });
    }
  }, [vacation, mode]);

  const handleChange = (e) => {
    const { name, value } = e.target;
    setForm((prev) => ({ ...prev, [name]: value }));
  };

  const handleCalendarSelect = (startDateObj, endDateObj) => {
    setForm((prev) => ({
      ...prev,
      start_date: toDateStr(startDateObj),
      end_date: toDateStr(endDateObj),
    }));
  };

  const handleSubmit = async () => {
    setIsSubmitting(true);
    setErrorMessage("");
    try {
      if (mode === "new") {
        const response = await axios.post("/api/vacation/new", form);
        if (response.data?.success) { onSuccess(); }
        else { setErrorMessage(response.data?.msg || "등록에 실패했습니다."); }
      } else if (mode === "edit") {
        const response = await axios.put(`/api/vacation/${vacation.id}`, form);
        if (response.data?.success) { onSuccess(); }
        else { setErrorMessage(response.data?.msg || "수정에 실패했습니다."); }
      }
    } catch (error) {
      setErrorMessage(error.response?.data?.msg || "요청 중 오류가 발생했습니다.");
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleDelete = async () => {
    if (!window.confirm("이 휴가를 삭제하시겠습니까?")) return;
    setIsSubmitting(true);
    setErrorMessage("");
    try {
      const response = await axios.delete(`/api/vacation/${vacation.id}`);
      if (response.data?.success) { onSuccess(); }
      else { setErrorMessage(response.data?.msg || "삭제에 실패했습니다."); }
    } catch (error) {
      setErrorMessage(error.response?.data?.msg || "삭제 중 오류가 발생했습니다.");
    } finally {
      setIsSubmitting(false);
    }
  };

  const isReadonly = mode === "readonly";
  const titleMap = { new: "휴가 등록", edit: "휴가 수정", readonly: "휴가 정보" };

  const dateDisplayText = () => {
    if (!form.start_date) return "-";
    if (!form.end_date || form.start_date === form.end_date) return form.start_date;
    return `${form.start_date} ~ ${form.end_date}`;
  };

  return (
    <div className="vm-overlay" onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div className="vm-modal">
        <div className="vm-header">
          <h3 className="vm-title">{titleMap[mode]}</h3>
          <button className="vm-close-btn" onClick={onClose} aria-label="닫기">&times;</button>
        </div>

        <div className="vm-body">
          {isReadonly && vacation && (
            <div className="vm-field">
              <label className="vm-label">신청자</label>
              <div className="vm-value">{vacation.user_name}</div>
            </div>
          )}

          <div className="vm-field">
            <label className="vm-label">휴가 유형</label>
            {isReadonly ? (
              <div className="vm-value">{form.type}</div>
            ) : (
              <select
                name="type"
                value={form.type}
                onChange={handleChange}
                className="vm-select"
                disabled={isSubmitting}
              >
                <option value="연차">연차</option>
                <option value="반차">반차</option>
                <option value="병가">병가</option>
              </select>
            )}
          </div>

          <div className="vm-field">
            <label className="vm-label">날짜 선택</label>
            {isReadonly ? (
              <div className="vm-value">{dateDisplayText()}</div>
            ) : (
              <>
                <MiniCalendar
                  startDate={toDateObj(form.start_date)}
                  endDate={toDateObj(form.end_date)}
                  onSelect={handleCalendarSelect}
                  disabled={isSubmitting}
                />
                <div className="vm-cal-selected-text">
                  {form.start_date ? dateDisplayText() : "날짜를 선택하세요"}
                </div>
              </>
            )}
          </div>

          <div className="vm-field">
            <label className="vm-label">메모</label>
            {isReadonly ? (
              <div className="vm-value vm-value-memo">{form.memo || "-"}</div>
            ) : (
              <textarea
                name="memo"
                value={form.memo}
                onChange={handleChange}
                className="vm-textarea"
                placeholder="메모를 입력하세요"
                rows={3}
                disabled={isSubmitting}
              />
            )}
          </div>

          {errorMessage && <div className="vm-error">{errorMessage}</div>}
        </div>

        <div className="vm-footer">
          {isReadonly && (
            <button className="vm-btn vm-btn-cancel" onClick={onClose}>닫기</button>
          )}
          {mode === "new" && (
            <>
              <button className="vm-btn vm-btn-cancel" onClick={onClose} disabled={isSubmitting}>취소</button>
              <button className="vm-btn vm-btn-submit" onClick={handleSubmit} disabled={isSubmitting}>
                {isSubmitting ? "등록 중..." : "등록"}
              </button>
            </>
          )}
          {mode === "edit" && (
            <>
              <button className="vm-btn vm-btn-delete" onClick={handleDelete} disabled={isSubmitting}>
                {isSubmitting ? "처리 중..." : "삭제"}
              </button>
              <button className="vm-btn vm-btn-cancel" onClick={onClose} disabled={isSubmitting}>취소</button>
              <button className="vm-btn vm-btn-submit" onClick={handleSubmit} disabled={isSubmitting}>
                {isSubmitting ? "수정 중..." : "수정"}
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  );
};

export default VacationModal;
