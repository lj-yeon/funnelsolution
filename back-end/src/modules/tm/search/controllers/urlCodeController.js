const prisma = require("../../../../lib/prisma");

const log = (message, userId = null) => {
  const now = new Date().toISOString().replace('T', ' ').substring(0, 19);
  const userInfo = userId ? ` [user:${userId}]` : '';
  console.log(`[${now}] [tm]${userInfo} ${message}`);
};

async function getUrlCodesController(req, res) {
  log('API 호출: GET /tm/search/url-codes', req.userId);
  try {
    const { hospital_id, ad_title } = req.query;

    if (!hospital_id) {
      return res.status(400).json({ success: false, msg: "hospital_id는 필수입니다." });
    }

    const hospitalIdNum = Number(hospital_id);
    if (!Number.isInteger(hospitalIdNum) || hospitalIdNum <= 0) {
      return res.status(400).json({ success: false, msg: "hospital_id는 1 이상의 정수여야 합니다." });
    }

    const where = { hospital_name_id: hospitalIdNum };
    if (ad_title && ad_title.trim()) {
      where.ad_title = { contains: ad_title.trim() };
    }

    const codes = await prisma.url_code_setting.findMany({
      where,
      select: {
        url_code: true,
        ad_title: true,
        hospital_name_url_code_setting_hospital_name_idTohospital_name: {
          select: { name: true },
        },
      },
      orderBy: { created_at: 'desc' },
      take: 20,
    });

    const items = codes.map(c => ({
      url_code: c.url_code,
      ad_title: c.ad_title,
      hospital_name: c.hospital_name_url_code_setting_hospital_name_idTohospital_name?.name || '',
    }));

    res.json({ success: true, data: { items }, msg: "조회 성공" });
  } catch (error) {
    console.error("URL 코드 조회 중 오류:", error);
    res.status(500).json({ success: false, msg: "서버 오류입니다." });
  }
}

module.exports = { getUrlCodesController };
