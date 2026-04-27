// modules/pivot/controllers/targetCostController.js
const prisma = require('../../../lib/prisma');

const getTargetCosts = async (req, res) => {
  try {
    const { role } = req;
    if (role !== 1 && role !== 2) {
      return res.status(403).json({ success: false, data: null, msg: '접근 권한이 없습니다.' });
    }
    // 전체 병원 목록 + 목표 단가 (없으면 null)
    const hospitals = await prisma.hospital_name.findMany({
      select: {
        id: true,
        name: true,
        public_name: true,
        hospital_target_db_cost: { select: { target_db_cost: true } },
      },
      orderBy: { name: 'asc' },
    });
    const data = hospitals.map(h => ({
      hospital_name_id: h.id,
      hospital_name: { id: h.id, name: h.name, public_name: h.public_name },
      target_db_cost: h.hospital_target_db_cost?.target_db_cost ?? null,
    }));
    return res.json({ success: true, data, msg: `${data.length}개 병원 조회 완료` });
  } catch (error) {
    console.error('[pivot/target-costs] 조회 오류:', error);
    return res.status(500).json({ success: false, data: null, msg: '목표 단가 조회 중 오류가 발생했습니다.' });
  }
};

const upsertTargetCost = async (req, res) => {
  try {
    const { role } = req;
    if (role !== 1 && role !== 2) {
      return res.status(403).json({ success: false, data: null, msg: '접근 권한이 없습니다.' });
    }
    const { hospital_name_id, target_db_cost } = req.body;
    if (!hospital_name_id || target_db_cost == null) {
      return res.status(400).json({ success: false, data: null, msg: 'hospital_name_id와 target_db_cost가 필요합니다.' });
    }
    const parsedId = Number(hospital_name_id);
    const parsedCost = Math.round(Number(target_db_cost));
    if (isNaN(parsedId) || isNaN(parsedCost)) {
      return res.status(400).json({ success: false, data: null, msg: '유효한 숫자를 입력해주세요.' });
    }
    const result = await prisma.hospital_target_db_cost.upsert({
      where: { hospital_name_id: parsedId },
      update: { target_db_cost: parsedCost, updated_at: new Date() },
      create: { hospital_name_id: parsedId, target_db_cost: parsedCost },
    });
    return res.json({ success: true, data: result, msg: '목표 단가 저장 완료' });
  } catch (error) {
    console.error('[pivot/target-costs] 저장 오류:', error);
    return res.status(500).json({ success: false, data: null, msg: '목표 단가 저장 중 오류가 발생했습니다.' });
  }
};

module.exports = { getTargetCosts, upsertTargetCost };
