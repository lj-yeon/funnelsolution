const prisma = require("../../../../lib/prisma");

// 타임스탬프 로그 함수
const log = (message, userId = null) => {
  const now = new Date().toISOString().replace('T', ' ').substring(0, 19);
  const userInfo = userId ? ` [user:${userId}]` : '';
  console.log(`[${now}] [tm]${userInfo} ${message}`);
};

// === Data Status Management Functions ===
const updateDataStatusByTmIds = async (customerIds, data_status) => {
  // 1. 실제 존재하는 customer_db id만 추출
  const existingCustomers = await prisma.customer_db.findMany({
    where: { id: { in: customerIds } },
    select: { id: true },
  });
  const existingIds = existingCustomers.map((c) => c.id);

  // 2. 업데이트
  let updated = { count: 0 };
  if (existingIds.length > 0) {
    updated = await prisma.customer_db.updateMany({
      where: { id: { in: existingIds } },
      data: { data_status },
    });
  }

  // 3. 성공/실패 id 분리
  const failedIds = customerIds.filter((id) => !existingIds.includes(id));
  return {
    successIds: existingIds,
    failedIds,
    successCount: updated.count,
    failedCount: failedIds.length,
  };
};

// === Data Status Controller Functions ===
const updateDataStatusByTm = async (req, res) => {
  log('API 호출: PUT /tm/search/delete', req.userId);
  const { ids, data_status } = req.body;
  if (!Array.isArray(ids) || ids.length === 0) {
    return res
      .status(400)
      .json({ error: "업데이트할 TM ID를 제공해야 합니다." });
  }

  try {
    const updated = await updateDataStatusByTmIds(ids, data_status);
    res.json({ message: `${updated.count}개의 데이터가 업데이트되었습니다.` });
  } catch (error) {
    console.error("Error updating data status by TM IDs:", error);
    res.status(500).json({ error: "데이터 업데이트 중 오류가 발생했습니다." });
  }
};

module.exports = {
  updateDataStatusByTmIds,
  updateDataStatusByTm,
};