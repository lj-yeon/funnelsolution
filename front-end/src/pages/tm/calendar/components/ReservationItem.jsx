import React, { useCallback } from "react";
import "./ReservationItem.css";

const ReservationItem = ({ reservation, visitStatus, onReservationClick }) => {
  const isVisited = visitStatus.includes(reservation.visit_status);

  const handleClick = useCallback(() => {
    onReservationClick(reservation.customer_id);
  }, [onReservationClick, reservation.customer_id]);

  const handleKeyDown = useCallback(
    (e) => {
      if (e.key === "Enter" || e.key === " ") {
        handleClick();
      }
    },
    [handleClick]
  );

  return (
    <div
      className={`calendar-reservation-item ${
        isVisited ? "visit_status" : "not_visit_status"
      }`}
      onClick={handleClick}
      role="button"
      tabIndex={0}
      onKeyDown={handleKeyDown}
    >
      <div className="calendar-reservation-time">
        {reservation.reservation_date?.slice(11, 16)} {reservation.visit_status}
      </div>
      <div className="calendar-reservation-details">
        {reservation.reserver_name} {reservation.event_name}{" "}
        {reservation.reserver_phone}
      </div>
    </div>
  );
};

export default ReservationItem;
