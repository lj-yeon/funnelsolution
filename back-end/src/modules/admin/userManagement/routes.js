// modules/userManagement/routes.js
const express = require("express");

// 컨벤션에 따른 직접 함수 호출 방식으로 import
const { createUserController } = require("./controllers/createController");
const { getAllUsersController, getCallStaffForChangwonController, getUsersWithInitialController } = require("./controllers/readController");
const { updateUserController } = require("./controllers/updateController");
const { deleteUsersController } = require("./controllers/deleteController");
const { loginController } = require("./controllers/authController");
const { getHospitals } = require("./controllers/hospitalController");

const router = express.Router();

// 사용자 생성 라우트
router.post("/register", createUserController);

// 사용자 조회 라우트
router.get("/list", getAllUsersController);

// 창원 전용: 콜 직원(role 3, 4)이고 관리병원이 창원C(3069)인 계정 리스트 조회
router.get("/call-staff-changwon", getCallStaffForChangwonController);

// 사용자 수정 라우트
router.put("/update", updateUserController);

// 사용자 삭제 라우트 (소프트 딜리트)
router.post("/delete", deleteUsersController);

// 사용자 인증 라우트
router.post("/login", loginController);

// 이니셜이 있는 사용자 조회 라우트
router.get("/users-with-initial", getUsersWithInitialController);

// 병원 리스트 라우트
router.get("/hospitals", getHospitals);

module.exports = router;