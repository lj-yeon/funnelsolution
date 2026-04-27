// 광고비 입력 - 생성 관련 컨트롤러
// 광고비 데이터의 생성 기능을 제공합니다.

const prisma = require("../../../../lib/prisma");

const log = (message, userId = null) => {
  const now = new Date().toISOString().replace('T', ' ').substring(0, 19);
  const userInfo = userId ? ` [user:${userId}]` : '';
  console.log(`[${now}] [advertisingExpenses/input]${userInfo} ${message}`);
};


// 한국 시간 가져오기 유틸리티 함수
function getKoreanTime() {
  // 현재 UTC 시간을 기준으로 한국 시간(UTC+9) 계산
  const now = new Date();
  const koreanTime = new Date(now.getTime() + (9 * 60 * 60 * 1000));
  return koreanTime;
}

// 새로운 광고비 데이터 생성 (인증 필요)
const createExpense = async (req, res) => {
  log('API 호출: POST /new', req.userId);
  try {
    // 1. 계산식: 요청 데이터 및 사용자 ID 추출, 유효성 검사
    const newAdSpendingData = req.body;
    const user_id = req.userId; // authMiddleware에서 설정된 userId 사용

    const validationError = validateExpenseData(newAdSpendingData);
    if (validationError) {
      return res.status(400).json({
        success: false,
        data: null,
        msg: validationError,
      });
    }

    // 2. 호출: 광고비 데이터 생성
    const newAdSpending = await prisma.ad_spending.create({
      data: {
        user_id: Number(user_id),
        url_code_setting_id: newAdSpendingData.url_code_setting_id,
        ad_spend: parseFloat(newAdSpendingData.ad_spend),
        spend_date: new Date(newAdSpendingData.spend_date),
        created_at: getKoreanTime(),
        updated_at: getKoreanTime(),
        hospital_name_id: newAdSpendingData.hospital_name_id || null,
        hospital_display_name: newAdSpendingData.hospital_name || null,
      },
    });

    // 3. 계산식: 응답 데이터 가공
    return res.status(201).json({
      success: true,
      data: {
        id: newAdSpending.id,
        url_code_setting_id: newAdSpending.url_code_setting_id,
        ad_spend: newAdSpending.ad_spend,
        spend_date: newAdSpending.spend_date,
        hospital_display_name: newAdSpending.hospital_display_name,
        created_at: newAdSpending.created_at,
      },
      msg: "광고비가 성공적으로 생성되었습니다.",
    });
  } catch (error) {
    console.error("광고비 생성 오류:", error);
    
    // 데이터베이스 제약 조건 위반 처리
    if (error.code === 'P2002') {
      return res.status(409).json({
        success: false,
        data: null,
        msg: "이미 존재하는 광고비 데이터입니다.",
      });
    }

    if (error.code === 'P2003') {
      return res.status(400).json({
        success: false,
        data: null,
        msg: "유효하지 않은 참조 데이터입니다.",
      });
    }

    return res.status(500).json({
      success: false,
      data: null,
      msg: "광고비 생성 중 오류가 발생했습니다.",
    });
  }
};

// 광고비 데이터 유효성 검사 함수
function validateExpenseData(data) {
  if (!data.url_code_setting_id) {
    return "URL 코드 설정 ID가 필요합니다.";
  }

  if (!data.ad_spend) {
    return "광고비 금액이 필요합니다.";
  }

  const adSpend = parseFloat(data.ad_spend);
  if (isNaN(adSpend) || adSpend < 0) {
    return "광고비 금액은 0 이상의 숫자여야 합니다.";
  }

  if (!data.spend_date) {
    return "소진 날짜가 필요합니다.";
  }

  const spendDate = new Date(data.spend_date);
  if (isNaN(spendDate.getTime())) {
    return "유효한 소진 날짜 형식이 필요합니다.";
  }

  // 미래 날짜 체크
  const today = new Date();
  today.setHours(23, 59, 59, 999); // 오늘 끝까지 허용
  if (spendDate > today) {
    return "소진 날짜는 오늘 이후로 설정할 수 없습니다.";
  }

  return null; // 유효성 검사 통과
}

