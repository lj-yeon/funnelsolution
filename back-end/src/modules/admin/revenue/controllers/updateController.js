const prisma = require("../../../../lib/prisma");

const log = (message, userId = null) => {
  const now = new Date().toISOString().replace('T', ' ').substring(0, 19);
  const userInfo = userId ? ` [user:${userId}]` : '';
  console.log(`[${now}] [admin]${userInfo} ${message}`);
};

/**
 * 관리자 매출 및 실비 설정 - 수정 관련 컨트롤러
 * - 병원 재정 데이터 수정
 * - 병원 기수(코호트) 재정 데이터 수정
 * - 병원 정보 수정 (기수, 주매체, 서브매체)
 */

// 한국 시간으로 변환
const getKoreanTime = () => {
  const currentTime = new Date();
  currentTime.setHours(currentTime.getHours() + 9);
  return currentTime.toISOString();
};

// 데이터의 숫자 변환 가능한 필드를 자동 변환
const transformDataToNumbers = (data) => {
  return Object.entries(data).reduce((acc, [key, value]) => {
    acc[key] = isNaN(value) ? value : parseInt(value, 10);
    return acc;
  }, {});
};

// 병원 재정 데이터 수정
const updateHospitalFinance = async (req, res) => {
  log('API 호출: PUT /admin/revenue/list/:id', req.userId);
  try {
    // 1. 계산식: 파라미터 및 데이터 검증
    const { id } = req.params;
    const data = req.body;

    if (!id || !data) {
      return res.status(400).json({
        success: false,
        data: null,
        msg: "ID와 수정할 데이터가 필요합니다.",
      });
    }

    // 데이터 변환: 숫자로 변환 가능한 값은 변환
    const transformedData = transformDataToNumbers(data);

    // 2. 호출: 병원 재정 데이터 수정
    const updatedFinance = await prisma.hospital_finance.update({
      where: {
        id: Number(id),
      },
      data: transformedData,
    });

    // 3. 계산식: 응답 데이터 구성
    return res.status(200).json({
      success: true,
      data: updatedFinance,
      msg: "병원 재정 데이터가 성공적으로 수정되었습니다.",
    });
  } catch (error) {
    console.error("병원 재정 데이터 수정 오류:", error);
    
    if (error.code === 'P2025') {
      return res.status(404).json({
        success: false,
        data: null,
        msg: "수정할 병원 재정 데이터를 찾을 수 없습니다.",
      });
    }

    return res.status(500).json({
      success: false,
      data: null,
      msg: "병원 재정 데이터 수정 중 오류가 발생했습니다.",
    });
  }
};

// 병원 기수(코호트) 재정 데이터 수정
const updateHospitalFinanceCohort = async (req, res) => {
  log('API 호출: PUT /admin/revenue/cohort/list/:id', req.userId);
  try {
    // 1. 계산식: 파라미터 및 데이터 검증
    const { id } = req.params;
    const data = req.body;

    if (!id || !data) {
      return res.status(400).json({
        success: false,
        data: null,
        msg: "ID와 수정할 데이터가 필요합니다.",
      });
    }

    // 날짜 유효성 검사
    if (data.start_date && data.end_date) {
      const startDate = new Date(data.start_date);
      const endDate = new Date(data.end_date);

      if (startDate >= endDate) {
        return res.status(400).json({
          success: false,
          data: null,
          msg: "마감날짜는 시작날짜보다 늦은 날짜로 설정해야 합니다.",
        });
      }
    }

    // start_date만 수정하는 경우, 기존 end_date와 비교
    if (data.start_date && !data.end_date) {
      const existingData = await prisma.hospital_finance_cohort.findUnique({
        where: { id: Number(id) },
        select: { end_date: true }
      });

      if (existingData && existingData.end_date) {
        const startDate = new Date(data.start_date);
        const endDate = new Date(existingData.end_date);

        if (startDate >= endDate) {
          return res.status(400).json({
            success: false,
            data: null,
            msg: "시작날짜는 기존 마감날짜보다 빠른 날짜로 설정해야 합니다.",
          });
        }
      }
    }

    // end_date만 수정하는 경우, 기존 start_date와 비교
    if (data.end_date && !data.start_date) {
      const existingData = await prisma.hospital_finance_cohort.findUnique({
        where: { id: Number(id) },
        select: { start_date: true }
      });

      if (existingData && existingData.start_date) {
        const startDate = new Date(existingData.start_date);
        const endDate = new Date(data.end_date);

        if (endDate <= startDate) {
          return res.status(400).json({
            success: false,
            data: null,
            msg: "마감날짜는 시작날짜보다 늦은 날짜로 설정해야 합니다.",
          });
        }
      }
    }

    // 2. 호출: 기수 재정 데이터 수정
    const updatedFinance = await prisma.hospital_finance_cohort.update({
      where: {
        id: Number(id),
      },
      data: {
        ...data,
        updated_at: getKoreanTime(),
      },
    });

    // 3. 계산식: 응답 데이터 구성
    return res.status(200).json({
      success: true,
      data: updatedFinance,
      msg: "기수 재정 데이터가 성공적으로 수정되었습니다.",
    });
  } catch (error) {
    console.error("기수 재정 데이터 수정 오류:", error);

    if (error.code === 'P2025') {
      return res.status(404).json({
        success: false,
        data: null,
        msg: "수정할 기수 재정 데이터를 찾을 수 없습니다.",
      });
    }

    return res.status(500).json({
      success: false,
      data: null,
      msg: "기수 재정 데이터 수정 중 오류가 발생했습니다.",
    });
  }
};

// 병원 정보 수정 (기수, 주매체, 서브매체)
const updateHospitalInfo = async (req, res) => {
  log('API 호출: PUT /admin/revenue/hospital/info/:id', req.userId);
  try {
    // 1. 계산식: 파라미터 및 데이터 검증
    const hospitalId = Number(req.params.id);
    const { cohort, main_media, sub_media } = req.body;

    if (!hospitalId) {
      return res.status(400).json({
        success: false,
        data: null,
        msg: "병원 ID가 필요합니다.",
      });
    }

    // 매체 데이터 변환 (배열 → 문자열)
    const updateData = {
      cohort,
      main_media: Array.isArray(main_media) ? main_media.join(",") : main_media,
      sub_media: Array.isArray(sub_media) ? sub_media.join(",") : sub_media,
    };

    // 2. 호출: 병원 정보 수정
    const updated = await prisma.hospital_name.update({
      where: { id: hospitalId },
      data: updateData,
    });

    // 3. 계산식: 응답 데이터 구성
    return res.status(200).json({
      success: true,
      data: updated,
      msg: "병원 정보가 성공적으로 수정되었습니다.",
    });
  } catch (error) {
    console.error("병원 정보 수정 오류:", error);
    
    if (error.code === 'P2025') {
      return res.status(404).json({
        success: false,
        data: null,
        msg: "수정할 병원 정보를 찾을 수 없습니다.",
      });
    }

    return res.status(500).json({
      success: false,
      data: null,
      msg: "병원 정보 수정 중 오류가 발생했습니다.",
    });
  }
};

module.exports = {
  updateHospitalFinance,
  updateHospitalFinanceCohort,
  updateHospitalInfo,
};