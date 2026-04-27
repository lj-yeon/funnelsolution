import React, { useState, useEffect, useCallback, useMemo } from "react";
import ReactDOM from "react-dom";
import { useNavigate, useParams, useSearchParams } from "react-router-dom";
import axios from "axios";
import "react-datepicker/dist/react-datepicker.css";

import TitleBox from "../../../components/TitleBox";
import TimePicker from "./components/TimePicker";
import OtherCustomerMemos from "./components/OtherCustomerMemos";
import AlertModal from "../../../components/AlertModal";
import { call_history, visit_status, call_count } from "./constants";
import { getInitialLoginUser } from "../../../utils/loginauth";
import "./index.css";

// 콜메모 파싱 함수: DB의 텍스트를 JSON 객체로 변환
const parseCallMemo = (callMemoFromDB, callCount, callMemoUpdatedAt) => {
  // 기존 텍스트 형태의 메모가 있으면 읽기용으로만 표시 (DB 저장 안함)
  if (!callMemoFromDB) return {};

  try {
    // JSON 형태로 저장된 경우
    const parsed = JSON.parse(callMemoFromDB);
    return parsed;
  } catch {
    // 기존 텍스트 형태인 경우: 현재 콜차수에 할당 (읽기 전용)
    // callMemoUpdatedAt을 created_at으로 사용하여 원본 작성 시간 보존
    if (callMemoFromDB.trim()) {
      const displayCallCount = callCount || 1; // call_count가 null이면 1차로 표시
      return {
        [displayCallCount]: {
          memo: callMemoFromDB,
          created_at: callMemoUpdatedAt || null,
          created_by: null
        }
      };
    }
    return {};
  }
};

// 날짜 포맷 함수
const formatDateTime = (dateString) => {
  if (!dateString) return '';
  try {
    const date = new Date(dateString);
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const day = String(date.getDate()).padStart(2, '0');
    const hours = String(date.getHours()).padStart(2, '0');
    const minutes = String(date.getMinutes()).padStart(2, '0');
    return `${year}.${month}.${day} ${hours}:${minutes}`;
  } catch {
    return dateString;
  }
};

const getYouTubeEmbedUrl = (url) => {
  const shortMatch = url.match(/youtu\.be\/([^?&]+)/)
  if (shortMatch) return `https://www.youtube.com/embed/${shortMatch[1]}`
  const longMatch = url.match(/[?&]v=([^?&]+)/)
  if (longMatch) return `https://www.youtube.com/embed/${longMatch[1]}`
  return null
}

const isVideoUrl = (url) => /\.(mp4|mov|webm|avi|mkv)(\?|$)/i.test(url);

const PreviewModal = React.memo(({ adNumber, sourceLink, onClose }) => {
  const [mediaSrc, setMediaSrc] = React.useState(null);
  const [mediaFailed, setMediaFailed] = React.useState(false);
  const [landingIdx, setLandingIdx] = React.useState(0);

  const landingAttempts = adNumber && adNumber.startsWith('A')
    ? ['1-1-9.jpg','1-1-9.png','1-1-9.gif','1-1-8.jpg','1-1-8.png','1-1-8.gif','1-1-7.jpg','1-1-7.png','1-1-7.gif','1-1-6.jpg','1-1-6.png','1-1-6.gif','1-1-5.jpg','1-1-5.png','1-1-5.gif','1-1-4.jpg','1-1-4.png','1-1-4.gif','1-1-3.jpg','1-1-3.png','1-1-3.gif','1-1-2.jpg','1-1-2.png','1-1-2.gif','1-1-1.jpg','1-1-1.png','1-1-1.gif','1-1.jpg','1-1.png','1-1.gif'].map(f => `https://smilevent-assets.s3.ap-northeast-2.amazonaws.com/landing-studio/${adNumber}/${f}`)
    : [];

  React.useEffect(() => {
    if (!sourceLink) return;
    setMediaSrc(null);
    setMediaFailed(false);
    if (!sourceLink.includes('amazonaws.com')) { setMediaSrc(sourceLink); return; }
    const token = localStorage.getItem('token');
    fetch(`/api/urlCode/presigned?url=${encodeURIComponent(sourceLink)}`, {
      headers: { Authorization: `Bearer ${token}` },
    })
      .then(r => r.json())
      .then(data => { if (data.success) setMediaSrc(data.data.presignedUrl); else setMediaFailed(true); })
      .catch(() => setMediaFailed(true));
  }, [sourceLink]);

  return ReactDOM.createPortal(
    <div
      style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.5)', zIndex: 99999, display: 'flex', alignItems: 'center', justifyContent: 'center' }}
      onClick={onClose}
    >
      <div
        style={{ background: '#fff', borderRadius: '12px', padding: '24px', display: 'flex', gap: '16px', maxWidth: '90vw', maxHeight: '90vh', overflow: 'auto', position: 'relative' }}
        onClick={e => e.stopPropagation()}
      >
        <button
          onClick={onClose}
          style={{ position: 'absolute', top: '8px', right: '12px', background: 'none', border: 'none', fontSize: '20px', cursor: 'pointer', color: '#6b7280' }}
        >✕</button>

        {/* 랜딩 이미지 */}
        {landingAttempts.length > 0 && landingIdx < landingAttempts.length && (
          <div style={{ textAlign: 'center' }}>
            <div style={{ fontSize: '12px', color: '#6b7280', marginBottom: '8px' }}>랜딩 이미지</div>
            <img
              src={landingAttempts[landingIdx]}
              onError={() => setLandingIdx(prev => prev + 1)}
              alt="랜딩"
              style={{ maxWidth: '300px', maxHeight: '70vh', height: 'auto', display: 'block', borderRadius: '8px' }}
            />
          </div>
        )}

        {/* 시안 */}
        {sourceLink && (
          <div style={{ textAlign: 'center' }}>
            <div style={{ fontSize: '12px', color: '#6b7280', marginBottom: '8px' }}>시안</div>
            {mediaFailed ? (
              <a href={sourceLink} target="_blank" rel="noreferrer" style={{ fontSize: '12px', color: '#2563eb', wordBreak: 'break-all' }}>{sourceLink}</a>
            ) : mediaSrc ? (
              getYouTubeEmbedUrl(sourceLink) ? (
                <iframe
                  src={getYouTubeEmbedUrl(sourceLink)}
                  style={{ width: '400px', height: '225px', borderRadius: '8px', border: 'none' }}
                  allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                  allowFullScreen
                  title="시안 영상"
                />
              ) : isVideoUrl(sourceLink) ? (
                <video src={mediaSrc} style={{ maxWidth: '400px', maxHeight: '70vh', height: 'auto', display: 'block', borderRadius: '8px' }} controls muted autoPlay loop playsInline />
              ) : (
                <img src={mediaSrc} onError={() => setMediaFailed(true)} alt="시안" style={{ maxWidth: '400px', maxHeight: '70vh', height: 'auto', display: 'block', borderRadius: '8px' }} />
              )
            ) : (
              <div style={{ width: '200px', height: '150px', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '12px', color: '#9ca3af', border: '1px solid #e5e7eb', borderRadius: '8px' }}>로딩 중...</div>
            )}
          </div>
        )}

        {!adNumber && !sourceLink && (
          <div style={{ fontSize: '14px', color: '#6b7280', padding: '40px' }}>미리보기 없음</div>
        )}
      </div>
    </div>,
    document.body
  );
});