// 엑셀 데이터 대량 업로드 (인증 필요)
const uploadAdSpends = async (req, res) => {
  log('API 호출: POST /upload', req.userId);
  try {
    // 1. 계산식: 요청 데이터 및 사용자 ID 추출, 유효성 검사
    const data = req.body;
    const user_id = req.userId; // authMiddleware에서 설정된 userId 사용

    if (!Array.isArray(data) || data.length === 0) {
      return res.status(400).json({
        success: false,
        data: null,
        msg: "요청 데이터는 비어있지 않은 배열이어야 합니다.",
      });
    }

    // 2. 사전 검증: 모든 데이터를 먼저 검증하여 문제가 있는 항목 수집
    const validationErrors = [];
    const validatedData = [];

    for (const item of data) {
      const { ad_title, ad_spend, spend_date } = item;

      try {
        // 기본 필수 값 검증
        if (!ad_title) {
          throw new Error(`광고제목`);
        }
        if (ad_spend === null || ad_spend === undefined || ad_spend === '') {
          throw new Error(`광고비 금액`);
        }
        if (!spend_date) {
          throw new Error(`소진 날짜`);
        }

        // url_code_setting 조회
        const urlCodeSetting = await prisma.url_code_setting.findFirst({
          where: { ad_title },
          select: {
            id: true,
            hospital_name_id: true,
          },
        });

        if (!urlCodeSetting) {
          throw new Error(`등록되지 않은 광고`);
        }

        // hospital_name 테이블에서 이름 가져오기
        const hospitalName = await prisma.hospital_name.findFirst({
          where: { id: urlCodeSetting.hospital_name_id },
          select: { name: true },
        });

        if (!hospitalName) {
          throw new Error(`병원 정보를 찾을 수 없습니다.`);
        }

        // 날짜 변환 검증
        let dateValue;
        if (typeof spend_date === "number") {
          dateValue = new Date((spend_date - 25569) * 86400000);
        } else if (typeof spend_date === "string") {
          dateValue = new Date(spend_date);
        } else {
          throw new Error(`잘못된 날짜 형식입니다.`);
        }

        if (isNaN(dateValue.getTime())) {
          throw new Error(`유효하지 않은 날짜입니다.`);
        }

        // 검증 통과한 데이터 저장
        validatedData.push({
          ad_title,
          url_code_setting_id: urlCodeSetting.id,
          ad_spend: parseFloat(ad_spend),
          spend_date: dateValue,
          hospital_name_id: urlCodeSetting.hospital_name_id,
          hospital_display_name: hospitalName.name,
        });
      } catch (error) {
        validationErrors.push({
          ad_title: ad_title || '알 수 없는 광고제목',
          error: error.message
        });
      }
    }

    // 검증 오류가 있으면 전체 중단
    if (validationErrors.length > 0) {
      const errorDetails = validationErrors.map(err => `${err.ad_title}: ${err.error}`);
      throw new Error(`엑셀 파일 업로드에 실패했습니다.\n아래 오류를 확인 후 재업로드 해주세요.\n\n${errorDetails.join('\n')}`);
    }

    // 3. 트랜잭션으로 일괄 저장
    const results = await prisma.$transaction(async (tx) => {
      const koreanTime = getKoreanTime();
      const createdItems = [];

      for (const item of validatedData) {
        const newAdSpending = await tx.ad_spending.create({
          data: {
            user_id,
            url_code_setting_id: item.url_code_setting_id,
            ad_spend: item.ad_spend,
            spend_date: item.spend_date,
            hospital_name_id: item.hospital_name_id,
            hospital_display_name: item.hospital_display_name,
            created_at: koreanTime,
            updated_at: koreanTime,
          },
        });
        createdItems.push(newAdSpending);
      }

      return createdItems;
    });

    // 3. 계산식: 전체 성공 결과 반환
    return res.status(201).json({
      success: true,
      data: {
        created_count: results.length,
        items: results,
      },
      msg: `${results.length}건의 광고비 데이터가 성공적으로 업로드되었습니다.`,
    });
  } catch (error) {
    console.error("엑셀 업로드 오류:", error);
    return res.status(500).json({
      success: false,
      data: null,
      msg: error.message || "엑셀 데이터 업로드 중 오류가 발생했습니다.",
    });
  }
};

module.exports = {
  createExpense,
  uploadAdSpends,
};