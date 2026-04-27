const fs = require('fs');
const path = require('path');
const axios = require('axios');
const { runAdcostSync } = require('../../adSync/controllers/syncController');

// 서버 메모리 기반 쿨다운 (모든 사용자 공유)
let lastSyncTime = null;
const SYNC_COOLDOWN_MS = 30 * 60 * 1000;

const syncPivotData = async (req, res) => {
  const { role } = req;
  if (role !== 1 && role !== 2) {
    return res.status(403).json({ success: false, msg: '접근 권한이 없습니다.' });
  }

  // 30분 쿨다운 체크
  if (lastSyncTime && Date.now() - lastSyncTime < SYNC_COOLDOWN_MS) {
    const remainingMinutes = Math.ceil((SYNC_COOLDOWN_MS - (Date.now() - lastSyncTime)) / 60000);
    const cooldownUntil = lastSyncTime + SYNC_COOLDOWN_MS;
    return res.status(429).json({ success: false, msg: `${remainingMinutes}분 후에 다시 시도해주세요.`, remainingMinutes, cooldownUntil });
  }

  const TRIGGER_URL = process.env.TRIGGER_URL;
  const TRIGGER_SECRET = process.env.TRIGGER_SECRET;
  if (!TRIGGER_URL || !TRIGGER_SECRET) {
    return res.status(500).json({ success: false, msg: 'TRIGGER 설정이 없습니다.' });
  }

  const now = new Date(Date.now() + 9 * 60 * 60 * 1000);
  const date = now.toISOString().substring(0, 10);

  console.log(`[syncPivotData] 동기화 시작 (date: ${date})`);

  try {
    // 해당 날짜 캐시 파일 삭제: 동기화 완료 후 다음 피봇 조회 시 Supabase에서 새 데이터 재조회하도록
    const CACHE_DIR = path.join(__dirname, '../../../../../cache/supabase');
    const dateObj = new Date(`${date}T00:00:00Z`);
    for (let i = 0; i <= 2; i++) {
      const d = new Date(dateObj);
      d.setUTCDate(d.getUTCDate() - i);
      const dateStr = d.toISOString().substring(0, 10);
      const filePath = path.join(CACHE_DIR, `${dateStr}.json`);
      if (fs.existsSync(filePath)) {
        fs.unlinkSync(filePath);
        console.log(`[syncPivotData] 캐시 삭제: ${dateStr}.json`);
      }
    }

    // 트리거 발동 (BackgroundTasks: 즉시 응답 반환됨)
    // 실제 동기화는 백그라운드에서 진행. 다음 피봇 조회 시 캐시 미감지 → Supabase 재조회
    await axios.post(
      `${TRIGGER_URL}/trigger/all`,
      { date },
      {
        headers: { Authorization: `Bearer ${TRIGGER_SECRET}` },
        timeout: 10000,
      }
    );

    lastSyncTime = Date.now(); // 트리거 성공 후에만 쿨다운 시작
    console.log(`[syncPivotData] 동기화 시작됨 (date: ${date}), 백그라운드 진행 중`);

    // adcost sync: 플랫폼 sync 완료 후 Supabase → MySQL 이관
    // trigger/all은 BackgroundTask로 즉시 반환되므로, 플랫폼 sync 완료까지
    // 충분한 시간(12분) 대기 후 실행
    const ADCOST_DELAY_MS = 12 * 60 * 1000;
    setTimeout(() => {
      console.log(`[syncPivotData] adcost sync 시작 (플랫폼 sync 완료 대기 후, date: ${date})`);
      runAdcostSync(date).catch(err =>
        console.error(`[syncPivotData] adcost sync 실패: ${err.message}`)
      );
    }, ADCOST_DELAY_MS);

    const cooldownUntil = lastSyncTime + SYNC_COOLDOWN_MS;
    return res.json({ success: true, cooldownUntil, msg: `${date} 데이터 동기화를 시작했습니다. 잠시 후 조회하시면 최신 데이터를 확인할 수 있습니다.` });
  } catch (err) {
    const msg = `동기화 시작 실패: ${err.message}`;
    console.error(`[syncPivotData] ${msg} (date: ${date})`);
    return res.status(500).json({ success: false, msg });
  }
};

module.exports = { syncPivotData };
