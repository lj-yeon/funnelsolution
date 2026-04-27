/**
 * 시간대 유틸리티 함수
 *
 * 원칙:
 * - MySQL DateTime(0)은 타임존 정보 없이 값 그대로 저장
 * - 프론트엔드: 한국 시간(KST) 문자열로 주고받음 (Z 제거)
 * - DB 저장/조회: 타임존 변환 없이 값 그대로 유지
 * - 예: "15:00" 입력 → DB "15:00" 저장 → "15:00" 조회
 */

/**
 * 한국 시간 문자열을 Date 객체로 변환 (값 그대로)
 * @param {string} kstString - "2026-01-26T15:30:00" (한국 시간)
 * @returns {Date} Date 객체 (15:30 → 15:30 그대로)
 */
function parseKSTtoUTC(kstString) {
  if (!kstString) return null;

  // Z 제거 (있을 수도 있으므로)
  const cleanString = kstString.toString().replace('Z', '');

  // 문자열 파싱: "2026-01-26T15:30:00"
  const parts = cleanString.match(/(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2}):(\d{2})/);
  if (!parts) return null;

  const [, year, month, day, hours, minutes, seconds] = parts;

  // 값을 그대로 Date 객체로 변환 (타임존 변환 없음)
  const date = new Date(Date.UTC(
    parseInt(year),
    parseInt(month) - 1,
    parseInt(day),
    parseInt(hours),
    parseInt(minutes),
    parseInt(seconds)
  ));

  return date;
}

/**
 * Date 객체를 한국 시간 문자열로 변환 (값 그대로)
 * @param {Date} utcDate - Date 객체
 * @returns {string} "2026-01-26T15:30:00" (값 그대로, Z 없음)
 */
function formatUTCtoKST(utcDate) {
  if (!utcDate) return null;

  const d = new Date(utcDate);

  // 값을 그대로 추출 (타임존 변환 없음)
  const year = d.getUTCFullYear();
  const month = String(d.getUTCMonth() + 1).padStart(2, '0');
  const day = String(d.getUTCDate()).padStart(2, '0');
  const hours = String(d.getUTCHours()).padStart(2, '0');
  const minutes = String(d.getUTCMinutes()).padStart(2, '0');
  const seconds = String(d.getUTCSeconds()).padStart(2, '0');

  return `${year}-${month}-${day}T${hours}:${minutes}:${seconds}`;
}

/**
 * 현재 한국 시간을 Date 객체로 반환
 * @returns {Date} 현재 한국 시간 (UTC+9)
 */
function getCurrentKST() {
  const now = new Date();
  // 현재 UTC 시간에 9시간 더하기
  const kstNow = new Date(now.getTime() + 9 * 60 * 60 * 1000);

  // UTC 메서드로 추출하여 새 Date 객체 생성
  return new Date(Date.UTC(
    kstNow.getUTCFullYear(),
    kstNow.getUTCMonth(),
    kstNow.getUTCDate(),
    kstNow.getUTCHours(),
    kstNow.getUTCMinutes(),
    kstNow.getUTCSeconds()
  ));
}

module.exports = {
  parseKSTtoUTC,
  formatUTCtoKST,
  getCurrentKST
};
