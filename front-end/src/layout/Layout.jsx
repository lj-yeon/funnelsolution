import React, { useState } from "react";

import SideMenu from "./SideMenu";
import Header from "./Header";
import "./layout.css";
import { useLocation } from "react-router-dom";

function Layout({ children }) {
  const location = useLocation();
  // 모바일(768px 이하)이면 기본으로 닫힌 상태, 데스크톱이면 열린 상태
  const [isSidebarOpen, setIsSidebarOpen] = useState(window.innerWidth > 768);

  const isTaxPage = location.pathname === "/tax";
  const isLoginPage = location.pathname === "/login";
  const isPrivacyPage = location.pathname === "/privacy-policy";
  const isTermsPage = location.pathname === "/terms-of-service";

  return (
    <div className="layout">
      {!isTaxPage && !isLoginPage && !isPrivacyPage && !isTermsPage && <SideMenu isSidebarOpen={isSidebarOpen} setIsSidebarOpen={setIsSidebarOpen} />}
      {!isTaxPage && !isLoginPage && !isPrivacyPage && !isTermsPage && <Header isSidebarOpen={isSidebarOpen} setIsSidebarOpen={setIsSidebarOpen} />}
      <div className={isLoginPage ? "main login-page" : (isPrivacyPage || isTermsPage) ? "main public-page" : "main"}>
        <div className="content">
          {children}
        </div>
      </div>
    </div>
  );
}

export default Layout;
