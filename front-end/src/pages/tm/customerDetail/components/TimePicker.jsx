import React, { useState, useEffect } from "react";
import "./TimePicker.css";

const TimePicker = ({ currentTime, field, onTimeChange }) => {
  // State 관리
  const [hour, setHour] = useState(0);
  const [minute, setMinute] = useState(0);
  const [isAM, setIsAM] = useState(true);
  const [initialHour, setInitialHour] = useState(null);
  const [initialMinute, setInitialMinute] = useState(null);

  // Constants
  const plusIcon = (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      width="20"
      height="12"
      viewBox="0 0 20 12"
      fill="none"
    >
      <path
        d="M1.33301 10.381L9.99967 1.71436L18.6663 10.381"
        stroke="#4880FF"
        strokeWidth="2"
      />
    </svg>
  );

  const minusIcon = (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      width="20"
      height="12"
      viewBox="0 0 20 12"
      fill="none"
    >
      <path
        d="M18.667 1.66659L10.0003 10.3333L1.33366 1.66659"
        stroke="#4880FF"
        strokeWidth="2"
      />
    </svg>
  );

  // Event handlers
  const increaseHour = () => {
    setHour((prev) => (prev === 23 ? 0 : prev + 1));
  };

  const decreaseHour = () => {
    setHour((prev) => (prev === 0 ? 23 : prev - 1));
  };

  const increaseMinute = () => {
    setMinute((prev) => (prev === 59 ? 0 : prev + 1));
  };

  const decreaseMinute = () => {
    setMinute((prev) => (prev === 0 ? 59 : prev - 1));
  };

  const toggleAMPM = () => {
    setIsAM((prevIsAM) => !prevIsAM);
  };

  const handleInputChange = (e, type) => {
    let value = e.target.value.replace(/^0+(?=\d)/, "");
    value = value.slice(0, 2);
    if (isNaN(value) || value < 0) value = 0;
    if (type === "hour" && value > 23) value = 23;
    if (type === "minute" && value > 59) value = 59;
    type === "hour" ? setHour(value) : setMinute(value);
  };

  // Functions
  const handleTimeChange = () => {
    const formattedTime = `${hour.toString().padStart(2, "0")}:${minute
      .toString()
      .padStart(2, "0")}`;

    if (hour !== initialHour || minute !== initialMinute) {
      onTimeChange(field, formattedTime);
    }
  };

  // Effects
  useEffect(() => {
    if (!currentTime || !currentTime.includes(":")) return;
    const [initialHourValue, initialMinuteValue] = currentTime
      .split(":")
      .map(Number);
    setHour(initialHourValue);
    setMinute(initialMinuteValue);
    setIsAM(initialHourValue < 12);

    setInitialHour(initialHourValue);
    setInitialMinute(initialMinuteValue);
  }, [currentTime]);

  useEffect(() => {
    if (initialHour !== null && initialMinute !== null) {
      if (hour !== initialHour || minute !== initialMinute) {
        handleTimeChange();
      }
    }
  }, [hour, minute, initialHour, initialMinute]);

  useEffect(() => {
    if (hour != null) {
      setIsAM(hour < 12);
    }
  }, [hour]);

  return (
    <div 
      className="time-picker"
      onClick={(e) => {
        e.preventDefault();
        e.stopPropagation();
      }}
    >
      <div>
        <div className="time-unit">
          <button 
            onClick={(e) => {
              e.preventDefault();
              e.stopPropagation();
              increaseHour();
            }}
          >{plusIcon}</button>
          <input
            type="number"
            value={hour}
            min="0"
            max="23"
            onChange={(e) => handleInputChange(e, "hour")}
            onClick={(e) => e.stopPropagation()}
          />
          <button 
            onClick={(e) => {
              e.preventDefault();
              e.stopPropagation();
              decreaseHour();
            }}
          >{minusIcon}</button>
        </div>

        <span>:</span>
        <div className="time-unit">
          <button 
            onClick={(e) => {
              e.preventDefault();
              e.stopPropagation();
              increaseMinute();
            }}
          >{plusIcon}</button>
          <input
            type="number"
            value={minute}
            min="0"
            max="59"
            onChange={(e) => handleInputChange(e, "minute")}
            onClick={(e) => e.stopPropagation()}
          />
          <button 
            onClick={(e) => {
              e.preventDefault();
              e.stopPropagation();
              decreaseMinute();
            }}
          >{minusIcon}</button>
        </div>
        <div className="ampm">
          <span>{isAM ? "AM" : "PM"}</span>
        </div>
      </div>
    </div>
  );
};

export default TimePicker;