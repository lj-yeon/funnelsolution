import React, { useEffect, useState, useCallback } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { jwtDecode } from "jwt-decode";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import {
  faChartLine,
  faBuilding,
  faDatabase,
  faDollarSign,
  faChartBar,
  faUsers,
  faCode,
  faTrash,
  faEye,
  faCalendarDays,
  faBullhorn,
  faList,
  faBan,
  faUsersCog,
  faCoins,
  faChartPie,
  faAngleRight,
  faBars
} from "@fortawesome/free-solid-svg-icons";
import AlertModal from "../components/AlertModal";

function SideMenu({ isSidebarOpen, setIsSidebarOpen }) {
  const [userRole, setUserRole] = useState(null);
  const [userId, setUserId] = useState(null);
  const [hospitalNameId, setHospitalNameId] = useState(null);
  const [openIndexes, setOpenIndexes] = useState({});
  const [modals, setModals] = useState({ isOpen: false, navigateTo: null });
  const [isInitialized, setIsInitialized] = useState(false);
  const [isMobile, setIsMobile] = useState(window.innerWidth <= 768);
  const location = useLocation();
  const navigate = useNavigate();

  // 모바일 여부 체크
  useEffect(() => {
    const handleResize = () => {
      setIsMobile(window.innerWidth <= 768);
    };
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  const handleCloseModal = () => {
    setModals({ isOpen: false, navigateTo: null });
  };

  const handleNavigation = (e, path, hasSubMenu) => {
    // 서브메뉴가 있는 경우에는 토글만 하고 네비게이션하지 않음
    if (hasSubMenu) {
      e.preventDefault();
      return; // 서브메뉴 토글은 별도로 처리됨
    }

    // 조건에 따라 기본 동작 방지
    if (
      location.pathname.includes("/tm/customerDetail") &&
      path !== location.pathname
    ) {
      e.preventDefault(); // '/tm/customerDetail' 페이지에 있을 때만 기본 동작을 방지
      setModals({ isOpen: true, navigateTo: path });
    } else {
      navigate(path); // 서브메뉴가 없으면 지정된 경로로 즉시 이동
      // 모바일에서 메뉴 클릭 시 사이드바 닫기
      if (isMobile) {
        setIsSidebarOpen(false);
      }
    }
  };

  const toggleSubMenu = (index) => {
    setOpenIndexes((prevState) => ({
      ...prevState,
      [index]: !prevState[index],
    }));
  };

  // 메뉴 아이콘 매핑
  const getMenuIcon = (path) => {
    const iconMap = {
      "/mainReport": faChartLine,
      "/branchList": faBuilding,
      "/dbList": faDatabase,
      "/ad-cost/input": faDollarSign,
      "/ad-cost/monitor": faEye,
      "/performanceReport": faChartBar,
      "/pivot": faChartPie,
      "/tm/search": faUsers,
      "/tm/workstatus": faUsersCog,
      "/tm/calendar": faCalendarDays,
      "/tm/notice": faBullhorn,
      "/vacation": faCalendarDays,
      "/createCode": faCode,
      "/codeList": faList,
      "/admin/listsetting": faList,
      "/admin/blacklist": faBan,
      "/admin/UserManagement": faUsersCog,
      "/admin/revenue": faCoins,
      "/admin/metrics": faChartPie,
      "/trashCanData": faTrash
    };
    return iconMap[path] || faAngleRight;
  };

  // 권한별 메뉴 구조 정의
  const getMenuItemsByRole = (role, hospitalNameId) => {
    // Role 1: 모든 메뉴
    const role1MenuItems = [
      { title: "메인보고서", path: "/mainReport" },
      { title: "DB 및 TM 현황", path: "/branchList" },
      { title: "DB리스트", path: "/dbList" },
      {
        title: "광고비관리",
        path: "/ad-cost/input",
        subMenu: [
          { title: "광고비입력", path: "/ad-cost/input" },
          { title: "광고비 소진 현황", path: "/ad-cost/monitor" },
        ],
      },
      { title: "성과 리포트", path: "/performanceReport" },
      { title: "피봇 분석", path: "/pivot" },
      {
        title: "TM",
        path: "/tm/search",
        subMenu: [
          { title: "검색 및 분배", path: "/tm/search" },
          { title: "담당자 업무 현황", path: "/tm/workstatus" },
          { title: "예약달력", path: "/tm/calendar" },
          { title: "공지", path: "/tm/notice" },
        ],
      },
      {
        title: "코드 관리",
        path: "/createCode",
        subMenu: [
          { title: "코드 생성", path: "/createCode" },
          { title: "코드 목록", path: "/codeList" },
        ],
      },
      {
        title: "관리자 페이지",
        path: "/admin/listsetting",
        subMenu: [
          { title: "병원/이벤트/매체 리스트", path: "/admin/listsetting" },
          { title: "블랙리스트", path: "/admin/blacklist" },
          { title: "계정관리", path: "/admin/UserManagement" },
          { title: "매출 및 실비 설정", path: "/admin/revenue" },
          { title: "DB 개수", path: "/admin/metrics" },
        ],
      },
      { title: "휴가 달력", path: "/vacation" },
      { title: "휴지통", path: "/trashCanData" },
    ];

    // Role 2: 매출 및 실비 설정 제외
    const role2MenuItems = [
      { title: "메인보고서", path: "/mainReport" },
      { title: "DB 및 TM 현황", path: "/branchList" },
      { title: "DB리스트", path: "/dbList" },
      {
        title: "광고비관리",
        path: "/ad-cost/input",
        subMenu: [
          { title: "광고비입력", path: "/ad-cost/input" },
          { title: "광고비 소진 현황", path: "/ad-cost/monitor" },
        ],
      },
      { title: "성과 리포트", path: "/performanceReport" },
      { title: "피봇 분석", path: "/pivot" },
      {
        title: "TM",
        path: "/tm/search",
        subMenu: [
          { title: "검색 및 분배", path: "/tm/search" },
          { title: "담당자 업무 현황", path: "/tm/workstatus" },
          { title: "예약달력", path: "/tm/calendar" },
          { title: "공지", path: "/tm/notice" },
        ],
      },
      {
        title: "코드 관리",
        path: "/createCode",
        subMenu: [
          { title: "코드 생성", path: "/createCode" },
          { title: "코드 목록", path: "/codeList" },
        ],
      },
      {
        title: "관리자 페이지",
        path: "/admin/listsetting",
        subMenu: [
          { title: "병원/이벤트/매체 리스트", path: "/admin/listsetting" },
          { title: "블랙리스트", path: "/admin/blacklist" },
          { title: "계정관리", path: "/admin/UserManagement" },
          // 매출 및 실비 설정 제외
          { title: "DB 개수", path: "/admin/metrics" },
        ],
      },
      { title: "휴가 달력", path: "/vacation" },
      { title: "휴지통", path: "/trashCanData" },
    ];

    // Role 3: 메인보고서 및 TM 관련 메뉴
    const role3MenuItems = [
      { title: "메인 보고서", path: "/mainReport" },
      {
        title: "TM",
        path: "/tm/search",
        subMenu: [
          { title: "검색 및 분배", path: "/tm/search" },
          { title: "담당자 업무 현황", path: "/tm/workstatus" },
          { title: "예약달력", path: "/tm/calendar" },
          { title: "공지", path: "/tm/notice" },
        ],
      },
      { title: "휴가 달력", path: "/vacation" },
    ];

    // Role 4: TM 메뉴 (검색 및 분배 제외)
    const role4MenuItems = [
      {
        title: "TM",
        path: "/tm/workstatus",
        subMenu: [
          { title: "담당자 업무 현황", path: "/tm/workstatus" },
          { title: "예약달력", path: "/tm/calendar" },
          { title: "공지", path: "/tm/notice" },
        ],
      },
      { title: "휴가 달력", path: "/vacation" },
    ];

    // 창원 전용 메뉴 (hospital_name_id 3069) - 검색 및 분배 추가, 공지 제거
    const changwonMenuItems = [
      {
        title: "TM",
        path: "/tm/search",
        subMenu: [
          { title: "검색 및 분배", path: "/tm/search" },
          { title: "담당자 업무 현황", path: "/tm/workstatus" },
          { title: "예약달력", path: "/tm/calendar" },
        ],
      },
    ];

    // 창원 전용: hospital_name_id가 3069인 경우 특별 메뉴 적용
    if (hospitalNameId === 3069) {
      return changwonMenuItems;
    }

    // Role 5: 메인보고서만
    const role5MenuItems = [
      { title: "메인보고서", path: "/mainReport" },
    ];

    // Role 6: 메인보고서, DB리스트, 예약달력
    const role6MenuItems = [
      { title: "메인보고서", path: "/mainReport" },
      { title: "DB리스트", path: "/dbList" },
      { title: "예약달력", path: "/tm/calendar" },
    ];

    // Role 7: 예약달력만
    const role7MenuItems = [
      { title: "예약달력", path: "/tm/calendar" },
    ];

    switch(role) {
      case 1:
        return role1MenuItems;
      case 2:
        return role2MenuItems;
      case 3:
        return role3MenuItems;
      case 4:
        return role4MenuItems;
      case 5:
        return role5MenuItems;
      case 6:
        return role6MenuItems;
      case 7:
        return role7MenuItems;
      default:
        return [];
    }
  };

  // 토큰에서 role 및 user_id 정보 가져오기
  useEffect(() => {
    const token = localStorage.getItem("token");
    if (token) {
      try {
        const decoded = jwtDecode(token);
        setUserRole(decoded.role || null);
        setUserId(decoded.user_id || null);
        setHospitalNameId(decoded.hospital_name_id || null);
      } catch (error) {
        console.error("토큰 디코딩 오류:", error);
      }
    }
  }, []);

  // role 및 hospitalNameId에 따른 메뉴 아이템 가져오기
  const menuItems = getMenuItemsByRole(userRole, hospitalNameId);

  const isMainMenuActive = useCallback((menu) => {
    // 정확히 메인 메뉴 경로와 일치하는 경우
    if (location.pathname === menu.path) {
      return true;
    }
    // 서브메뉴 중 하나와 일치하는 경우
    if (menu.subMenu && menu.subMenu.some((subItem) => location.pathname === subItem.path)) {
      return true;
    }
    // 경로가 메인 메뉴 경로로 시작하는 경우 (하위 경로 포함)
    if (menu.path !== "/" && location.pathname.startsWith(menu.path)) {
      return true;
    }
    return false;
  }, [location.pathname]);

  // 서브메뉴가 있는 메인 메뉴의 경우 자동으로 확장 상태로 만들기
  useEffect(() => {
    if (!isInitialized && menuItems.length > 0) {
      const newOpenIndexes = {};
      menuItems.forEach((item, index) => {
        if (item.subMenu) {
          newOpenIndexes[index] = true;
        }
      });
      setOpenIndexes(newOpenIndexes);
      setIsInitialized(true);
    }
  }, [menuItems, isInitialized]);

  // 로그인 페이지 여부 확인
  const isLoginPage = location.pathname === "/login";

  if (isLoginPage) return null; // 로그인 페이지면 SideMenu를 렌더링하지 않음

  return (
    <>
      {/* 모바일 오버레이 */}
      {isMobile && isSidebarOpen && (
        <div
          className="sidebar-overlay"
          onClick={() => setIsSidebarOpen(false)}
          aria-label="메뉴 닫기"
        />
      )}

      <nav className={isSidebarOpen ? 'sidebar-open' : 'sidebar-collapsed'}>
        {modals.isOpen && (
          <AlertModal
            message={`현재 페이지에서 나가시겠습니까?\n 변경 사항이 저장되지 않을 수 있습니다.`}
            onConfirm={() => {
              navigate(modals.navigateTo);
              handleCloseModal();
            }}
            onCancel={handleCloseModal}
          />
        )}

      <div className="sidebar-header">
        <button
          className="sidebar-toggle-btn"
          onClick={() => setIsSidebarOpen(!isSidebarOpen)}
          aria-label="사이드바 토글"
        >
          <FontAwesomeIcon icon={faBars} />
        </button>
      </div>

      <div className="sidebar-content">
        <div className="sidebar-group">
          <ul className="sidebar-menu">
            {menuItems.map((item, index) => {
              const isActive = isMainMenuActive(item);

              return (
                <li key={index} className="sidebar-menu-item">
                  {item.subMenu ? (
                    <>
                      {isSidebarOpen ? (
                        <button
                          onClick={(e) => {
                            e.preventDefault();
                            toggleSubMenu(index);
                          }}
                          className={`sidebar-menu-button ${isActive ? 'active' : ''}`}
                        >
                          <span className="menu-icon">
                            <FontAwesomeIcon icon={getMenuIcon(item.path)} />
                          </span>
                          <span className="menu-title">{item.title}</span>
                          <span className={`submenu-indicator ${openIndexes[index] ? 'expanded' : ''}`}>
                            <FontAwesomeIcon icon={faAngleRight} />
                          </span>
                        </button>
                      ) : (
                        <Link
                          to={item.path}
                          onClick={(e) => {
                            handleNavigation(e, item.path, false);
                          }}
                          className={`sidebar-menu-button ${isActive ? 'active' : ''}`}
                        >
                          <span className="menu-icon">
                            <FontAwesomeIcon icon={getMenuIcon(item.path)} />
                          </span>
                          <span className="menu-title">{item.title}</span>
                        </Link>
                      )}
                    </>
                  ) : (
                    <Link
                      to={item.path}
                      onClick={(e) => {
                        handleNavigation(e, item.path, item.subMenu);
                      }}
                      className={`sidebar-menu-button ${isActive ? 'active' : ''}`}
                    >
                      <span className="menu-icon">
                        <FontAwesomeIcon icon={getMenuIcon(item.path)} />
                      </span>
                      <span className="menu-title">{item.title}</span>
                    </Link>
                  )}
                  {item.subMenu && isSidebarOpen && (
                    <ul
                      className={`sidebar-submenu ${openIndexes[index] ? 'expanded' : 'collapsed'}`}
                    >
                      {item.subMenu.map((subItem, subIndex) => {
                        const isSubActive = location.pathname === subItem.path;
                        return (
                          <li key={subIndex} className="sidebar-submenu-item">
                            <Link
                              to={subItem.path}
                              className={`sidebar-submenu-button ${isSubActive ? 'active' : ''}`}
                              onClick={(e) => {
                                handleNavigation(e, subItem.path);
                              }}
                            >
                              <span className="submenu-icon">
                                <FontAwesomeIcon icon={getMenuIcon(subItem.path)} />
                              </span>
                              <span className="submenu-title">{subItem.title}</span>
                            </Link>
                          </li>
                        );
                      })}
                    </ul>
                  )}
                </li>
              );
            })}
          </ul>
        </div>
      </div>
    </nav>
    </>
  );
}

export default SideMenu;