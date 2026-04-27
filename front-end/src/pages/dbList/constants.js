// 주요 매체 브랜드 색상 매핑 (회사명 기반)
export const BRAND_COLORS = {
  '카카오': '#FEE500',
  '카카오톡': '#FEE500',
  '블로그': '#03C75A',
  '구글': '#4285F4',
  'Google': '#4285F4',
  '페이스북': '#1877F2',
  'Facebook': '#1877F2',
  'Meta': '#1877F2',
  '인스타그램': '#E4405F',
  'Instagram': '#E4405F',
  '당근': '#FF6F0F',
  '당근마켓': '#FF6F0F',
  '토스': '#0064FF',
  'Toss': '#0064FF',
  '배민': '#2AC1BC',
  '배달의민족': '#2AC1BC',
  '쿠팡': '#FF0050',
  'Coupang': '#FF0050',
  '유튜브': '#FF0000',
  'YouTube': '#FF0000',
  '트위터': '#1DA1F2',
  'Twitter': '#1DA1F2',
  'X': '#000000',
  '틱톡': '#FE2C55',
  'TikTok': '#FE2C55',
  '라인': '#00B900',
  'LINE': '#00B900'
};

// Fallback 색상 팔레트 (20가지)
export const FALLBACK_COLORS = [
  "#6366f1", "#ec4899", "#10b981", "#f59e0b", "#8b5cf6",
  "#06b6d4", "#ef4444", "#84cc16", "#f97316", "#3b82f6",
  "#14b8a6", "#f43f5e", "#8b5cf6", "#eab308", "#06b6d4",
  "#a855f7", "#22c55e", "#fb923c", "#0ea5e9", "#f472b6"
];

// 색상 가져오기 함수
export const getCompanyColor = (companyName, index) => {
  // 브랜드 색상이 있으면 사용
  if (BRAND_COLORS[companyName]) {
    return BRAND_COLORS[companyName];
  }
  // 없으면 fallback 색상 사용
  return FALLBACK_COLORS[index % FALLBACK_COLORS.length];
};
