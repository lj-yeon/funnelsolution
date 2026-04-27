# funnelsolution 백엔드 컨벤션

## 폴더 구조 
./backend-folder-structure.md 폴더 구조 참조

## 🔄 라우터 → 컨트롤러 구조

### 라우터

```js
// /routes/userRoutes.js
const express = require("express");
const { getUsers, createUser } = require("../controllers/userController");
const router = express.Router();

router.get("/users", getUsers);
router.post("/users", createUser);

module.exports = router;
```

### 컨트롤러 (계산식 → 호출 → 계산식)

```js
// /controllers/userController.js
const { PrismaClient } = require("@prisma/client");
const prisma = new PrismaClient();

const getUsers = async (req, res) => {
  try {
    // 1. 계산식 (입력 데이터 가공)
    const { page = 1, limit = 20 } = req.query;
    const skip = (parseInt(page) - 1) * parseInt(limit);

    // 2. 호출 (데이터베이스 조회)
    const [users, total] = await Promise.all([
      prisma.user.findMany({ skip, take: parseInt(limit) }),
      prisma.user.count(),
    ]);

    // 3. 계산식 (응답 데이터 가공)
    const totalPages = Math.ceil(total / parseInt(limit));

    res.json({
      success: true,
      data: { users, total, page: parseInt(page), totalPages },
      msg: "조회 성공",
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      msg: "조회 실패",
    });
  }
};

const createUser = async (req, res) => {
  try {
    // 1. 계산식 (유효성 검사 및 데이터 가공)
    const { name, email } = req.body;
    if (!name || !email) {
      return res.status(400).json({
        success: false,
        msg: "필수 필드 누락",
      });
    }

    // 2. 호출 (데이터베이스 생성)
    const newUser = await prisma.user.create({
      data: { name, email },
    });

    // 3. 계산식 (응답 데이터 정제)
    const { id, createdAt } = newUser;

    res.status(201).json({
      success: true,
      data: { id, name, email, createdAt },
      msg: "생성 성공",
    });
  } catch (error) {
    res.status(400).json({
      success: false,
      msg: "생성 실패",
    });
  }
};

module.exports = {
  getUsers,
  createUser,
};
```

## 📤 API 응답 형식

```js
// 성공
{
  "success": true,
  "data": {},
  "msg": "성공 메시지"
}

// 실패
{
  "success": false,
  "msg": "실패 메시지"
}
```

## 🚨 HTTP 상태 코드

| 코드    | 의미           | 사용 시점           |
| ------- | -------------- | ------------------- |
| **200** | 조회/수정 성공 | GET, PUT 성공       |
| **201** | 생성 성공      | POST 성공           |
| **400** | 잘못된 요청    | 유효성 검사 실패    |
| **401** | 인증 실패      | 로그인 필요         |
| **403** | 권한 없음      | 접근 거부           |
| **404** | 리소스 없음    | 데이터 찾을 수 없음 |
| **409** | 데이터 충돌    | 중복 데이터 생성    |
| **500** | 서버 오류      | 예상치 못한 에러    |

### 사용 예시

```js
// 성공
res.status(200).json({ success: true, data: users, msg: "조회 성공" });
res.status(201).json({ success: true, data: newUser, msg: "생성 성공" });

// 에러
res.status(400).json({ success: false, msg: "필수 필드 누락" });
res.status(409).json({ success: false, msg: "이미 존재하는 이메일" });
res.status(500).json({ success: false, msg: "서버 오류" });
```

## 참고사항 

controller 와 model 병합 중 코드가 길어지면 파일을 분리하는 방식