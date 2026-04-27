import React, { useEffect, useState, useRef } from "react";
import { useLocation } from "react-router-dom";
import { useNavigate } from "react-router-dom"; //
import { jwtDecode } from "jwt-decode";
import axios from "axios";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { faBars, faBell, faHourglassEnd } from "@fortawesome/free-solid-svg-icons";
import io from "socket.io-client";
import AlertModal from "../components/AlertModal";

function Header({ isSidebarOpen, setIsSidebarOpen }) {
  const [userName, setUserName] = useState("");
  const [userRole, setUserRole] = useState(null);
  const userColor = "#4C61CC";
  const displayUserId = userName?.slice(0, 2).toUpperCase() || "";

  const [modals, setModals] = useState(false);
  const [alerts, setAlerts] = useState([]);
  const [isDropdownOpen, setIsDropdownOpen] = useState(false);
  const [toasts, setToasts] = useState([]);
  const dropdownRef = useRef(null);

  // 신규 분배 알림
  const [assignmentAlerts, setAssignmentAlerts] = useState([]);
  const [isAssignmentDropdownOpen, setIsAssignmentDropdownOpen] = useState(false);
  const assignmentDropdownRef = useRef(null);

  const navigate = useNavigate();

  useEffect(() => {
    const token = localStorage.getItem("token");
    if (token) {
      try {
        const decoded = jwtDecode(token);
        setUserName(decoded.name || "");
        setUserRole(decoded.role);

        // Socket.io 연결
        const socketUrl = window.location.hostname === 'localhost'
          ? 'http://localhost:5000'
          : window.location.origin;
        const socket = io(socketUrl, {
          auth: {
            token: token
          }
        });

        socket.on("connect", () => {
        });

        socket.on("follow_up_alert", (data) => {

          // 중복 체크 후 alerts 배열에 추가
          setAlerts((prev) => {
            const exists = prev.some(alert => alert.notification_id === data.notification_id);
            if (exists) {
              return prev; // 이미 있으면 추가하지 않음
            }
            return [...prev, data];
          });

          // 토스트 메시지도 중복 체크
          setToasts((prev) => {
            const exists = prev.some(toast =>
              toast.notification_id === data.notification_id ||
              toast.customer_id === data.customer_id
            );
            if (exists) {
              return prev; // 이미 표시 중이면 추가하지 않음
            }
            const toastId = Date.now();
            const newToasts = [...prev, { id: toastId, ...data }];

            // 최대 5개로 제한 (오래된 것부터 제거)
            if (newToasts.length > 5) {
              return newToasts.slice(1); // 첫 번째(가장 오래된) 토스트 제거
            }

            return newToasts;
          });
        });

        socket.on("notification_removed", (data) => {

          // alerts 배열에서 해당 알림 제거
          setAlerts((prev) => {
            const filtered = prev.filter(alert => alert.notification_id !== data.notification_id);
            return filtered;
          });

          // toasts 배열에서도 제거 (혹시 토스트가 떠있다면)
          setToasts((prev) => prev.filter(toast => toast.notification_id !== data.notification_id));
        });

        socket.on("follow_up_notification_removed", (data) => {
          setAlerts((prev) => prev.filter(alert => alert.customer_id !== data.customer_id));
          setToasts((prev) => prev.filter(toast => toast.customer_id !== data.customer_id));
        });

        // 신규 분배 알림
        socket.on("assignment_alert", (data) => {
          setAssignmentAlerts((prev) => {
            const exists = prev.some(alert => alert.customer_id === data.customer_id);
            if (exists) {
              return prev;
            }
            return [...prev, data];
          });
        });

        // 신규 분배 알림 제거
        socket.on("assignment_notification_removed", (data) => {
          setAssignmentAlerts((prev) => prev.filter(alert => alert.customer_id !== data.customer_id));
        });

        socket.on("disconnect", () => {
        });

        // 페이지 로드 시 대기 중인 알림 목록 불러오기
        const fetchPendingNotifications = async () => {
          try {
            const response = await axios.get('/api/tm/notifications/pending');
            if (response.data.success && response.data.notifications.length > 0) {
              setAlerts(response.data.notifications);
            } else {
            }
          } catch (error) {
            console.error("❌ 알림 목록 조회 중 오류:", error);
            console.error("❌ Error details:", error.response?.data || error.message);
          }
        };

        // 페이지 로드 시 신규 분배 알림 목록 불러오기
        const fetchPendingAssignmentNotifications = async () => {
          try {
            const response = await axios.get('/api/tm/notifications/assignment-notifications/pending');
            if (response.data.success && response.data.notifications.length > 0) {
              setAssignmentAlerts(response.data.notifications);
            }
          } catch (error) {
            console.error("❌ 신규 분배 알림 목록 조회 중 오류:", error);
          }
        };

        fetchPendingNotifications();
        fetchPendingAssignmentNotifications();

        return () => {
          socket.disconnect();
        };
      } catch (error) {
        console.error("토큰 디코딩 오류:", error);
      }
    }
  }, []);

  const location = useLocation();
  // 로그인 페이지 여부 확인
  const isLoginPage = location.pathname === "/login";

  const handleLogout = (e) => {
    // localStorage에서 토큰 삭제
    localStorage.removeItem("token");

    // sessionStorage에서 토큰 삭제
    sessionStorage.removeItem("token");

    // 추가적으로 로그아웃 후 이동할 경로를 지정할 수 있습니다.
    navigate("/login", { replace: true }); // 예: 로그인 페이지로 리디렉션

    // 상태 업데이트가 반영되지 않는 경우 페이지 강제 새로고침
    window.location.reload();
  };

  // 드롭다운 외부 클릭 감지
  useEffect(() => {
    const handleClickOutside = (e) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target)) {
        setIsDropdownOpen(false);
      }
      if (assignmentDropdownRef.current && !assignmentDropdownRef.current.contains(e.target)) {
        setIsAssignmentDropdownOpen(false);
      }
    };

    if (isDropdownOpen || isAssignmentDropdownOpen) {
      document.addEventListener("mousedown", handleClickOutside);
      return () => document.removeEventListener("mousedown", handleClickOutside);
    }
  }, [isDropdownOpen, isAssignmentDropdownOpen]);

  // 시간 문자열 포맷팅 (타임존 변환 없이)
  const formatTime = (timeString) => {
    if (!timeString) return '-';
    // "2026-01-26T15:40:00" 형식을 파싱
    const match = timeString.match(/(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2}):(\d{2})/);
    if (!match) return timeString;

    const [, year, month, day, hours, minutes] = match;
    return `${parseInt(month)}. ${parseInt(day)}. ${hours === '00' ? '오전' : parseInt(hours) < 12 ? '오전' : '오후'} ${parseInt(hours) > 12 ? parseInt(hours) - 12 : parseInt(hours) === 0 ? 12 : parseInt(hours)}:${minutes}`;
  };

  // 알림 항목 클릭 (드롭다운에서)
  const handleAlertClick = (alert) => {
    // 드롭다운 닫기
    setIsDropdownOpen(false);

    // 고객 디테일 페이지로 이동 (customer_id만 사용)
    navigate(`/tm/customerDetail/${alert.customer_id}`);
  };

  // 신규 분배 알림 항목 클릭
  const handleAssignmentAlertClick = (alert) => {
    setIsAssignmentDropdownOpen(false);
    navigate(`/tm/customerDetail/${alert.customer_id}`);
  };

  // 토스트에서 "확인하러가기" 클릭
  const handleToastConfirm = (toast) => {
    // toasts에서만 제거 (status 변경 안 함, alerts는 유지)
    setToasts((prev) => prev.filter((t) => t.id !== toast.id));

    // 페이지 이동 (customer_id만 사용)
    navigate(`/tm/customerDetail/${toast.customer_id}`);
  };

  // 토스트에서 "취소" 클릭
  const handleToastDismiss = (toast) => {
    // toasts에서만 제거 (status 변경 안 함, alerts는 유지)
    setToasts((prev) => prev.filter((t) => t.id !== toast.id));
  };

  return (
    <>
      <header>
        {modals && (
          <AlertModal
            message={`로그아웃을 진행하시겠습니까?`}
            onConfirm={handleLogout}
            onCancel={() => {
              setModals(false);
            }}
          />
        )}

      {!isLoginPage && setIsSidebarOpen && (
        <button
          className="mobile-menu-btn"
          onClick={() => setIsSidebarOpen(!isSidebarOpen)}
          aria-label="메뉴 열기"
        >
          <FontAwesomeIcon icon={faBars} />
        </button>
      )}

      <div className="logo">
        <span className="gradient-text">Funnel Solution</span>
        <span className="solid-text">Funnel Solution</span>
      </div>

      {!isLoginPage && (
        <div className="profile">
          {(userRole === 3 || userRole === 4) && (
            <>
            {/* 신규 분배 알림 */}
            <div className="notification-container" ref={assignmentDropdownRef}>
              <div
                className={`notification-bell notification-bell-assignment ${assignmentAlerts.length > 0 ? 'has-alerts' : ''}`}
                onClick={() => setIsAssignmentDropdownOpen(!isAssignmentDropdownOpen)}
                title="신규 분배 알림"
              >
                <FontAwesomeIcon icon={faBell} />
                {assignmentAlerts.length > 0 && (
                  <span className="notification-badge">{assignmentAlerts.length}</span>
                )}
              </div>

              {isAssignmentDropdownOpen && (
                <div className="notification-dropdown">
                  {assignmentAlerts.length > 0 ? (
                    <div className="notification-list">
                      {assignmentAlerts.map((alert, idx) => (
                        <div
                          key={idx}
                          className="notification-item"
                        >
                          <div className="notification-grid">
                            <div
                              className="notification-hospital"
                              title={(() => {
                                const hospitalName = alert.hospital_name;
                                return hospitalName?.public_name || hospitalName?.name || "병원명 없음";
                              })()}
                            >
                              {(() => {
                                const hospitalName = alert.hospital_name;
                                return hospitalName?.public_name || hospitalName?.name || "병원명 없음";
                              })()}
                            </div>
                            <div
                              className="notification-name"
                              title={alert.name || '이름 없음'}
                            >
                              {alert.name || '이름 없음'}
                            </div>
                            <div
                              className="notification-phone"
                              title={alert.phone || '-'}
                            >
                              {alert.phone || '-'}
                            </div>
                            <button
                              className="notification-goto-btn"
                              onClick={() => handleAssignmentAlertClick(alert)}
                            >
                              바로가기
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <div className="notification-empty">알림이 없습니다.</div>
                  )}
                </div>
              )}
            </div>

            {/* 재통화 알림 */}
            <div className="notification-container" ref={dropdownRef}>
            <div
              className={`notification-bell ${alerts.length > 0 ? 'has-alerts' : ''}`}
              onClick={() => setIsDropdownOpen(!isDropdownOpen)}
              title="재통화 알림"
            >
              <FontAwesomeIcon icon={faBell} />
              <span className="notification-clock-icon">
                <FontAwesomeIcon icon={faHourglassEnd} />
              </span>
              {alerts.length > 0 && (
                <span className="notification-badge">{alerts.length}</span>
              )}
            </div>

            {isDropdownOpen && (
              <div className="notification-dropdown">
                {alerts.length > 0 ? (
                  <div className="notification-list">
                    {alerts.map((alert, idx) => (
                      <div
                        key={idx}
                        className="notification-item"
                      >
                        <div className="notification-grid">
                          <div
                            className="notification-hospital"
                            title={(() => {
                              const hospitalName = alert.hospital_name;
                              return hospitalName?.public_name || hospitalName?.name || "병원명 없음";
                            })()}
                          >
                            {(() => {
                              const hospitalName = alert.hospital_name;
                              return hospitalName?.public_name || hospitalName?.name || "병원명 없음";
                            })()}
                          </div>
                          <div
                            className="notification-name"
                            title={alert.name || alert.reserver_name || '이름 없음'}
                          >
                            {alert.name || alert.reserver_name || '이름 없음'}
                          </div>
                          <div
                            className="notification-phone"
                            title={alert.phone || alert.reserver_phone || '-'}
                          >
                            {alert.phone || alert.reserver_phone || '-'}
                          </div>
                          <div className="notification-time">
                            {formatTime(alert.follow_up_time)}
                          </div>
                          <button
                            className="notification-goto-btn"
                            onClick={() => handleAlertClick(alert)}
                          >
                            바로가기
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="notification-empty">알림이 없습니다.</div>
                )}
              </div>
            )}
          </div>
          </>
          )}

          <div
            className="sign_out"
            onClick={(e) => {
              e.preventDefault();
              setModals(true);
            }}
          >
            <img src="/images/header/sign-out.png" alt="로그아웃" />
          </div>
          <div className="user-id">
            <span style={{ backgroundColor: userColor }}>
              <div>{displayUserId}</div>
            </span>
            <p>{userName}</p>
          </div>
        </div>
      )}
      </header>

      {/* 토스트 메시지 */}
      <div className="toast-container">
        {toasts.map((toast) => (
          <div key={toast.id} className="toast-message">
            <div className="toast-icon">🔔</div>
            <div className="toast-content">
              <div className="toast-title">재통화 알림 {formatTime(toast.follow_up_time)}</div>
              <div className="toast-grid">
                <div className="toast-label">병원</div>
                <div className="toast-value">
                  {(() => {
                    const hospitalName = toast.hospital_name;
                    return hospitalName?.public_name || hospitalName?.name || "병원명 없음";
                  })()}
                </div>

                <div className="toast-label-row">
                  <div className="toast-item">
                    <span className="label">이름</span>
                    <span className="value">{toast.name || toast.reserver_name || '이름 없음'}</span>
                  </div>
                  <div className="toast-item">
                    <span className="label">연락처</span>
                    <span className="value">{toast.phone || toast.reserver_phone || '-'}</span>
                  </div>
                </div>
              </div>
              <div className="toast-buttons">
                <button
                  className="btn-confirm"
                  onClick={() => handleToastConfirm(toast)}
                >
                  자세히 보기
                </button>
                <button
                  className="btn-cancel"
                  onClick={() => handleToastDismiss(toast)}
                >
                  닫기
                </button>
              </div>
            </div>
          </div>
        ))}
      </div>
    </>
  );
}

export default Header;
