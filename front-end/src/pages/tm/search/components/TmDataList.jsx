import axios from "axios";
import React, { useState, useEffect } from "react";
import AlertModal from "../../../../components/AlertModal";
import Spinner from "../../../../components/Spinner";
import TmExcel from "./TmExcel";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { faTrash, faSearch, faChevronDown } from "@fortawesome/free-solid-svg-icons";

import ReactDOMServer from "react-dom/server";
import DuplicateResultTable from "./DuplicateResultTable";

const TmDataList = ({
  loginUser,
  activeUsers,
  mainData = [], // 기본값 [] 설정
  currentPage = 1, // 기본값 1 설정
  totalPages = 1, // 기본값 1 설정
  totalItems = 0, // 기본값 0 설정
  itemsPerPage = 10, // 기본값 10 설정
  onPageChange = () => {}, // 기본값 빈 함수 설정
  follow_status,
  setFollow_status,
  loading,
  setLoading,

  setSelectedRecordIds,
  selectedRecordIds,

  defaultColumns,
  addColumns,
  selectedColumns,
  setSelectedColumns,

  listData,
  setListData,

  columns,
  filterValues,
  fetchAllDataForExcel,
}) => {
  const [selectedUserId, setSelectedUserId] = useState("");
  const [isManagerDropdownOpen, setIsManagerDropdownOpen] = useState(false);
  const [isUpdating, setIsUpdating] = useState(false); // 저장 버튼 더블 클릭 방지
  // const [selectedRecordIds, setSelectedRecordIds] = useState([]); // 체크된 데이터의 id 값을 상태로 관리

  const [showAlert, setShowAlert] = useState(false); // AlertModal 표시 여부 상태
  const [alertMessage, setAlertMessage] = useState(""); // AlertModal 메시지 상태
  const [showDeleteModal, setShowDeleteModal] = useState(false);

  // 재통화날짜
  const handleFollowStatusChange = () => {
    setFollow_status((prevStatus) => {
      if (prevStatus === undefined) return true;
      if (prevStatus === true) return false;
      return undefined;
    });
  };

  useEffect(() => {
    setListData(mainData);
  }, [mainData]);

  const formatDate = (dateString) => {
    if (!dateString) return "-";
    const date = new Date(dateString);
    date.setHours(date.getHours() - 9); // 9시간 빼기
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, "0");
    const day = String(date.getDate()).padStart(2, "0");
    const hours = String(date.getHours()).padStart(2, "0");
    const minutes = String(date.getMinutes()).padStart(2, "0");
    return `${year}-${month}-${day} ${hours}:${minutes}`;
  };

  // 콜메모 포맷 함수 - JSON 문자열을 읽기 쉬운 형태로 변환
  const formatCallMemo = (callMemo) => {
    if (!callMemo || callMemo === "-") return "-";

    // created_at 포맷 함수 (날짜 + 시간)
    const formatDateTime = (dateString) => {
      if (!dateString) return '';
      // "2026-02-03T10:35:09" → "2026-02-03 10:35"
      const match = dateString.match(/(\d{4}-\d{2}-\d{2})T(\d{2}:\d{2})/);
      return match ? `${match[1]} ${match[2]}` : dateString.slice(0, 16).replace('T', ' ');
    };

    try {
      // JSON 문자열인 경우 파싱
      const parsed = JSON.parse(callMemo);

      // 객체 형태 확인: {"1": [...], "2": [...]} 또는 {"1": {memo, ...}, "2": {...}}
      if (typeof parsed === 'object' && parsed !== null && !Array.isArray(parsed)) {
        return Object.entries(parsed)
          .reverse()  // 역순 정렬 (최신 차수가 위로)
          .map(([key, value]) => {
            // 배열인 경우: 여러 메모를 처리
            if (Array.isArray(value)) {
              return value
                .map((item) => {
                  if (typeof item === 'object' && item.memo) {
                    const datetime = formatDateTime(item.created_at);
                    return `${key}차: ${item.memo} (${item.created_by}, ${datetime})`;
                  }
                  return `${key}차: ${item}`;
                })
                .join('\n');
            }
            // 단일 객체인 경우 (구버전 호환)
            if (typeof value === 'object' && value.memo) {
              const datetime = formatDateTime(value.created_at);
              return `${key}차: ${value.memo} (${value.created_by}, ${datetime})`;
            }
            return `${key}: ${value}`;
          })
          .join('\n');
      }

      // 배열인 경우
      if (Array.isArray(parsed)) {
        return parsed
          .map((memo, index) => {
            if (typeof memo === 'object' && memo !== null) {
              // 객체인 경우 key: value 형태로 변환
              return Object.entries(memo)
                .map(([key, value]) => `${key}: ${value}`)
                .join(', ');
            }
            return memo;
          })
          .filter(memo => memo) // 빈 값 제거
          .join('\n');
      }

      // 기타 타입은 문자열로 변환
      return String(parsed);
    } catch (e) {
      // JSON 파싱 실패 시 원본 그대로 반환
      return callMemo;
    }
  };

  // user_id와 name을 매핑하는 객체 생성
  const userMap = activeUsers.reduce((acc, user) => {
    acc[user.user_id] = user.name;
    return acc;
  }, {});

  // 전체선택 체크박스 상태
  const isAllChecked =
    listData.length > 0 &&
    listData.every((row) => selectedRecordIds.includes(row.id));

  const handleAllCheckboxChange = () => {
    if (isAllChecked) {
      // 모두 해제
      setSelectedRecordIds((prev) =>
        prev.filter((id) => !listData.some((row) => row.id === id))
      );
    } else {
      // 모두 선택 (중복 없이)
      const idsToAdd = listData
        .map((row) => row.id)
        .filter((id) => !selectedRecordIds.includes(id));
      setSelectedRecordIds([...selectedRecordIds, ...idsToAdd]);
    }
  };

  // 추가 컬럼 체크박스 변경 이벤트
  const handleCheckboxChange = (column) => {
    setSelectedColumns((prev) =>
      prev.includes(column)
        ? prev.filter((col) => col !== column)
        : [...prev, column]
    );
  };

  // 컬럼 배열을 동적으로 구성하는 함수
  const getOrderedColumns = () => {
    let orderedColumns = [...defaultColumns];

    // 이벤트명이 선택된 경우 "병원명" 뒤에 삽입
    if (selectedColumns.includes("이벤트명")) {
      const branchIndex = orderedColumns.findIndex((col) => col === "병원명");
      if (branchIndex !== -1) {
        orderedColumns.splice(branchIndex + 1, 0, "이벤트명");
      }
    }

    // 예약자 이름이 선택된 경우 "신청자 이름" 뒤에 삽입
    if (selectedColumns.includes("예약자 이름")) {
      const applicantIndex = orderedColumns.findIndex(
        (col) => col === "신청자 이름"
      );
      if (applicantIndex !== -1) {
        orderedColumns.splice(applicantIndex + 1, 0, "예약자 이름");
      }
    }

    // 예약자 번호가 선택된 경우 "전화번호" 뒤에 삽입
    if (selectedColumns.includes("예약자 번호")) {
      const phoneIndex = orderedColumns.findIndex(
        (col) => col === "전화번호"
      );
      if (phoneIndex !== -1) {
        orderedColumns.splice(phoneIndex + 1, 0, "예약자 번호");
      }
    }

    // 나머지 선택된 컬럼들은 맨 뒤에 추가
    const remainingColumns = selectedColumns.filter(
      (col) => col !== "이벤트명" && col !== "예약자 이름" && col !== "예약자 번호"
    );

    return [...orderedColumns, ...remainingColumns];
  };

  // 각 컬럼에 맞게 데이터를 렌더링하는 함수
  const renderCell = (column, row, index) => {
    switch (column) {
      case "선택":
        return (
          <input
            type="checkbox"
            checked={selectedRecordIds.includes(row.id)}
            onChange={() => handleRecordCheckboxChange(row.id)}
          />
        );
      case "no.":
        return totalItems - (currentPage - 1) * itemsPerPage - index; // 페이지네이션을 고려한 번호 계산
      case "유입날짜":
        return row.date ? formatDate(row.date) : "-";
      case "병원명":
        // 창원 전용: hospital_name_id가 3069인 경우 "창원C"를 "창원 365 바른치과"로 표시
        let hospitalName = row.hospital_name || "-";
        if (loginUser?.hospital_name_id === 3069 && hospitalName === "창원C") {
          hospitalName = "창원 365 바른치과";
        }
        return hospitalName;
      case "이벤트명":
        return row.event_name || "-"; // 이벤트명 정보가 없다면 "-"
      case "신청자 이름":
        return row.name || "-";
      case "예약자 이름":
        return row.reserver_name || "-";
      case "예약자 번호":
        return row.reserver_phone || "-";
      case "전화번호":
        return row.phone || "-";
      case "ip":
        return row.ip || "-";
      case "매체":
        return row.advertising_company_name || "-";
      case "콜내역":
        return row.call_history || "-";
      case "담당자":
        return row.manager || "-"; // 백엔드에서 포맷된 manager 필드 사용
      case "분배날짜":
        return row.distribution_time
          ? row.distribution_time.split("T")[0]
          : "-";
      case "재통화날짜":
        return row.follow_up_time ? row.follow_up_time.split("T")[0] : "-";
      case "콜차수":
        return row.call_count || "-";
      case "콜 메모":
        const formattedMemo = formatCallMemo(row.call_memo);
        // 줄바꿈을 공백으로 치환하여 한 줄로 만들기
        const singleLineMemo = formattedMemo.replace(/\n/g, ' ');
        const truncatedMemo = singleLineMemo.length > 100
          ? singleLineMemo.slice(0, 100) + '...'
          : singleLineMemo;
        // tooltip으로 전체 내용 표시 (줄바꿈 포함)
        return <span title={formattedMemo}>{truncatedMemo}</span>;
      case "예약일":
        return row.reservation_date ? formatDate(row.reservation_date) : "-";
      case "방문상태":
        return row.visit_status || "-";
      case "결제일":
        return row.payment_date ? formatDate(row.payment_date) : "-";
      case "총 결제 예정 금액":
        return row.total_payment || "-";
      case "미동의금액":
        return row.consultation_fee || "-";
      default:
        return "-";
    }
  };

  // 각 컬럼별 최소 너비 설정 함수
  const getMinWidth = (column) => {
    switch (column) {
      case "선택": return "60px";
      case "no.": return "40px";
      case "유입날짜": return "140px";
      case "병원명": return "80px";
      case "이벤트명": return "100px";
      case "신청자 이름": return "80px";
      case "예약자 이름": return "80px";
      case "예약자 번호": return "120px";
      case "전화번호": return "120px";
      case "ip": return "120px";
      case "매체": return "80px";
      case "콜내역": return "80px";
      case "담당자": return "80px";
      case "분배날짜": return "100px";
      case "재통화날짜": return "140px";
      case "콜차수": return "70px";
      case "예약일": return "140px";
      case "방문상태": return "80px";
      case "결제일": return "140px";
      case "총 결제 예정 금액": return "120px";
      case "미동의금액": return "100px";
      default: return "80px";
    }
  };

  // 체크박스 변경 이벤트 핸들러
  const handleRecordCheckboxChange = (id) => {
    setSelectedRecordIds((prev) =>
      prev.includes(id)
        ? prev.filter((recordId) => recordId !== id)
        : [...prev, id]
    );
  };

  const handleUpdateUserId = async () => {
    // 더블 클릭 방지: 이미 요청 중이면 중단
    if (isUpdating) {
      return;
    }

    if (selectedRecordIds.length === 0) {
      setAlertMessage("배분할 데이터를 선택해주세요.");
      setShowAlert(true);
      return;
    }

    // 담당자 해제 확인
    if (selectedUserId === "0") {
      const confirmRelease = window.confirm(
        `선택한 ${selectedRecordIds.length}개의 데이터에서 담당자를 해제하시겠습니까?`
      );
      if (!confirmRelease) {
        return;
      }
    }

    // API 요청 시작 - 버튼 비활성화
    setIsUpdating(true);

    try {
      await axios.put("/api/tm-search/user", {
        ids: selectedRecordIds,
        user_id: selectedUserId,
      });

      // 선택된 레코드들의 담당자 변경
      setListData((prevData) =>
        prevData.map((item) =>
          selectedRecordIds.includes(item.id)
            ? {
                ...item,
                user_id: selectedUserId === "0" ? null : selectedUserId,
                manager: selectedUserId === "0" ? null : userMap[selectedUserId] || null,
              } // 담당자 해제 시 null, 담당자 배정 시 이름 업데이트
            : item
        )
      );

      setSelectedRecordIds([]); // 체크 초기화

      // 메시지 설정
      const message =
        selectedUserId === "0"
          ? "담당자가 해제되었습니다."
          : "담당자님께 배분되었습니다.";
      setAlertMessage(message);
      setShowAlert(true);
    } catch (error) {
      console.error("Error updating user ID:", error);
      setAlertMessage("담당자 변경 중 오류가 발생했습니다.");
      setShowAlert(true);
    } finally {
      // API 요청 완료 - 버튼 활성화 (성공/실패 무관)
      setIsUpdating(false);
    }
  };

  const handleDelete = () => {
    if (selectedRecordIds.length === 0) {
      setAlertMessage("삭제할 데이터를 선택해주세요.");
      setShowAlert(true);
      return;
    }
    setShowDeleteModal(true);
  };

  const handleConfirmDelete = async (data_status) => {
    setShowDeleteModal(false);
    try {
      await axios.put("/api/tm-Main/delete", {
        ids: selectedRecordIds,
        data_status,
      });
      setListData((prevData) =>
        prevData.filter((item) => !selectedRecordIds.includes(item.id))
      );
      setSelectedRecordIds([]);
      setAlertMessage("삭제가 완료되었습니다.");
      setShowAlert(true);
    } catch (error) {
      setAlertMessage("삭제 중 오류가 발생했습니다.");
      setShowAlert(true);
      console.error("Error deleting data:", error);
    }
  };

  // 중복 클릭시 기능
  const handleDuplicateClick = async (phone, ip) => {
    try {
      const payload = {};
      if (phone) payload.phone = phone;
      if (ip) payload.ip = ip;

      const token = localStorage.getItem("token") || sessionStorage.getItem("token");
      let customers = [];

      // 창원 전용: hospital_name_id가 3069인 경우 병원별 중복 체크 API 사용
      if (loginUser?.hospital_name_id === 3069) {
        try {
          // 먼저 병원별 중복 여부 확인
          const duplicateCheckRes = await axios.post(
            "/api/tm-search/duplicate-for-hospital",
            payload,
            {
              headers: {
                Authorization: `Bearer ${token}`,
              },
            }
          );

          // 중복이 없는 경우
          if (
            duplicateCheckRes.data.success &&
            !duplicateCheckRes.data.data.isDuplicateIP &&
            !duplicateCheckRes.data.data.isDuplicatePhone
          ) {
            const win = window.open("", "_blank", "width=600,height=400");
            win.document.write(`
              <html>
                <head>
                  <title>중복 데이터 조회 결과</title>
                  <style>
                    body { font-family: 'Pretendard', sans-serif; padding: 24px; text-align: center; }
                    .no-duplicate { color: #28a745; font-size: 18px; margin-top: 50px; }
                  </style>
                </head>
                <body>
                  <div class="no-duplicate">
                    <h2>중복 데이터가 없습니다.</h2>
                  </div>
                </body>
              </html>
            `);
            win.document.close();
            return;
          }

          // 중복이 있는 경우 기존 API로 상세 목록 조회
          const res = await axios.post("/api/tm-Main/duplicate", payload);
          customers = res.data.customers || [];

          // 창원C 데이터만 필터링
          customers = customers.filter((c) => c.hospital_name === "창원C");
        } catch (error) {
          console.error("병원별 중복 체크 오류:", error);
          // 오류 발생 시 기존 API로 폴백
          const res = await axios.post("/api/tm-Main/duplicate", payload);
          customers = res.data.customers || [];
          customers = customers.filter((c) => c.hospital_name === "창원C");
        }
      } else {
        // user_id 74가 아닌 경우 기존 API 사용
        const res = await axios.post("/api/tm-Main/duplicate", payload);
        customers = res.data.customers || [];
      }

      console.log('중복 데이터:', customers);

      // customers가 비어있는 경우 처리
      if (!customers || customers.length === 0) {
        const win = window.open("", "_blank", "width=600,height=400");
        win.document.write(`
          <html>
            <head>
              <title>중복 데이터 조회 결과</title>
              <style>
                body { font-family: 'Pretendard', sans-serif; padding: 24px; text-align: center; }
                .no-duplicate { color: #28a745; font-size: 18px; margin-top: 50px; }
              </style>
            </head>
            <body>
              <div class="no-duplicate">
                <h2>중복 데이터가 없습니다.</h2>
              </div>
            </body>
          </html>
        `);
        win.document.close();
        return;
      }

      // 날짜 포맷 함수
      const formatDateForPopup = (date) => {
        if (!date) return "-";
        const d = new Date(date);
        const [datePart, timePart] = d.toISOString().split("T");
        const time = timePart.slice(0, 8);
        return `${datePart} ${time}`;  // 날짜 + 시간
      };

      // 날짜순 정렬
      const sortedCustomers = [...customers].sort((a, b) => {
        const dateA = new Date(a.date);
        const dateB = new Date(b.date);
        return dateB - dateA;
      });

      // 테이블 행 생성
      let tableRows = '';
      sortedCustomers.forEach(customer => {
        const memos = customer.tm_memos?.length > 0
          ? customer.tm_memos
          : [{ call_memo: "-" }];

        const isDeleted = customer.data_status === 0;
        const rowStyle = isDeleted ? 'style="background-color: #e5e5e5 !important; color: #999999 !important;"' : '';
        const rowClass = isDeleted ? 'class="deleted-row"' : '';

        memos.forEach(memo => {
          // 창원 전용: hospital_name_id가 3069인 경우 "창원C"를 "창원 365 바른치과"로 표시
          let displayHospitalName = customer.hospital_name || "-";
          if (loginUser?.hospital_name_id === 3069 && displayHospitalName === "창원C") {
            displayHospitalName = "창원 365 바른치과";
          }

          tableRows += `
            <tr ${rowClass} ${rowStyle}>
              <td>${displayHospitalName}</td>
              <td>${customer.advertising_company || "-"}</td>
              <td>${customer.ad_title || "-"}</td>
              <td>${customer.event_name || "-"}</td>
              <td>${customer.name || "-"}</td>
              <td>${customer.phone || "-"}</td>
              <td>${customer.ip || "-"}</td>
              <td>${formatDateForPopup(customer.date)}</td>
              <td style="white-space: pre-line; text-align: left;">${formatCallMemo(memo.call_memo)}</td>
            </tr>
          `;
        });
      });

      const win = window.open("", "_blank", "width=1500,height=700");
      win.document.write(`
      <html>
        <head>
          <title>중복 데이터 조회 결과</title>
          <style>
            body { font-family: 'Pretendard', sans-serif; padding: 24px; }
            .duplicate-modal-table {
              width: 100%;
              border-collapse: collapse;
              table-layout: fixed;
            }
            .duplicate-modal-table th,
            .duplicate-modal-table td {
              border: 1px solid #cfcfcf;
              text-align: center;
              height: auto;
              min-height: 20px;
              word-wrap: break-word;
              word-break: break-word;
              white-space: normal;
            }
            .duplicate-modal-table th {
              background: #3b82f6;
              color: #ffffff;
              font-size: 14px;
              font-weight: 500;
              padding: 4px 6px;
            }
            .duplicate-modal-table td {
              font-size: 12px;
              color: #646464;
              letter-spacing: -0.48px;
              padding: 4px 2px;
            }
            .duplicate-modal-table tbody tr {
              background-color: white;
            }
            .duplicate-modal-table th:nth-child(1),
            .duplicate-modal-table td:nth-child(1) { width: 8%; min-width: 80px; }
            .duplicate-modal-table th:nth-child(2),
            .duplicate-modal-table td:nth-child(2) { width: 8%; min-width: 80px; }
            .duplicate-modal-table th:nth-child(3),
            .duplicate-modal-table td:nth-child(3) { width: 10%; min-width: 100px; }
            .duplicate-modal-table th:nth-child(4),
            .duplicate-modal-table td:nth-child(4) { width: 8%; min-width: 80px; }
            .duplicate-modal-table th:nth-child(5),
            .duplicate-modal-table td:nth-child(5) { width: 6%; min-width: 60px; }
            .duplicate-modal-table th:nth-child(6),
            .duplicate-modal-table td:nth-child(6) { width: 8%; min-width: 80px; }
            .duplicate-modal-table th:nth-child(7),
            .duplicate-modal-table td:nth-child(7) { width: 8%; min-width: 80px; }
            .duplicate-modal-table th:nth-child(8),
            .duplicate-modal-table td:nth-child(8) { width: 10%; min-width: 100px; }
            .duplicate-modal-table th:nth-child(9),
            .duplicate-modal-table td:nth-child(9) { width: 17%; min-width: 150px; }
            .duplicate-modal-table tbody tr:nth-child(even) {
              background-color: #f9f9f9;
            }
            .duplicate-modal-table tbody tr:hover {
              background-color: #f1f1f1;
            }
            .duplicate-modal-table tbody tr.deleted-row {
              background-color: #e5e5e5 !important;
              color: #999999 !important;
            }
            .duplicate-modal-table tbody tr.deleted-row td {
              color: #999999 !important;
            }
            .duplicate-modal-table tbody tr.deleted-row:hover {
              background-color: #e5e5e5 !important;
              color: #999999 !important;
            }
          </style>
        </head>
        <body>
          <div>
            <h2 style="text-align: center; margin-bottom: 20px;">중복 데이터 조회 결과</h2>
            <table class="duplicate-modal-table">
              <thead>
                <tr>
                  <th>병원명</th>
                  <th>광고사</th>
                  <th>광고제목</th>
                  <th>이벤트명</th>
                  <th>이름</th>
                  <th>전화번호</th>
                  <th>IP</th>
                  <th>날짜</th>
                  <th>콜메모</th>
                </tr>
              </thead>
              <tbody>
                ${tableRows}
              </tbody>
            </table>
          </div>
        </body>
      </html>
    `);
      win.document.close();
    } catch (error) {
      console.error("중복 데이터 조회 오류:", error);
      console.error("오류 응답:", error.response?.data);
      const win = window.open("", "_blank", "width=600,height=400");
      win.document.write(`
      <html>
        <head>
          <title>중복 데이터 조회 오류</title>
          <style>
            body { font-family: 'Pretendard', sans-serif; padding: 24px; color: #b71c1c; }
          </style>
        </head>
        <body>
          <h2>오류</h2>
          <pre>${
            error.response?.data?.error ||
            error.response?.data?.message ||
            error.message ||
            "중복 데이터 조회 중 오류가 발생했습니다."
          }</pre>
        </body>
      </html>
    `);
      win.document.close();
    }
  };

  return (
    <div className="tm-data-list">
      {showAlert && (
        <AlertModal
          message={alertMessage}
          onConfirm={() => setShowAlert(false)}
        />
      )}
      {/* 상단 영역: 추가 컬럼 체크박스와 담당자 선택 */}
      <div className="tmDataListHeader">
        <div className="checkbox-add-columns">
          {addColumns.map((column, index) => (
            <label key={index}>
              <input
                type="checkbox"
                checked={selectedColumns.includes(column)}
                onChange={() => handleCheckboxChange(column)}
              />
              <span>{column}</span>
            </label>
          ))}
        </div>
        {loginUser.role !== 5 && (
          <div className="manager-selection">
            <div className="manager-dropdown">
              <div
                className="manager-custom-select"
                onClick={() => setIsManagerDropdownOpen(!isManagerDropdownOpen)}
              >
                <span>
                  {selectedUserId === ""
                    ? "담당자 전체"
                    : selectedUserId === "0"
                    ? "담당자 해제"
                    : activeUsers.find((u) => u.user_id.toString() === selectedUserId)?.name || "담당자 전체"}
                </span>
                <FontAwesomeIcon icon={faChevronDown} className="dropdown-icon" />
              </div>
              {isManagerDropdownOpen && (
                <ul className="manager-dropdown-options">
                  <li
                    className={`manager-option-item ${selectedUserId === "" ? "selected" : ""}`}
                    onClick={() => {
                      setSelectedUserId("");
                      setIsManagerDropdownOpen(false);
                    }}
                  >
                    담당자 전체
                  </li>
                  <li
                    className={`manager-option-item ${selectedUserId === "0" ? "selected" : ""}`}
                    onClick={() => {
                      setSelectedUserId("0");
                      setIsManagerDropdownOpen(false);
                    }}
                  >
                    담당자 해제
                  </li>
                  {activeUsers.map((user) => (
                    <li
                      key={user.user_id}
                      className={`manager-option-item ${
                        selectedUserId === user.user_id.toString() ? "selected" : ""
                      }`}
                      onClick={() => {
                        setSelectedUserId(user.user_id.toString());
                        setIsManagerDropdownOpen(false);
                      }}
                    >
                      {user.name}
                    </li>
                  ))}
                </ul>
              )}
            </div>
            <button
              className="manager-save-button"
              onClick={handleUpdateUserId}
              disabled={isUpdating}
              style={isUpdating ? { opacity: 0.6, cursor: 'not-allowed' } : {}}
            >
              {isUpdating ? "저장 중..." : "저장"}
            </button>
          </div>
        )}
      </div>
      {/* 액션 버튼들 (엑셀 + 삭제) */}
      {listData.length > 0 && (
      <div className="action-buttons-container">
        <TmExcel
          columns={[...defaultColumns, ...selectedColumns]}
          mainData={mainData}
          filterValues={filterValues}
          fetchAllDataForExcel={fetchAllDataForExcel}
          setLoading={setLoading}
        />
        <button className="deleteBtn" onClick={handleDelete}>
          <FontAwesomeIcon icon={faTrash} />
          <span>삭제</span>
        </button>
      </div>
      )}
      {/* 테이블 영역 */}
      <div className="table-container">
        {loading ? (
          <Spinner />
        ) : listData.length === 0 ? (
          <div className="tm-no-data">
            <span>검색 조건 설정 후 조회하세요. <FontAwesomeIcon icon={faSearch} /></span>
          </div>
        ) : (
          <table
            style={{
              width:
                selectedColumns.includes("콜 메모")
                  ? `${100 + selectedColumns.length * 10 + 30}%`
                  : selectedColumns.length > 0
                  ? `${100 + selectedColumns.length * 10}%`
                  : "100%",
            }}
          >
            <thead>
              <tr>
                {getOrderedColumns()
                  // .filter((col) => !(loginUser.role === 5 && col === "지점")) // role이 5이면 "지점" 제외
                  .map((col) => (
                    <th key={col}>
                      {col === "선택" ? (
                        <input
                          type="checkbox"
                          checked={isAllChecked}
                          onChange={handleAllCheckboxChange}
                        />
                      ) : col === "재통화날짜" ? (
                        <div className="sortable-header">
                          <span>{col}</span>
                          <div className="sort-arrows">
                            <span
                              className={`sort-arrow ${
                                follow_status === true ? "active" : ""
                              }`}
                              onClick={handleFollowStatusChange}
                            >
                              ▲
                            </span>
                            <span
                              className={`sort-arrow ${
                                follow_status === false ? "active" : ""
                              }`}
                              onClick={handleFollowStatusChange}
                            >
                              ▼
                            </span>
                          </div>
                        </div>
                      ) : (
                        col
                      )}
                    </th>
                  ))}
              </tr>
            </thead>
            <tbody>
              {listData.map((row, index) => {
                const isDupPhone = !!row.is_duplicate_phone;
                const isDupIp = !!row.is_duplicate_ip;

                return (
                  <tr
                    key={row.id}
                    style={
                      isDupPhone && isDupIp
                        ? { backgroundColor: "#ffeaea" }
                        : {}
                    }
                    onClick={() => handleRecordCheckboxChange(row.id)} // 행 클릭 시 체크 토글
                  >
                    {getOrderedColumns().map((col) => {
                      const isPhoneCol = col === "전화번호";
                      const isIpCol = col === "ip";

                      const highlightThisCell =
                        (isPhoneCol && isDupPhone) || (isIpCol && isDupIp);

                      const tdStyle = highlightThisCell
                        ? { color: "red", cursor: "pointer" }
                        : {};

                      const onCellClick = highlightThisCell
                        ? (e) => {
                            e.stopPropagation(); // 행 클릭 방지
                            handleDuplicateClick(
                              isPhoneCol ? row.phone : null,
                              isIpCol ? row.ip : null
                            );
                          }
                        : undefined;

                      const cellStyle = {
                        ...tdStyle,
                        minWidth: getMinWidth(col),
                        width: getMinWidth(col),
                      };

                      // 텍스트 오버플로우 처리가 필요한 셀의 클래스 결정
                      const getCellClass = (column) => {
                        if (column === "콜 메모") return "memo-cell";
                        if (column === "이벤트명") return "event-name-cell";
                        if (column === "신청자 이름") return "applicant-name-cell";
                        return "";
                      };
                      const cellClass = getCellClass(col);
                      const cellContent = renderCell(col, row, index);

                      return (
                        <td
                          key={col}
                          style={cellStyle}
                          onClick={onCellClick}
                          className={cellClass}
                          title={cellClass ? cellContent : ""}
                        >
                          {cellContent}
                        </td>
                      );
                    })}
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </div>
      {/* 페이지네이션 UI (전체 페이지 수가 1보다 클 때만 렌더링) */}
      {totalPages && totalPages > 1 && (
        <div className="pagination-modern">
          <button
            className="pagination-btn pagination-btn-icon"
            onClick={() => onPageChange(1)}
            disabled={currentPage === 1}
          >
            «
          </button>
          <button
            className="pagination-btn pagination-btn-icon"
            onClick={() => onPageChange(currentPage - 1)}
            disabled={currentPage === 1}
          >
            ‹
          </button>
          {Array.from({ length: totalPages }, (_, index) => index + 1)
            .slice(
              (Math.ceil(currentPage / 10) - 1) * 10,
              Math.ceil(currentPage / 10) * 10
            )
            .map((page) => (
              <button
                key={page}
                onClick={() => onPageChange(page)}
                className={`pagination-btn pagination-btn-number ${
                  page === currentPage ? "pagination-btn-active" : ""
                }`}
              >
                {page}
              </button>
            ))}
          <button
            className="pagination-btn pagination-btn-icon"
            onClick={() => onPageChange(currentPage + 1)}
            disabled={currentPage === totalPages}
          >
            ›
          </button>
          <button
            className="pagination-btn pagination-btn-icon"
            onClick={() => onPageChange(totalPages)}
            disabled={currentPage === totalPages}
          >
            »
          </button>
        </div>
      )}
      {showDeleteModal && (
        <div
          style={{
            position: "fixed",
            top: 0, left: 0,
            width: "100%", height: "100%",
            background: "rgba(0,0,0,0.4)",
            zIndex: 9999,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
          }}
          onClick={() => setShowDeleteModal(false)}
        >
          <div
            style={{
              background: "#ffffff",
              borderRadius: "12px",
              padding: "28px 32px",
              minWidth: "300px",
              boxShadow: "0 10px 40px rgba(0,0,0,0.15)",
              display: "flex",
              flexDirection: "column",
              gap: "16px",
            }}
            onClick={(e) => e.stopPropagation()}
          >
            <p style={{ margin: 0, fontSize: "15px", fontWeight: 600, color: "#111827", textAlign: "center" }}>
              어디로 이동할까요?
            </p>
            <button
              style={{
                padding: "10px 0",
                background: "#4880ff",
                color: "#fff",
                border: "none",
                borderRadius: "8px",
                fontSize: "13px",
                fontWeight: 600,
                cursor: "pointer",
              }}
              onClick={() => handleConfirmDelete(3)}
            >
              허수 삭제
            </button>
            <button
              style={{
                padding: "10px 0",
                background: "#f59e0b",
                color: "#fff",
                border: "none",
                borderRadius: "8px",
                fontSize: "13px",
                fontWeight: 600,
                cursor: "pointer",
              }}
              onClick={() => handleConfirmDelete(0)}
            >
              중복 삭제
            </button>
            <button
              style={{
                padding: "10px 0",
                background: "none",
                color: "#6b7280",
                border: "1px solid #e5e7eb",
                borderRadius: "8px",
                fontSize: "13px",
                fontWeight: 500,
                cursor: "pointer",
              }}
              onClick={() => setShowDeleteModal(false)}
            >
              취소
            </button>
          </div>
        </div>
      )}
    </div>
  );
};

export default TmDataList;
