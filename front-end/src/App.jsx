// src/App.js
import React, { useEffect } from "react";
import {
  BrowserRouter as Router,
  Routes,
  Route,
  useLocation,
  useNavigate,
} from "react-router-dom";
import { jwtDecode } from "jwt-decode";

import NotFound from "./components/NotFound.jsx";

import Layout from "./layout/Layout.jsx";

// login
import Login from "./pages/login";

//메인보고서
import MainReport from "./pages/mainReport";

// 지점리스트
import BranchList from "./pages/branchList/index.jsx";

// DB리스트
import CustomerDbPage from "./pages/dbList/index.jsx";

//광고비 관리리
import AdvertisingExpenses from "./pages/advertisingExpenses/input/index.jsx";
import AdExpenseStatus from "./pages/advertisingExpenses/monitor/index.jsx";

//성과리포트
import PerformanceReport from "./pages/performanceReport/index.jsx";

// 피봇 분석
import PivotPage from "./pages/pivot/index.jsx";

// tm
import TmMain from "./pages/tm/search/index.jsx";
import NoticeBoard from "./pages/tm/notice/index.jsx";
import NoticeDetail from "./pages/tm/notice/components/NoticeDetail.jsx";
import Calendar from "./pages/tm/calendar/index.jsx";
import CustomerDetail from "./pages/tm/customerDetail/index.jsx";
import WorkStatus from "./pages/tm/workStatus/index.jsx";

// 휴가 달력
import VacationCalendar from "./pages/vacation/index.jsx";

// 코드생성
import CreateCode from "./pages/createCode/components/CreateCode.jsx";
import CreateCodeList from "./pages/createCode/components/CreateCodeList.jsx";

// 관리자페이지
import TabComponent from "./pages/admin/listSetting/index.jsx";
import UserManagement from "./pages/admin/userManagement/index.jsx";
import Blacklist from "./pages/admin/blacklist/index.jsx";
import UrlCodeMetrics from "./pages/admin/metrics/UrlCodeMetrics.jsx";
import Revenue from "./pages/admin/revenue/index.jsx";

// 개인정보처리방침
import PrivacyPolicy from "./pages/privacy/PrivacyPolicy.jsx";

// 서비스 이용약관
import TermsOfService from "./pages/terms/TermsOfService.jsx";

//
import TaxData from "./components/TaxData.jsx";

import "./utils/axiosConfig.js";

// import TestForm from "./pages/tm/tmCall/TestForm.js";

// loginUser.role
// 1일때 모든 페이지 다 보임
// 2일때 '매출 및 실비 설정' 외 다 보임
// 3일때 '검색 및 분배', '담당자 업무현황', '환자별디테일페이지', '예약달력', '공지' 만 보임
// 4일때 '담당자 업무현황', '환자별디테일페이지', '예약달력', '공지'만 보임
// 5일때 '메인보고서'만 보임
// 6일때 '메인보고서', 'DB리스트', '환자별디테일페이지', '예약달력' 만 보임
// 7일때 '예약달력', '환자별디테일페이지' 만 보임 (지난 콜메모/이벤트 메모 제외)

function App() {
    return (
      <div className="App">
        <Router>
          <AuthGuard />
        </Router>
      </div>
    );
  }

