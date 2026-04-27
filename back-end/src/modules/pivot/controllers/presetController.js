// modules/pivot/controllers/presetController.js
const prisma = require('../../../lib/prisma');

const log = (message, userId = null) => {
  const now = new Date().toISOString().replace('T', ' ').substring(0, 19);
  const userInfo = userId ? ` [user:${userId}]` : '';
  console.log(`[${now}] [pivot/preset]${userInfo} ${message}`);
};

// GET /api/pivot/presets - 전체 공유 프리셋 목록
const getPresets = async (req, res) => {
  try {
    const { role, userId } = req;

    if (role !== 1 && role !== 2) {
      return res.status(403).json({ success: false, data: null, msg: '접근 권한이 없습니다.' });
    }

    const presets = await prisma.pivot_preset.findMany({
      include: { user: { select: { name: true } } },
      orderBy: { created_at: 'desc' },
    });

    log(`프리셋 목록 조회 완료: ${presets.length}개`, userId);

    return res.json({ success: true, data: presets, msg: `${presets.length}개 프리셋 조회 완료` });
  } catch (error) {
    console.error('[pivot/preset] getPresets 오류:', error);
    return res.status(500).json({
      success: false,
      data: null,
      msg: '프리셋 목록 조회 중 오류가 발생했습니다.',
    });
  }
};

// POST /api/pivot/presets - 프리셋 저장
const createPreset = async (req, res) => {
  try {
    const { role, userId } = req;

    if (role !== 1 && role !== 2) {
      return res.status(403).json({ success: false, data: null, msg: '접근 권한이 없습니다.' });
    }

    const { name, row_fields, col_fields, value_fields } = req.body;

    if (!name || !name.trim()) {
      return res.status(400).json({ success: false, data: null, msg: '프리셋 이름은 필수입니다.' });
    }
    if (!Array.isArray(row_fields) || !Array.isArray(col_fields) || !Array.isArray(value_fields)) {
      return res.status(400).json({ success: false, data: null, msg: '잘못된 요청입니다.' });
    }

    const preset = await prisma.pivot_preset.create({
      data: {
        name: name.trim(),
        row_fields,
        col_fields,
        value_fields,
        user_id: userId,
      },
    });

    log(`프리셋 생성 완료: id=${preset.id}, name=${preset.name}`, userId);

    return res.status(201).json({ success: true, data: preset, msg: '프리셋이 저장되었습니다.' });
  } catch (error) {
    console.error('[pivot/preset] createPreset 오류:', error);
    return res.status(500).json({
      success: false,
      data: null,
      msg: '프리셋 저장 중 오류가 발생했습니다.',
    });
  }
};

// DELETE /api/pivot/presets/:id - 프리셋 삭제 (role 1이거나 본인이 만든 프리셋만)
const deletePreset = async (req, res) => {
  try {
    const { role, userId } = req;

    if (role !== 1 && role !== 2) {
      return res.status(403).json({ success: false, data: null, msg: '접근 권한이 없습니다.' });
    }

    const { id } = req.params;
    const presetId = parseInt(id, 10);

    if (isNaN(presetId)) {
      return res.status(400).json({ success: false, data: null, msg: '유효하지 않은 프리셋 ID입니다.' });
    }

    const preset = await prisma.pivot_preset.findUnique({ where: { id: presetId } });

    if (!preset) {
      return res.status(404).json({ success: false, data: null, msg: '프리셋을 찾을 수 없습니다.' });
    }

    if (role !== 1 && preset.user_id !== Number(userId)) {
      return res.status(403).json({ success: false, data: null, msg: '삭제 권한이 없습니다.' });
    }

    await prisma.pivot_preset.delete({ where: { id: presetId } });

    log(`프리셋 삭제 완료: id=${presetId}`, userId);

    return res.json({ success: true, data: null, msg: '삭제 완료' });
  } catch (error) {
    console.error('[pivot/preset] deletePreset 오류:', error);
    return res.status(500).json({
      success: false,
      data: null,
      msg: '프리셋 삭제 중 오류가 발생했습니다.',
    });
  }
};

module.exports = { getPresets, createPreset, deletePreset };
