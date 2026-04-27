// adSync - 미매핑 광고 데이터 조회 컨트롤러
// ad_sync_unmapped 테이블에서 최근 7일치 데이터를 조회합니다.

const prisma = require('../../../lib/prisma');

const log = (message) => {
  const now = new Date().toISOString().replace('T', ' ').substring(0, 19);
  console.log(`[${now}] [adSync/unmapped] ${message}`);
};

// 미매핑 광고 데이터 조회 (최근 7일)
const getUnmapped = async (req, res) => {
  try {
    log('미매핑 광고 데이터 조회 시작');

    const { search = '', page = 1, limit = 10 } = req.query;
    const offset = (parseInt(page) - 1) * parseInt(limit);
    const searchParam = `%${search}%`;

    // 전체 count
    const countResult = await prisma.$queryRaw`
      SELECT COUNT(*) as total
      FROM ad_sync_unmapped
      WHERE created_at >= DATE_SUB(NOW(), INTERVAL 7 DAY)
      AND ad_code LIKE ${searchParam}
    `;
    const total = Number(countResult[0].total);

    // 데이터 조회
    const items = await prisma.$queryRaw`
      SELECT ad_code, spend, DATE_FORMAT(date, '%Y-%m-%d') as date
      FROM ad_sync_unmapped
      WHERE created_at >= DATE_SUB(NOW(), INTERVAL 7 DAY)
      AND ad_code LIKE ${searchParam}
      ORDER BY date DESC, spend DESC
      LIMIT ${parseInt(limit)} OFFSET ${offset}
    `;

    log(`미매핑 광고 데이터 ${items.length}건 조회 완료 (전체 ${total}건)`);

    return res.status(200).json({
      success: true,
      data: {
        items,
        total,
        page: parseInt(page),
        limit: parseInt(limit),
      },
      msg: '미매핑 광고 데이터를 성공적으로 조회했습니다.',
    });
  } catch (error) {
    console.error('미매핑 광고 데이터 조회 오류:', error);
    return res.status(500).json({
      success: false,
      data: null,
      msg: '미매핑 광고 데이터 조회 중 오류가 발생했습니다.',
    });
  }
};

module.exports = {
  getUnmapped,
};
