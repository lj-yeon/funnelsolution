// modules/mainReport/controllers/revenueController.js
const prisma = require("../../../lib/prisma");

const log = (message, userId = null) => {
  const now = new Date().toISOString().replace('T', ' ').substring(0, 19);
  const userInfo = userId ? ` [user:${userId}]` : '';
  console.log(`[${now}] [mainReport]${userInfo} ${message}`);
};


/**
 * 선택한 병원의 기수들 가져오기
 * @param {Object} req - Express request object
 * @param {Object} res - Express response object
 */
async function getCohortsByHospital(req, res) {
  try {
    const hospitalId = req.query.hospital_name_id;

    if (!hospitalId) {
      return res.status(400).json({
        success: false,
        msg: "hospital_name_id는 필수입니다",
        error: "hospital_name_id is required"
      });
    }

    const cohorts = await prisma.hospital_finance_cohort.findMany({
      where: {
        hospital_name_id: Number(hospitalId),
      },
      select: {
        cohort: true,
        start_date: true,
        end_date: true,
      },
      distinct: ["cohort"],
      orderBy: {
        cohort: "desc",
      },
    });

    res.json(cohorts);
  } catch (error) {
    console.error("Error fetching cohorts by hospital:", error);
    res.status(500).json({
      success: false,
      msg: "기수 목록 조회 중 오류가 발생했습니다",
      error: error.message
    });
  }
}

/**
 * 병원 저장된 기수, 매체 정보 가져오기
 * @param {Object} req - Express request object
 * @param {Object} res - Express response object
 */
async function getHospitalInfo(req, res) {
  try {
    const hospitalId = req.params.id;

    if (!hospitalId) {
      return res.status(400).json({
        success: false,
        msg: "병원 ID가 필요합니다",
        error: "hospital id is required"
      });
    }

    const hospitalInfoRaw = await prisma.hospital_name.findUnique({
      where: { id: Number(hospitalId) },
      select: {
        cohort: true,
        main_media: true,
        sub_media: true,
      },
    });

    if (!hospitalInfoRaw) {
      return res.status(404).json({
        success: false,
        msg: "병원을 찾을 수 없습니다",
        error: "Hospital not found"
      });
    }

    // 문자열 → 숫자 배열 변환
    const parseMedia = (mediaStr) =>
      mediaStr
        ? mediaStr
            .split(",")
            .map((v) => Number(v))
            .filter((v) => !isNaN(v))
        : [];

    const hospitalInfo = {
      cohort: hospitalInfoRaw.cohort,
      main_media: parseMedia(hospitalInfoRaw.main_media),
      sub_media: parseMedia(hospitalInfoRaw.sub_media),
    };

    return res.status(200).json(hospitalInfo);
  } catch (error) {
    console.error("병원 정보 조회 오류:", error);
    return res.status(500).json({
      success: false,
      msg: "병원 정보 조회 중 오류가 발생했습니다",
      error: error.message
    });
  }
}

/**
 * 병원 저장된 기수, 매체 정보 업데이트
 * @param {Object} req - Express request object
 * @param {Object} res - Express response object
 */
async function updateHospitalInfo(req, res) {
  log(`API 호출: PUT /hospital/info/${req.params.id}`, req.userId);
  try {
    const hospitalId = Number(req.params.id);
    const { cohort, main_media, sub_media } = req.body;

    if (!hospitalId) {
      return res.status(400).json({
        success: false,
        msg: "병원 ID가 필요합니다",
        error: "병원 ID가 필요합니다."
      });
    }

    const updated = await prisma.hospital_name.update({
      where: { id: hospitalId },
      data: {
        cohort,
        main_media: Array.isArray(main_media) ? main_media.join(",") : main_media,
        sub_media: Array.isArray(sub_media) ? sub_media.join(",") : sub_media,
      },
    });

    return res.status(200).json({
      success: true,
      msg: "병원 정보가 성공적으로 업데이트되었습니다",
      data: updated
    });
  } catch (error) {
    console.error("병원 정보 업데이트 실패:", error);
    return res.status(500).json({
      success: false,
      msg: "병원 정보 업데이트 중 오류가 발생했습니다",
      error: error.message
    });
  }
}

module.exports = {
  getCohortsByHospital,
  getHospitalInfo,
  updateHospitalInfo,
};