function AuthGuard() {
  const location = useLocation();
  const navigate = useNavigate();
  const [loginUser, setLoginUser] = React.useState(null);

  useEffect(() => {
    const token = localStorage.getItem("token") || sessionStorage.getItem("token");

    // console.log("=== AuthGuard useEffect ===");
    // console.log("token:", token);

    // 토큰이 없고 로그인/tax 페이지가 아니면 로그인 페이지로 이동
    if (!token && location.pathname !== "/login" && location.pathname !== "/tax" && location.pathname !== "/privacy-policy" && location.pathname !== "/terms-of-service") {
      navigate("/login");
      return;
    }

    // 토큰이 있는 경우 role 확인
    if (token) {
      try {
        const decoded = jwtDecode(token);
        
        // Role 6, 7 관련 변경사항으로 인한 강제 재로그인 체크 (한번만)
        const ROLE_67_UPDATE_DATE = "2025-12-19T07:00:00";
        const hasCheckedReauth = localStorage.getItem("role67_reauth_checked");
        
        if ((decoded.role === 6 || decoded.role === 7) && !hasCheckedReauth) {
          const tokenIssueTime = new Date(decoded.iat * 1000);
          const updateDate = new Date(ROLE_67_UPDATE_DATE);

          if (tokenIssueTime < updateDate) {
            // 업데이트 이전에 발급된 토큰이면 삭제하고 재로그인 강제
            localStorage.removeItem("token");
            sessionStorage.removeItem("token");
            // 강제 재로그인 완료 표시 (다음 로그인 시에는 체크 안함)
            localStorage.setItem("role67_reauth_checked", "true");
            console.warn("클라이언트 관련 업데이트로 인해 재로그인이 필요합니다.");
            navigate("/login");
            return;
          } else {
            // 체크 완료 표시 (영구적으로 더 이상 체크하지 않음)
            localStorage.setItem("role67_reauth_checked", "true");
          }
        }
        
        const userRole = decoded.role;

        // loginUser 상태 설정
        setLoginUser(decoded);

        // 루트 경로("/")로 접근한 경우 권한별 기본 페이지로 리다이렉트
        if (location.pathname === "/") {
          if (userRole === 1 || userRole === 2 || userRole === 3 || userRole === 5 || userRole === 6) {
            navigate("/mainReport"); // DB 및 TM 현황
          } else if (userRole === 4) {
            navigate("/tm/workstatus"); // 담당자 업무현황
          } else if (userRole === 7) {
            navigate("/tm/calendar"); // 예약달력
          }
          return;
        }

        // /pivot 경로는 role 1, 2만 접근 가능
        if (location.pathname.startsWith('/pivot') && userRole !== 1 && userRole !== 2) {
          navigate('/mainReport');
          return;
        }

        // role이 5인 경우 메인보고서만 접근 가능
        if (userRole === 5) {
          const allowedPaths = ["/mainReport", "/login"];
          const isAllowed = allowedPaths.some(path => location.pathname === path);

          if (!isAllowed) {
            navigate("/mainReport");
          }
        }
        // role이 6인 경우 메인보고서, DB리스트, /tm/calendar, 환자별 디테일 페이지 접근 가능
        else if (userRole === 6) {
          const allowedPaths = ["/mainReport", "/dbList", "/tm/calendar", "/login"];
          const isAllowed = allowedPaths.some(path => location.pathname === path) ||
                           location.pathname.startsWith("/tm/customerDetail/");

          if (!isAllowed) {
            navigate("/tm/calendar");
          }
        }
        // role이 7인 경우 예약달력, 환자별 디테일 페이지만 접근 가능
        else if (userRole === 7) {
          const allowedPaths = ["/tm/calendar", "/login"];
          const isAllowed = allowedPaths.some(path => location.pathname === path) ||
                           location.pathname.startsWith("/tm/customerDetail/");

          if (!isAllowed) {
            navigate("/tm/calendar");
          }
        }
      } catch (error) {
        console.error("토큰 디코딩 오류:", error);
        // 토큰이 유효하지 않으면 로그인 페이지로 이동
        navigate("/login");
      }
    }
  }, [location.pathname, navigate]);

    return (
          <Layout>
          <Routes>
        <Route
          path="/login"
          element={<Login />}
        />
        <Route path="/tax" element={<TaxData />} />
        <Route path="/privacy-policy" element={<PrivacyPolicy />} />
        <Route path="/terms-of-service" element={<TermsOfService />} />

        {/* TM 관련 */}
        <Route path="/tm/search" element={<TmMain loginUser={loginUser} />} />
        <Route
          path="/tm/workstatus"
          element={<WorkStatus loginUser={loginUser} />}
        />
        <Route path="/tm/calendar" element={<Calendar loginUser={loginUser} />} />
        <Route
          path="/tm/customerDetail/:customer_id"
          element={<CustomerDetail loginUser={loginUser} />}
        />
        <Route path="/tm/notice" element={<NoticeBoard loginUser={loginUser} />} />
        <Route path="/tm/notice/new" element={<NoticeDetail loginUser={loginUser} />} />
        <Route path="/tm/notice/:id" element={<NoticeDetail loginUser={loginUser} />} />

        {/* 휴가 달력 */}
        <Route path="/vacation" element={<VacationCalendar loginUser={loginUser} />} />

        {/* 지점리스트 */}
        <Route path="/branchList" element={<BranchList loginUser={loginUser} />} />

        {/* 메인보고서 */}
        <Route path="/mainReport" element={<MainReport loginUser={loginUser} />} />

        {/* DB리스트 */}
        <Route
          path="/dbList"
          element={<CustomerDbPage title="접수자 리스트" get_status={1} loginUser={loginUser} />}
        />
  
        {/* 성과리포트 */}
        <Route path="/performanceReport" element={<PerformanceReport loginUser={loginUser} />} />

        {/* 피봇 분석 */}
        <Route path="/pivot" element={<PivotPage loginUser={loginUser} />} />

        {/* 광고비관리 */}
        <Route path="/ad-cost/input" element={<AdvertisingExpenses loginUser={loginUser} />} />
        <Route path="/ad-cost/monitor" element={<AdExpenseStatus loginUser={loginUser} />} />

        {/* 코드생성 */}
        <Route path="/createCode" element={<CreateCode loginUser={loginUser} />} />
        <Route path="/codeList" element={<CreateCodeList loginUser={loginUser} />} />

        {/* 관리자 */}
        <Route path="/admin/listsetting" element={<TabComponent loginUser={loginUser} />} />
        <Route path="/admin/UserManagement" element={<UserManagement loginUser={loginUser} />} />
        <Route path="/admin/metrics" element={<UrlCodeMetrics loginUser={loginUser} />} />
        <Route path="/admin/revenue" element={<Revenue loginUser={loginUser} />} />
        <Route path="/admin/blacklist" element={<Blacklist loginUser={loginUser} />} />

        {/* 휴지통 */}
        <Route
          path="/trashCanData"
          element={<CustomerDbPage title="휴지통" get_status={0} loginUser={loginUser} />}
        />

        <Route path="*" element={<NotFound />} />

        </Routes>
          </Layout>
    );
  }

export default App;