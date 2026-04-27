const prisma = require("../../../../lib/prisma");

// 타임스탬프 로그 함수
const log = (message, userId = null) => {
  const now = new Date().toISOString().replace('T', ' ').substring(0, 19);
  const userInfo = userId ? ` [user:${userId}]` : '';
  console.log(`[${now}] [tm]${userInfo} ${message}`);
};

// === Customer Management Functions ===
const addCustomer = async (selectedDate, name, landingCode, phone) => {
  // landingCode가 url_code_setting 테이블의 url_code와 일치하는지 확인
  const urlCodeSetting = await prisma.url_code_setting.findUnique({
    where: { url_code: landingCode },
  });

  if (!urlCodeSetting) {
    throw new Error("일치하는 랜딩 코드가 없습니다.");
  }

  // selectedDate에 9시간 추가 (UTC 기준)
  const adjustedDate = new Date(selectedDate);
  adjustedDate.setHours(adjustedDate.getHours() + 9);

  // 일치하는 url_code가 있다면 customer_db에 데이터 추가
  const newCustomer = await prisma.customer_db.create({
    data: {
      name,
      phone,
      date: adjustedDate,
      url_code: landingCode,
      url_code_setting_id: urlCodeSetting.id,
      data_status: 1,
    },
  });

  return newCustomer;
};

// === Customer Controller Functions ===
const addDBController = async (req, res) => {
  log('API 호출: POST /tm/search/simpledb', req.userId);
  const { selectedDate, name, landingCode, phone } = req.body;

  try {
    const newCustomer = await addCustomer(
      selectedDate,
      name,
      landingCode,
      phone
    );

    // 데이터 추가 성공 응답
    res.status(201).json({
      message: "데이터가 성공적으로 추가되었습니다.",
      data: newCustomer,
    });
  } catch (error) {
    console.error("고객 데이터 추가 중 오류:", error.message);
    if (error.message.includes("랜딩 코드가 없습니다")) {
      res.status(404).json({ error: error.message });
    } else {
      res
        .status(500)
        .json({ error: "고객 데이터를 추가하는 데 실패했습니다." });
    }
  }
};

module.exports = {
  addCustomer,
  addDBController,
};