const CustomerDetail = () => {
  // 토큰에서 사용자 정보 가져오기
  const [loginUser, setLoginUser] = useState(null);

  useEffect(() => {
    const userInfo = getInitialLoginUser();
    setLoginUser(userInfo);
  }, []);

  // State 관리
  const [isChecked, setIsChecked] = useState({
    reserver_name: false,
    reserver_phone: false,
  });

  const [isTimePickerVisible, setIsTimePickerVisible] = useState({
    reservation_date: false,
    payment_date: false,
    follow_up_time: false,
  });

  const [modals, setModals] = useState({});
  const [customer_data, setCustomer_data] = useState({});
  const [tm_data, setTm_data] = useState({
    id: null,
    call_history: null,
    call_count: null,
    reservation_date: null,
    reserver_name: null,
    reserver_phone: null,
    payment_date: null,
    visit_status: null,
    event_memo: null,
    call_memo: null,
    follow_up_time: null,
    total_payment: null,
    consultation_fee: null,
    notification_id: null,
  });
  const [initialTmData, setInitialTmData] = useState({});
  const [other_customers_with_tm_memos, setOther_customers_with_tm_memos] = useState(
    []
  );
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [openIndexes, setOpenIndexes] = useState({});
  const [toastPosition, setToastPosition] = useState({ x: 0, y: 0 });

  // 콜메모 관련 상태 추가
  const [callMemos, setCallMemos] = useState({}); // 전체 메모 데이터
  const [currentMemoText, setCurrentMemoText] = useState(''); // 현재 차수 입력 텍스트
  const [autoCallCount, setAutoCallCount] = useState(1); // 자동 콜차수
  const [unsavedMemoIds, setUnsavedMemoIds] = useState(new Set()); // 저장되지 않은 메모 ID 추적

  const [showPreviewModal, setShowPreviewModal] = useState(false);

  const navigate = useNavigate();
  const { customer_id } = useParams();
  const [searchParams] = useSearchParams();

  // Event handlers (메모이제이션 적용)
  const handleOpenTimePicker = useCallback((field) => {
    setIsTimePickerVisible((prev) => ({
      ...prev,
      [field]: !prev[field],
    }));
  }, []);

  // 유틸리티 함수들 (의존성 순서대로 배치)
  const getDateFromString = useCallback((dateString) => {
    if (!dateString || typeof dateString !== "string") return "";
    if (dateString.includes("T")) {
      return dateString.split("T")[0];
    }
    return dateString;
  }, []);

  const getTimeFromDate = useCallback((date) => {
    if (!date || typeof date !== "string" || !date.includes("T")) {
      return "00:00";
    }

    const timePart = date.split("T")[1]?.split(":");

    if (!timePart || timePart.length < 2) {
      return "00:00";
    }

    return `${timePart[0]}:${timePart[1]}`;
  }, []);

  const formatTimeWithAMPM = useCallback((timeString) => {
    if (!timeString || !timeString.includes(":")) return "N/A";

    const [hour, minute] = timeString.split(":").map(Number);
    const period = hour < 12 ? "AM" : "PM";

    return `${timeString} ${period}`;
  }, []);

  const handleClickOutside = useCallback((e) => {
    if (!e.target.closest(".timepickerBox")) {
      setIsTimePickerVisible({
        reservation_date: false,
        payment_date: false,
        follow_up_time: false,
      });
    }
  }, []);

  const handleDateTimeChange = useCallback(
    (field, newTime) => {
      if (!tm_data[field]) return;

      let currentDateStr = tm_data[field];

      if (!currentDateStr.includes("T")) return;

      const [datePart] = currentDateStr.split("T");
      let newTimeFormatted = "00:00";

      if (typeof newTime === "string" && newTime.includes(":")) {
        newTimeFormatted = newTime;
      }

      const updatedISODate = `${datePart}T${newTimeFormatted}:00.000Z`;

      if (tm_data[field] !== updatedISODate) {
        setTm_data((prevData) => ({
          ...prevData,
          [field]: updatedISODate,
        }));
      }
    },
    [tm_data]
  );

  // 성능 최적화: 핸들러 함수들을 분리하여 메모이제이션
  const handlePaymentFieldChange = useCallback((field, value) => {
    const cleanedValue = value.replace(/,/g, "");
    // 빈 값이면 null로 설정
    const finalValue = cleanedValue.trim() === "" ? null : cleanedValue;
    setTm_data((prevTm_data) => ({
      ...prevTm_data,
      [field]: finalValue,
    }));
  }, []);

  const handleCallHistoryChange = useCallback((value) => {
    if (value === "예약") {
      setModals((prev) => ({ ...prev, reservationConfirm: true }));
      return;
    }

    setTm_data((prevTm_data) => ({
      ...prevTm_data,
      call_history: prevTm_data.call_history === value ? null : value,
    }));
  }, []);

  // 콜메모 핸들러 함수들
  const canAddMemoToCall = useCallback((callNum, memosArray, user) => {
    if (!user) return false;

    // 이미 작성 중인 메모가 있으면 추가 불가
    const hasNewMemo = memosArray.some(m => m.isNew);
    if (hasNewMemo) return false;

    // 권한 1,2,3: 항상 추가 가능
    if ([1, 2, 3].includes(user.role)) {
      return true;
    }

    // 권한 4 이상: 본인이 작성한 차수에만 추가 가능
    // created_by_id가 있으면 user_id로 비교, 없으면 이름(created_by)으로 비교
    const hasOwnMemo = memosArray.some(m => {
      if (m.created_by_id) {
        return m.created_by_id === user.user_id;
      }
      // created_by_id가 없으면 이름으로 비교 (기존 데이터 호환)
      return m.created_by === user.name;
    });
    return hasOwnMemo;
  }, []);

  const handleAddCallMemo = useCallback((callNum) => {
    if (!loginUser) return;

    setCallMemos(prev => {
      const updated = { ...prev };
      if (!updated[callNum]) {
        updated[callNum] = [];
      }
      const memosArray = Array.isArray(updated[callNum]) ? updated[callNum] : [updated[callNum]];

      const newMemo = {
        id: crypto.randomUUID(),
        memo: '',
        created_by: loginUser.name,
        created_by_id: loginUser.user_id,
        isNew: true
      };

      updated[callNum] = [newMemo, ...memosArray];
      setUnsavedMemoIds(prev => new Set([...prev, newMemo.id]));
      return updated;
    });
  }, [loginUser]);

  const handleNewMemoChange = useCallback((callNum, memoId, value) => {
    setCallMemos(prev => {
      const updated = { ...prev };
      const memosArray = Array.isArray(updated[callNum]) ? updated[callNum] : [updated[callNum]];
      const memoIndex = memosArray.findIndex(m => m.id === memoId);

      if (memoIndex !== -1) {
        const newArray = [...memosArray];
        newArray[memoIndex] = {
          ...newArray[memoIndex],
          memo: value
        };
        updated[callNum] = newArray;
      }

      return updated;
    });
  }, []);

  const handleSaveMemo = useCallback((callNum, memoId) => {
    setCallMemos(prev => {
      const updated = { ...prev };
      const memosArray = Array.isArray(updated[callNum]) ? updated[callNum] : [updated[callNum]];
      const memoIndex = memosArray.findIndex(m => m.id === memoId);

      if (memoIndex !== -1) {
        const newArray = [...memosArray];
        newArray[memoIndex] = {
          ...newArray[memoIndex],
          isNew: false,
          created_at: null  // 개별 저장 시 null, 최종 저장 시 timestamp 설정
        };
        updated[callNum] = newArray;
      }

      return updated;
    });

    setUnsavedMemoIds(prev => {
      const newSet = new Set(prev);
      newSet.delete(memoId);
      return newSet;
    });
  }, []);

  const handleDeleteMemo = useCallback((callNum, memoId) => {
    setCallMemos(prev => {
      const updated = { ...prev };
      const memosArray = Array.isArray(updated[callNum]) ? updated[callNum] : [updated[callNum]];
      const filtered = memosArray.filter(m => m.id !== memoId);

      if (filtered.length === 0) {
        delete updated[callNum];
      } else {
        updated[callNum] = filtered;
      }

      return updated;
    });

    setUnsavedMemoIds(prev => {
      const newSet = new Set(prev);
      newSet.delete(memoId);
      return newSet;
    });
  }, []);

  const handleToggleFieldChange = useCallback((field, value) => {
    setTm_data((prevTm_data) => ({
      ...prevTm_data,
      [field]: prevTm_data[field] === value ? null : value,
    }));
  }, []);

  const handleDateFieldChange = useCallback(
    (field, value) => {
      // 빈 값이면 null로 설정
      if (!value) {
        setTm_data((prevTm_data) => ({
          ...prevTm_data,
          [field]: null,
        }));
        return;
      }

      const currentDate = tm_data[field] ? tm_data[field].split("T")[0] : null;
      const newValueDate = value.split("T")[0];

      if (currentDate && currentDate === newValueDate) {
        // 같은 날짜 클릭 시 null로 설정
        setTm_data((prevTm_data) => ({
          ...prevTm_data,
          [field]: null,
        }));
      } else {
        const existingTime = tm_data[field]
          ? getTimeFromDate(tm_data[field])
          : "00:00";
        // Z 제거 - 로컬 시간으로 저장
        const updatedISODate = `${newValueDate}T${existingTime}:00`;

        setTm_data((prevTm_data) => ({
          ...prevTm_data,
          [field]: updatedISODate,
        }));
      }
    },
    [tm_data, getTimeFromDate]
  );

  const handleTmDataChange = useCallback(
    (field, value) => {
      switch (field) {
        case "total_payment":
        case "consultation_fee":
          handlePaymentFieldChange(field, value);
          break;

        case "call_history":
          handleCallHistoryChange(value);
          break;

        case "call_count":
        case "visit_status":
          handleToggleFieldChange(field, value);
          break;

        case "reservation_date":
        case "follow_up_time":
          handleDateFieldChange(field, value);
          break;

        case "payment_date":
          let newVal = value;
          if (!value || value === "null") {
            newVal = null;
          }
          setTm_data((prevTm_data) => ({
            ...prevTm_data,
            [field]: newVal,
          }));
          break;

        case "reserver_name":
          setTm_data((prevTm_data) => ({
            ...prevTm_data,
            [field]: value,
          }));
          // 값이 신청자 이름과 다르면 체크박스 해제
          if (value !== customer_data.name) {
            setIsChecked((prev) => ({ ...prev, reserver_name: false }));
          }
          break;

        case "reserver_phone":
          setTm_data((prevTm_data) => ({
            ...prevTm_data,
            [field]: value,
          }));
          // 값이 신청자 번호와 다르면 체크박스 해제
          if (value !== customer_data.phone) {
            setIsChecked((prev) => ({ ...prev, reserver_phone: false }));
          }
          break;

        default:
          setTm_data((prevTm_data) => ({
            ...prevTm_data,
            [field]: value,
          }));
          break;
      }
    },
    [
      handlePaymentFieldChange,
      handleCallHistoryChange,
      handleToggleFieldChange,
      handleDateFieldChange,
      customer_data,
    ]
  );

  const handleCloseModal = useCallback((key) => {
    setModals((prev) => ({ ...prev, [key]: false }));
  }, []);

  const toggleChecked = useCallback((field) => {
    setIsChecked((prev) => {
      const newChecked = !prev[field];

      // 체크박스를 체크할 때 신청자 정보를 tm_data에 복사
      if (newChecked) {
        if (field === 'reserver_name') {
          setTm_data((prevTm) => ({ ...prevTm, reserver_name: customer_data.name }));
        } else if (field === 'reserver_phone') {
          setTm_data((prevTm) => ({ ...prevTm, reserver_phone: customer_data.phone }));
        }
      }

      return { ...prev, [field]: newChecked };
    });
  }, [customer_data]);

  const toggleMemo = useCallback((key) => {
    setOpenIndexes((prev) => ({
      ...prev,
      [key]: !prev[key],
    }));
  }, []);


  // 클립보드 복사 함수
  const copyToClipboard = useCallback(async (text, fieldName, event) => {
    try {
      await navigator.clipboard.writeText(text);
      // 마우스 위치 저장
      setToastPosition({ x: event.clientX, y: event.clientY });
      // 성공 알림을 위한 임시 모달 표시
      setModals((prev) => ({ ...prev, copySuccess: fieldName }));
      // 1초 후 자동으로 모달 닫기
      setTimeout(() => {
        setModals((prev) => ({ ...prev, copySuccess: null }));
      }, 1000);
    } catch (err) {
      console.error('클립보드 복사 실패:', err);
      alert('복사에 실패했습니다.');
    }
  }, []);

  // Functions (순수 함수들 메모이제이션)

  const fetchCustomerData = useCallback(async () => {
    setError(null);
    try {
      setLoading(true);
      const response = await axios.get(`/api/tm/customer-detail/${customer_id}`);

      if (response.data.success) {
        const responseData = response.data.data || response.data;

        setCustomer_data(responseData);
        const loadedTmData = responseData?.tm_data?.[0] || {};

        // URL 파라미터에서 notification_id 가져오기
        const notificationId = searchParams.get('notification_id');


        // notification_id 추가
        const tmDataWithNotification = {
          ...loadedTmData,
          notification_id: notificationId ? parseInt(notificationId) : null
        };

        setTm_data(tmDataWithNotification);
        setInitialTmData(tmDataWithNotification);
        setOther_customers_with_tm_memos(
          responseData?.other_customers_with_tm_memos || []
        );
      } else {
        setError(response.data.msg || "데이터를 가져오지 못했습니다.");
      }
    } catch (err) {
      const errorMessage =
        err.response?.data?.msg || "데이터를 가져오지 못했습니다.";
      setError(errorMessage);
    } finally {
      setLoading(false);
    }
  }, [customer_id, searchParams]);

  const hasChanges = useCallback(() => {
    // 현재 콜차수 메모 입력이 있는지 체크
    if (currentMemoText.trim()) {
      return true;
    }

    // callMemos 변경 감지
    const initialCallMemos = initialTmData.call_memo ?
      JSON.stringify(parseCallMemo(initialTmData.call_memo, initialTmData.call_count, initialTmData.call_memo_updated_at)) :
      '{}';

    const currentCallMemos = JSON.stringify(callMemos);

    if (initialCallMemos !== currentCallMemos) {
      return true;
    }

    const currentData = { ...tm_data };
    if (isChecked.reserver_name) {
      currentData.reserver_name = customer_data.name;
    }
    if (isChecked.reserver_phone) {
      currentData.reserver_phone = customer_data.phone;
    }

    const fields = [
      'call_history', 'call_count', 'reservation_date',
      'reserver_name', 'reserver_phone', 'payment_date',
      'visit_status', 'event_memo', 'call_memo',
      'follow_up_time', 'total_payment', 'consultation_fee'
    ];

    for (const field of fields) {
      const current = currentData[field];
      const initial = initialTmData[field];

      const normalizedCurrent = current || null;
      const normalizedInitial = initial || null;

      if (normalizedCurrent !== normalizedInitial) {
        return true;
      }
    }

    return false;
  }, [tm_data, initialTmData, isChecked, customer_data, currentMemoText, callMemos]);

  const updateCustomerData = useCallback(async () => {

    const updated_tm_data = { ...tm_data };

    if (isChecked.reserver_name) {
      updated_tm_data.reserver_name = customer_data.name;
    }

    if (isChecked.reserver_phone) {
      updated_tm_data.reserver_phone = customer_data.phone;
    }

    // 현재 콜차수 메모 저장 (입력된 내용 있을 때)
    let updatedMemos = { ...callMemos };
    let isNewMemoAdded = false;

    // 로컬 시간 생성
    const now = new Date();
    const year = now.getFullYear();
    const month = String(now.getMonth() + 1).padStart(2, '0');
    const day = String(now.getDate()).padStart(2, '0');
    const hours = String(now.getHours()).padStart(2, '0');
    const minutes = String(now.getMinutes()).padStart(2, '0');
    const seconds = String(now.getSeconds()).padStart(2, '0');
    const localDateTime = `${year}-${month}-${day}T${hours}:${minutes}:${seconds}`;

    if (currentMemoText.trim()) {
      updatedMemos[autoCallCount] = [{
        id: crypto.randomUUID(),
        memo: currentMemoText.trim(),
        created_at: localDateTime,
        created_by: loginUser?.name || '사용자',
        created_by_id: loginUser?.user_id || null
      }];
      isNewMemoAdded = true;

      // 콜차수 증가
      updated_tm_data.call_count = autoCallCount;
    }

    // callMemos의 모든 메모를 처리하여 created_at이 null인 메모에 timestamp 추가
    const memosToSave = {};
    Object.entries(updatedMemos).forEach(([key, memos]) => {
      const memosArray = Array.isArray(memos) ? memos : [memos];

      memosToSave[key] = memosArray.map(m => ({
        id: m.id || crypto.randomUUID(),
        memo: m.memo,
        created_at: m.created_at || localDateTime,
        created_by: m.created_by,
        created_by_id: m.created_by_id
      }));
    });

    // callMemos에 변경사항이 있거나 신규 메모가 있으면 저장
    if (Object.keys(memosToSave).length > 0) {
      updated_tm_data.call_memo = JSON.stringify(memosToSave);
    }

    // 신규 콜메모 작성 시에만 call_memo_updated_at 설정
    // 지난 콜메모 추가나 다른 필드만 수정 시에는 업데이트하지 않음
    if (currentMemoText.trim()) {
      updated_tm_data.call_memo_updated_at = localDateTime;
    }

    // total_payment 처리: 콤마 제거 및 빈 값을 null로 변환
    if (updated_tm_data.total_payment) {
      const cleaned = updated_tm_data.total_payment.replace(/,/g, "");
      updated_tm_data.total_payment = cleaned.trim() === "" ? null : cleaned;
    } else if (updated_tm_data.total_payment === "") {
      updated_tm_data.total_payment = null;
    }

    // consultation_fee 처리: 콤마 제거 및 빈 값을 null로 변환
    if (updated_tm_data.consultation_fee) {
      const cleaned = updated_tm_data.consultation_fee.replace(/,/g, "");
      updated_tm_data.consultation_fee = cleaned.trim() === "" ? null : cleaned;
    } else if (updated_tm_data.consultation_fee === "") {
      updated_tm_data.consultation_fee = null;
    }

    try {

      const response = await axios.post(
        `/api/tm/customer-detail/${customer_id}`,
        {
          tm_data: updated_tm_data,
          notification_id: tm_data.notification_id
        }
      );


      if (response.data.success) {
        // 백엔드에서 알림 처리를 담당하므로 프론트엔드에서는 별도 처리 불필요

        // 데이터 다시 불러오기
        await fetchCustomerData();

        // 상태 초기화
        setCurrentMemoText('');


        // 저장 확인 모달 닫기
        handleCloseModal("exitConfirm");

        // 페이지 나가기 전 알림 트리거 (10분 이내 또는 오늘 날짜인 경우 소켓 푸시)
        try {
          await axios.post(`/api/tm/notifications/trigger/${customer_id}`);
        } catch (error) {
        }

        // 이전 페이지로 이동
        navigate(-1);
      } else {
        setError(response.data.msg || "데이터 업데이트에 실패했습니다.");
      }
    } catch (err) {
      const errorMessage =
        err.response?.data?.msg || "데이터 업데이트에 실패했습니다.";
      setError(errorMessage);
    }
  }, [
    tm_data,
    initialTmData,
    isChecked,
    customer_data,
    customer_id,
    navigate,
    fetchCustomerData,
    callMemos,
    loginUser,
    currentMemoText,
    autoCallCount,
  ]);

  // Effects (의존성 배열 최적화)
  useEffect(() => {
    document.addEventListener("click", handleClickOutside);
    return () => {
      document.removeEventListener("click", handleClickOutside);
    };
  }, [handleClickOutside]);

  useEffect(() => {
    if (customer_id) {
      setCustomer_data({});
      fetchCustomerData();
    }
  }, [customer_id, fetchCustomerData]);

  // 예약자 정보가 신청자 정보와 동일한지 체크하여 체크박스 자동 선택
  useEffect(() => {
    if (customer_data && tm_data) {
      const newChecked = {
        reserver_name: tm_data.reserver_name === customer_data.name,
        reserver_phone: tm_data.reserver_phone === customer_data.phone,
      };

      setIsChecked(newChecked);
    }
  }, [customer_data, tm_data.reserver_name, tm_data.reserver_phone]);

  // 콜메모 파싱 및 자동 콜차수 계산
  useEffect(() => {
    if (tm_data.call_memo !== undefined) {

      const parsed = parseCallMemo(
        tm_data.call_memo,
        tm_data.call_count,
        tm_data.call_memo_updated_at
      );

      setCallMemos(parsed);

      // 자동 콜차수 계산: 기존 메모의 최대 차수 + 1
      const existingCounts = Object.keys(parsed).map(Number).filter(n => !isNaN(n));
      const maxCount = existingCounts.length > 0 ? Math.max(...existingCounts) : 0;
      const nextCount = maxCount + 1;


      setAutoCallCount(nextCount);

      // 초기화
      setCurrentMemoText('');
    }
  }, [tm_data.call_memo, tm_data.call_count, tm_data.call_memo_updated_at]);

  // 현재 메모 상태 모니터링
  useEffect(() => {
  }, [currentMemoText, autoCallCount, callMemos]);

  // Render helpers (메모이제이션으로 성능 최적화)
  const all_call_memos = useMemo(
    () =>
      other_customers_with_tm_memos.flatMap((customer) =>
        customer.tm_memos
          .filter((m) => m.call_memo?.trim())
          .map((m) => ({
            memo: m.call_memo,
            date: customer.customer_date,
            name: customer.customer_name,
            matchType: customer.matchType,
          }))
      ),
    [other_customers_with_tm_memos]
  );

  const all_event_memos = useMemo(
    () =>
      other_customers_with_tm_memos.flatMap((customer) =>
        customer.tm_memos
          .filter((m) => m.event_memo?.trim())
          .map((m) => ({
            memo: m.event_memo,
            date: customer.customer_date,
            name: customer.customer_name,
            matchType: customer.matchType,
          }))
      ),
    [other_customers_with_tm_memos]
  );



  return (
    <div className="customerDetail-container container-flex">
      <div className="container-left">
        <TitleBox mainmenu="환자별 디테일 페이지" submenu="담당자용" />

        {customer_data && Object.keys(customer_data).length > 0 ? (
          <div className="customer-data">
            <div className="input-box">
              <div>
                <label>신청일</label>
                <input
                  style={{ cursor: "pointer" }}
                  value={
                    customer_data.date
                      ? customer_data.date.split('T')[0]
                      : "N/A"
                  }
                  onClick={(e) => copyToClipboard(
                    customer_data.date ? customer_data.date.split('T')[0] : "N/A",
                    '신청일',
                    e
                  )}
                  readOnly
                  title="클릭하여 복사"
                />
              </div>
              <div>
                <label>병원명</label>
                <input
                  style={{ cursor: "pointer" }}
                  value={customer_data.hospital_name}
                  onClick={(e) => copyToClipboard(customer_data.hospital_name, '병원명', e)}
                  readOnly
                  title="클릭하여 복사"
                />
              </div>
              <div style={{ position: 'relative' }}>
                <label>광고제목</label>
                <div style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
                  <input
                    style={{ cursor: "pointer", flex: 1 }}
                    value={customer_data.ad_title || ''}
                    onClick={(e) => copyToClipboard(customer_data.ad_title, '광고제목', e)}
                    readOnly
                    title="클릭하여 복사"
                  />
                  {(customer_data.ad_number || customer_data.source_link) && (
                    <button
                      onClick={() => setShowPreviewModal(true)}
                      style={{ background: 'none', border: 'none', cursor: 'pointer', color: '#6b7280', padding: '2px 4px', display: 'flex', alignItems: 'center', flexShrink: 0 }}
                      title="미리보기"
                    >
                      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                        <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/>
                        <circle cx="12" cy="12" r="3"/>
                      </svg>
                    </button>
                  )}
                </div>
                {showPreviewModal && (
                  <PreviewModal
                    adNumber={customer_data.ad_number}
                    sourceLink={customer_data.source_link}
                    onClose={() => setShowPreviewModal(false)}
                  />
                )}
              </div>
              <div>
                <label>매체</label>
                <input
                  style={{ cursor: "pointer" }}
                  value={customer_data.advertising_company_name}
                  onClick={(e) => copyToClipboard(customer_data.advertising_company_name, '매체', e)}
                  readOnly
                  title="클릭하여 복사"
                />
              </div>
              <div>
                <label>이벤트명</label>
                <input
                  style={{ cursor: "pointer" }}
                  value={customer_data.event_name}
                  onClick={(e) => copyToClipboard(customer_data.event_name, '이벤트명', e)}
                  readOnly
                  title="클릭하여 복사"
                />
              </div>
              <div>
                <label>설문</label>
                <input
                  style={{ cursor: "default" }}
                  value={customer_data.customer_option}
                />
              </div>
            </div>
            <div className="input-box">
              <div>
                <label>신청자 이름</label>
                <input
                  style={{ cursor: "pointer" }}
                  value={customer_data.name}
                  onClick={(e) => copyToClipboard(customer_data.name, '이름', e)}
                  readOnly
                  title="클릭하여 복사"
                />
              </div>
              <div>
                <label>전화번호</label>
                <input
                  style={{ cursor: "pointer" }}
                  value={customer_data.phone}
                  onClick={(e) => copyToClipboard(customer_data.phone, '전화번호', e)}
                  readOnly
                  title="클릭하여 복사"
                />
              </div>
              <div>
                <label>예약자 이름</label>
                <input
                  value={tm_data.reserver_name || ""}
                  className={isChecked.reserver_name ? "" : "unchecked"}
                  onChange={(e) =>
                    handleTmDataChange("reserver_name", e.target.value)
                  }
                />
                <div className="same-name-checkbox">
                  <label htmlFor="same_name_checkbox">신청자와 동일</label>
                  <input
                    id="same_name_checkbox"
                    type="checkbox"
                    checked={isChecked.reserver_name}
                    onChange={() => toggleChecked("reserver_name")}
                  />
                </div>
              </div>
              <div>
                <label>예약자 번호</label>
                <input
                  className={isChecked.reserver_phone ? "" : "unchecked"}
                  value={tm_data.reserver_phone || ""}
                  onChange={(e) => {
                    const numericValue = e.target.value.replace(/[^0-9]/g, "");
                    handleTmDataChange("reserver_phone", numericValue);
                  }}
                />
                <div className="same-name-checkbox">
                  <label htmlFor="same_phone_checkbox">신청자와 동일</label>
                  <input
                    id="same_phone_checkbox"
                    type="checkbox"
                    checked={isChecked.reserver_phone}
                    onChange={() => toggleChecked("reserver_phone")}
                  />
                </div>
              </div>
            </div>
            <div className="call-history">
              <label>콜 내역</label>
              <div className="btns">
                {call_history.map((option, index) => {
                  const selected = tm_data.call_history;

                  let isDisabled = false;

                  if (selected === "예약") {
                    isDisabled = option !== "예약" && option !== "재예약";
                  } else if (selected === "재예약") {
                    isDisabled = true;
                  }

                  const isChecked = selected === option;

                  return (
                    <button
                      key={index}
                      value={option}
                      className={
                        isChecked ? "check" : isDisabled ? "disabled-style" : ""
                      }
                      onClick={() => handleCallHistoryChange(option)}
                      disabled={isDisabled}
                    >
                      {option}
                    </button>
                  );
                })}
              </div>
              {modals.reservationConfirm && (
                <AlertModal
                  message={
                    <>
                      콜내역에서 예약을 선택한 경우 수정이 불가능합니다.
                      <br />
                      계속 진행하시겠습니까?
                    </>
                  }
                  onConfirm={() => {
                    handleCloseModal("reservationConfirm");
                    setTm_data((prev) => ({ ...prev, call_history: "예약" }));
                  }}
                  onCancel={() => handleCloseModal("reservationConfirm")}
                />
              )}
            </div>

            <div className="reservation-box">
              <div className="date-box">
                <label>재통화날짜</label>
                <button className="date-btn">
                  날짜선택
                  <input
                    type="date"
                    value={
                      tm_data.follow_up_time
                        ? getDateFromString(tm_data.follow_up_time)
                        : ""
                    }
                    onChange={(e) =>
                      handleDateFieldChange(
                        "follow_up_time",
                        e.target.value
                      )
                    }
                  />
                </button>
                <div
                  className="timepicker-box"
                  onClick={(e) => {
                    e.preventDefault();
                    e.stopPropagation();
                    handleOpenTimePicker("follow_up_time");
                  }}
                  style={{ cursor: 'pointer' }}
                >
                  <p>
                    {tm_data.follow_up_time &&
                      getDateFromString(tm_data.follow_up_time)}
                    {` `}
                    {tm_data.follow_up_time
                      ? formatTimeWithAMPM(
                          getTimeFromDate(tm_data.follow_up_time)
                        )
                      : "날짜를 선택하세요."}
                  </p>

                  {isTimePickerVisible["follow_up_time"] && (
                    <TimePicker
                      currentTime={getTimeFromDate(tm_data.follow_up_time)}
                      field="follow_up_time"
                      onTimeChange={handleDateTimeChange}
                    />
                  )}
                </div>
              </div>
            </div>

            <div className="visit-status">
              <label>방문 상태</label>
              <div className="btns">
                {visit_status.map((option) => (
                  <button
                    key={option}
                    value={option}
                    className={tm_data.visit_status === option ? "check" : ""}
                    onClick={() =>
                      handleToggleFieldChange("visit_status", option)
                    }
                  >
                    {option}
                  </button>
                ))}
              </div>
            </div>

            <div className="memo-box">
              {/* 콜메모 섹션 */}
              <div className="call-memo-section">
                <label>콜메모</label>
                <div className="memo-content">
                  {/* 현재 차수 메모 입력란 */}
                  <textarea
                    placeholder={`${autoCallCount}차 콜 내용을 입력하세요.`}
                    value={currentMemoText}
                    onChange={(e) => {
                      const newValue = e.target.value;
                      setCurrentMemoText(newValue);
                    }}
                    className="current-memo-textarea"
                  />
                </div>
              </div>

              {/* 지난 콜메모 섹션 */}
              {Object.keys(callMemos).length > 0 && (
                <div className="call-memo-section">
                  <label>지난 콜메모</label>
                  <div className="memo-content">
                    <div className="previous-memos-table-container">
                      <table className="previous-memos-table">
                        <thead>
                          <tr>
                            <th>진행차수</th>
                            <th>콜진행일시</th>
                            <th>담당자</th>
                            <th>콜메모</th>
                            <th>작업</th>
                          </tr>
                        </thead>
                        <tbody>
                          {Object.keys(callMemos)
                            .map(Number)
                            .sort((a, b) => b - a)
                            .map((callNum) => {
                              const memos = callMemos[callNum];
                              const memosArray = Array.isArray(memos) ? memos : [memos];

                              // Separate memos into 3 groups
                              const newMemos = memosArray.filter(m => m.isNew);
                              const savedMemosWithTime = memosArray.filter(m => !m.isNew && m.created_at);
                              const savedMemosWithoutTime = memosArray.filter(m => !m.isNew && !m.created_at);

                              // 같은 차수 내에서 최신순 정렬 (내림차순)
                              const sortedSavedMemos = [...savedMemosWithTime].sort((a, b) => {
                                return new Date(b.created_at) - new Date(a.created_at);
                              });

                              let globalIdx = 0;

                              return (
                                <React.Fragment key={`${callNum}-${sortedSavedMemos.length}-${savedMemosWithoutTime.length}-${newMemos.length}`}>
                                  {/* Render new memos - 맨 위 */}
                                  {newMemos.map((memo, idx) => {
                                    const currentIdx = globalIdx++;
                                    return (
                                      <tr key={memo.id || `new-${idx}`}>
                                        <td className="memo-call-number">
                                          {currentIdx === 0 ? `${callNum}차` : '\u00A0'}
                                        </td>
                                        <td className="memo-datetime">&nbsp;</td>
                                        <td className="memo-author">{memo.created_by || '-'}</td>
                                        <td className="memo-content-cell">
                                          <textarea
                                            value={memo.memo}
                                            onChange={(e) => handleNewMemoChange(callNum, memo.id, e.target.value)}
                                            placeholder="메모를 입력하세요..."
                                            className="memo-input-field"
                                            rows={2}
                                          />
                                        </td>
                                        <td className="memo-actions">
                                          <div className="memo-action-buttons">
                                            <button
                                              onClick={() => handleSaveMemo(callNum, memo.id)}
                                              className="btn-save-memo"
                                              type="button"
                                              disabled={!memo.memo.trim()}
                                            >
                                              저장
                                            </button>
                                            <button
                                              onClick={() => handleDeleteMemo(callNum, memo.id)}
                                              className="btn-delete-memo"
                                              type="button"
                                            >
                                              취소
                                            </button>
                                          </div>
                                        </td>
                                      </tr>
                                    );
                                  })}

                                  {/* Render partially saved memos */}
                                  {savedMemosWithoutTime.map((memo, idx) => {
                                    const currentIdx = globalIdx++;
                                    return (
                                      <tr key={memo.id || `partial-${idx}`}>
                                        <td className="memo-call-number">
                                          {currentIdx === 0 ? `${callNum}차` : '\u00A0'}
                                        </td>
                                        <td className="memo-datetime">&nbsp;</td>
                                        <td className="memo-author">{memo.created_by || '-'}</td>
                                        <td className="memo-content-cell">
                                          <div className="memo-text-table">{memo.memo}</div>
                                        </td>
                                        <td className="memo-actions">
                                          {idx === 0 && newMemos.length === 0 && canAddMemoToCall(callNum, memosArray, loginUser) && (
                                            <button
                                              onClick={() => handleAddCallMemo(callNum)}
                                              className="btn-add-table-memo"
                                              type="button"
                                            >
                                              + 추가
                                            </button>
                                          )}
                                          {idx !== 0 && '\u00A0'}
                                        </td>
                                      </tr>
                                    );
                                  })}

                                  {/* Render fully saved memos - 내림차순 */}
                                  {sortedSavedMemos.map((memo, idx) => {
                                    const currentIdx = globalIdx++;
                                    return (
                                      <tr key={memo.id || `saved-${idx}`}>
                                        <td className="memo-call-number">
                                          {currentIdx === 0 ? `${callNum}차` : '\u00A0'}
                                        </td>
                                        <td className="memo-datetime">
                                          {formatDateTime(memo.created_at)}
                                        </td>
                                        <td className="memo-author">{memo.created_by || '-'}</td>
                                        <td className="memo-content-cell">
                                          <div className="memo-text-table">{memo.memo}</div>
                                        </td>
                                        <td className="memo-actions">
                                          {idx === 0 && savedMemosWithoutTime.length === 0 && newMemos.length === 0 && canAddMemoToCall(callNum, memosArray, loginUser) && (
                                            <button
                                              onClick={() => handleAddCallMemo(callNum)}
                                              className="btn-add-table-memo"
                                              type="button"
                                            >
                                              + 추가
                                            </button>
                                          )}
                                          {idx !== 0 && '\u00A0'}
                                        </td>
                                      </tr>
                                    );
                                  })}
                                </React.Fragment>
                              );
                            })}
                        </tbody>
                      </table>
                    </div>
                  </div>
                </div>
              )}
            </div>
          </div>
        ) : (
          <div style={{ textAlign: "center", padding: "50px" }}>
            고객 데이터가 없습니다.
          </div>
        )}
      </div>
      <div className="container-right">
        <div className="tm-data">
          <input className="manager" value={tm_data.user_name} disabled />

          <div className="date-box">
            <label>예약날짜</label>
            <button className="date-btn">
              날짜선택
              <input
                type="date"
                value={
                  tm_data.reservation_date
                    ? getDateFromString(tm_data.reservation_date)
                    : ""
                }
                onChange={(e) =>
                  handleDateFieldChange(
                    "reservation_date",
                    e.target.value
                  )
                }
              />
            </button>
            <div
              className="timepicker-box"
              onClick={(e) => {
                e.preventDefault();
                e.stopPropagation();
                handleOpenTimePicker("reservation_date");
              }}
              style={{ cursor: 'pointer'}}
            >
              <p>
                {tm_data.reservation_date &&
                  getDateFromString(tm_data.reservation_date)}
                {` `}
                {tm_data.reservation_date
                  ? formatTimeWithAMPM(getTimeFromDate(tm_data.reservation_date))
                  : "날짜를 선택하세요."}
              </p>

              {isTimePickerVisible["reservation_date"] && (
                <TimePicker
                  currentTime={getTimeFromDate(tm_data.reservation_date)}
                  field="reservation_date"
                  onTimeChange={handleDateTimeChange}
                />
              )}
            </div>
          </div>
          <>
            {loginUser?.role !== 4 && (
              <div className="date-box">
                <label>결제일</label>
                <button className="date-btn">
                  날짜선택{" "}
                  <input
                    type="date"
                    value={
                      tm_data.payment_date
                        ? getDateFromString(tm_data.payment_date)
                        : ""
                    }
                    onChange={(e) =>
                      handleTmDataChange(
                        "payment_date",
                        `${getDateFromString(e.target.value)}`
                      )
                    }
                  />
                </button>
                <div className="timepicker-box">
                  <p>
                    {tm_data.payment_date
                      ? getDateFromString(tm_data.payment_date)
                      : "날짜를 선택하세요."}
                  </p>
                </div>
              </div>
            )}
            {loginUser?.role !== 4 && (
              <div className="input-box">
                <label>총 결제 금액</label>
                <input
                  type="text"
                  value={
                    tm_data.total_payment && !isNaN(tm_data.total_payment)
                      ? Number(tm_data.total_payment).toLocaleString()
                      : ""
                  }
                  onChange={(e) => {
                    handlePaymentFieldChange("total_payment", e.target.value);
                  }}
                  placeholder="총 결제 예정 금액을 입력하세요."
                />
              </div>
            )}
            {loginUser?.role !== 4 && (
              <div className="input-box">
                <label>미동의 금액</label>
                <input
                  type="text"
                  value={
                    tm_data.consultation_fee && !isNaN(tm_data.consultation_fee)
                      ? Number(tm_data.consultation_fee).toLocaleString()
                      : ""
                  }
                  onChange={(e) => {
                    handlePaymentFieldChange(
                      "consultation_fee",
                      e.target.value
                    );
                  }}
                  placeholder="미동의 금액을 입력하세요."
                />
              </div>
            )}
          </>
        </div>

        {loginUser?.role !== 7 && (
          <OtherCustomerMemos
            allCallMemos={all_call_memos}
            allEventMemos={all_event_memos}
            openIndexes={openIndexes}
            toggleMemo={toggleMemo}
          />
        )}

        <button
          className="submit-btn"
          onClick={() => {
            // 저장되지 않은 메모가 있는지 체크
            if (unsavedMemoIds.size > 0) {
              setModals((prev) => ({
                ...prev,
                unsavedMemosAlert: true,
              }));
              return;
            }

            if (!hasChanges()) {
              setModals((prev) => ({
                ...prev,
                noChangesAlert: true,
              }));
            } else {
              setModals((prev) => ({
                ...prev,
                exitConfirm: true,
              }));
            }
          }}
        >
          상담 내용 저장
        </button>

        {modals.exitConfirm && (
          <AlertModal
            message="현재 상담 내용을 저장 후 이 페이지에서 나가시겠습니까?"
            onConfirm={updateCustomerData}
            onCancel={() => handleCloseModal("exitConfirm")}
          />
        )}

        {modals.noChangesAlert && (
          <AlertModal
            message="변경 사항이 없습니다."
            confirmText="계속 수정"
            cancelText="나가기"
            onConfirm={() => handleCloseModal("noChangesAlert")}
            onCancel={() => {
              handleCloseModal("noChangesAlert");
              navigate(-1);
            }}
          />
        )}

        {modals.unsavedMemosAlert && (
          <AlertModal
            message="저장되지 않은 콜메모가 있습니다. 각 메모의 '저장' 버튼을 먼저 클릭해주세요."
            onConfirm={() => handleCloseModal("unsavedMemosAlert")}
          />
        )}

        {modals.copySuccess && (
          <div
            className="copy-success-toast"
            style={{
              left: `${toastPosition.x + 15}px`,
              top: `${toastPosition.y - 10}px`
            }}
          >
            {modals.copySuccess} 복사 완료
          </div>
        )}
      </div>
    </div>
  );
};

export default CustomerDetail;
