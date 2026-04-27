// routes/mainRoute.js
const express = require("express");
const router = express.Router();

// 메인 보고서 모듈 통합 라우트
const mainReportRoutes = require("../modules/mainReport/routes");

// DB 및 TM 현황 모듈 통합 라우트
const branchRoutes = require("../modules/branchList/routes");

// DB리스트 모듈 통합 라우트
const dbListRoutes = require("../modules/dbList/routes");

// 성과 리포트 모듈 통합 라우트
const performanceReportRoutes = require("../modules/performanceReport/routes");

// TM 모듈 통합 라우트
const tmSearchRoutes = require("../modules/tm/search/routes");
const tmWorkStatusRoutes = require("../modules/tm/workStatus/routes");
const tmCustomerDetailRoutes = require("../modules/tm/customerDetail/routes");
const tmCalendarRoutes = require("../modules/tm/calendar/routes");
const tmNoticeRoutes = require("../modules/tm/notice/routes");
const vacationRoutes = require("../modules/vacation/routes");

// 광고비 모듈 통합 라우트
const adexpenseInputRoutes = require("../modules/advertisingExpenses/input/routes");
const adexpenseMonitorRoutes = require("../modules/advertisingExpenses/monitor/routes");

// adSync 모듈 통합 라우트
const adSyncRoutes = require("../modules/adSync/routes");

// 피봇 분석 모듈 라우트
const pivotRoutes = require("../modules/pivot/routes");

// 코드생성 모듈 통합 라우트
const createCodeRoutes = require("../modules/createCode/routes");

// 관리자페이지 모듈 통합 라우트
const adminListsettingRoutes = require("../modules/admin/listsetting/routes");
const adminUserManagementRoutes = require("../modules/admin/userManagement/routes");
const adminBlackListtRoutes = require("../modules/admin/blacklist/routes");
const revenueRoutes = require("../modules/admin/revenue/routes");

// 로그인 모듈 라우트
const loginRoutes = require("../modules/login/routes");

// 알림 모듈 라우트
const notificationRoutes = require("../modules/tm/notifications/routes");

// 알림 크론 작업 테스트용
const { createDailyNotifications, setPrisma } = require("../jobs/notificationJob");
const { PrismaClient } = require("@prisma/client");
const prisma = new PrismaClient();


// 메인 보고서
router.use("/mainreport", mainReportRoutes);

// DB 및 TM 현황
router.use("/branch", branchRoutes);

// DB리스트
router.use("/dbList", dbListRoutes);

// 광고비관리리
router.use("/adexpense", adexpenseInputRoutes);
router.use("/adexpense", adexpenseMonitorRoutes);

// adSync
router.use("/ad-sync", adSyncRoutes);

// 피봇 분석
router.use("/pivot", pivotRoutes);

// 성과리포트
router.use("/report", performanceReportRoutes);

// TM
router.use("/tm-Call", tmSearchRoutes);
router.use("/tm-Main", tmSearchRoutes);
router.use("/tm-main", tmSearchRoutes);
router.use("/tm-search", tmSearchRoutes);
router.use("/tm-workstatus", tmWorkStatusRoutes);
router.use("/tm/customer-detail", tmCustomerDetailRoutes);
router.use("/tm/calendar", tmCalendarRoutes);
router.use("/tm-notice", tmNoticeRoutes);
router.use("/vacation", vacationRoutes);

// 코드생성
router.use("/urlcode", createCodeRoutes);

// 관리자페이지
router.use("/admin/listsetting", adminListsettingRoutes);
router.use("/admin/user-management", adminUserManagementRoutes);
router.use("/admin/blacklist", adminBlackListtRoutes);
router.use("/admin/revenue", revenueRoutes);

// 로그인 모듈 등록 - /api/login 엔드포인트
router.use("", loginRoutes);

// 알림 모듈 등록 - /api/tm/notifications 엔드포인트
router.use("/tm/notifications", notificationRoutes);

// 🔧 테스트용 엔드포인트 - 알림 수동 생성
router.get("/test/create-notifications", async (req, res) => {
  try {
    console.log("🔔 수동 알림 생성 시작...");

    // Prisma 설정 (이미 app.js에서 설정되었지만 안전하게)
    setPrisma(prisma);

    await createDailyNotifications();
    console.log("✅ 알림 생성 완료!");

    res.json({
      success: true,
      message: "알림 생성 완료",
      timestamp: new Date().toISOString()
    });
  } catch (error) {
    console.error("❌ 알림 생성 실패:", error);
    res.status(500).json({
      success: false,
      error: error.message
    });
  }
});

module.exports = router;
