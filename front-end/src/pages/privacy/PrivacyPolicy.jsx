import React from "react";

const styles = {
  container: {
    maxWidth: "860px",
    margin: "0 auto",
    padding: "60px 24px 80px",
    fontFamily: "'Noto Sans KR', 'Malgun Gothic', sans-serif",
    color: "#1a1a1a",
    lineHeight: "1.8",
  },
  header: {
    borderBottom: "2px solid #1a73e8",
    paddingBottom: "20px",
    marginBottom: "40px",
  },
  companyName: {
    fontSize: "14px",
    color: "#1a73e8",
    fontWeight: "600",
    marginBottom: "8px",
  },
  title: {
    fontSize: "28px",
    fontWeight: "700",
    color: "#1a1a1a",
    margin: "0 0 8px",
  },
  effectiveDate: {
    fontSize: "14px",
    color: "#666",
    marginTop: "8px",
  },
  section: {
    marginBottom: "36px",
  },
  sectionTitle: {
    fontSize: "18px",
    fontWeight: "700",
    color: "#1a1a1a",
    margin: "0 0 12px",
    paddingLeft: "12px",
    borderLeft: "4px solid #1a73e8",
  },
  paragraph: {
    fontSize: "15px",
    color: "#333",
    margin: "0 0 10px",
  },
  ul: {
    paddingLeft: "20px",
    margin: "8px 0",
  },
  li: {
    fontSize: "15px",
    color: "#333",
    marginBottom: "6px",
  },
  divider: {
    border: "none",
    borderTop: "1px solid #e0e0e0",
    margin: "48px 0",
  },
  enHeader: {
    fontSize: "22px",
    fontWeight: "700",
    color: "#1a1a1a",
    margin: "0 0 8px",
  },
  enSubtitle: {
    fontSize: "13px",
    color: "#666",
    marginBottom: "28px",
  },
  enSectionTitle: {
    fontSize: "16px",
    fontWeight: "700",
    color: "#1a1a1a",
    margin: "24px 0 8px",
  },
  enParagraph: {
    fontSize: "14px",
    color: "#444",
    margin: "0 0 8px",
  },
  enUl: {
    paddingLeft: "20px",
    margin: "6px 0",
  },
  enLi: {
    fontSize: "14px",
    color: "#444",
    marginBottom: "4px",
  },
  contactBox: {
    background: "#f8f9fa",
    border: "1px solid #e0e0e0",
    borderRadius: "8px",
    padding: "20px 24px",
    marginTop: "12px",
  },
  contactLabel: {
    fontSize: "14px",
    color: "#555",
    marginBottom: "4px",
  },
  contactEmail: {
    fontSize: "15px",
    fontWeight: "600",
    color: "#1a73e8",
    textDecoration: "none",
  },
  googleNotice: {
    background: "#e8f0fe",
    border: "1px solid #c5d8fb",
    borderRadius: "8px",
    padding: "16px 20px",
    marginTop: "12px",
  },
  googleNoticeText: {
    fontSize: "14px",
    color: "#1a56c4",
    margin: "0",
  },
};

function PrivacyPolicy() {
  return (
    <div style={styles.container}>
      {/* 한국어 섹션 */}
      <div style={styles.header}>
        <p style={styles.companyName}>퍼널솔루션 (Funnel Solution)</p>
        <h1 style={styles.title}>개인정보처리방침</h1>
        <p style={styles.effectiveDate}>시행일: 2025년 1월 1일 &nbsp;|&nbsp; 최종 업데이트: 2026년 3월 1일</p>
      </div>

      <p style={styles.paragraph}>
        퍼널솔루션(이하 "회사")은 의료 마케팅 관리 시스템 운영과 관련하여 수집하는 개인정보를
        어떻게 처리하는지 아래와 같이 고지합니다.
      </p>

      {/* 1. 수집하는 정보 */}
      <div style={styles.section}>
        <h2 style={styles.sectionTitle}>1. 수집하는 정보</h2>
        <p style={styles.paragraph}>
          회사는 Google Ads API를 통해 다음과 같은 광고 성과 데이터를 읽기 전용으로 수집합니다.
          이 데이터는 광고주 계정의 허가를 받은 경우에만 접근하며, 개인 식별 정보는 포함되지 않습니다.
        </p>
        <ul style={styles.ul}>
          <li style={styles.li}>캠페인명 및 광고 그룹명</li>
          <li style={styles.li}>노출수 (Impressions)</li>
          <li style={styles.li}>클릭수 (Clicks)</li>
          <li style={styles.li}>광고비 (Cost)</li>
          <li style={styles.li}>전환수 및 전환 관련 지표 (Conversions)</li>
          <li style={styles.li}>클릭률(CTR), 전환율 등 파생 성과 지표</li>
          <li style={styles.li}>Google 계정 식별 정보 (서비스 로그인 용도)</li>
        </ul>
      </div>

      {/* 2. 정보 이용 목적 */}
      <div style={styles.section}>
        <h2 style={styles.sectionTitle}>2. 정보 이용 목적</h2>
        <p style={styles.paragraph}>수집된 데이터는 다음 목적으로만 사용됩니다.</p>
        <ul style={styles.ul}>
          <li style={styles.li}>병원 광고 성과 분석 및 대시보드 제공</li>
          <li style={styles.li}>광고비 집행 현황 보고서 생성</li>
          <li style={styles.li}>마케팅 효율 개선을 위한 내부 분석</li>
          <li style={styles.li}>서비스 이용자(병원 운영자 및 마케터)에 대한 기능 제공</li>
        </ul>
        <p style={styles.paragraph}>
          회사는 수집된 정보를 서비스 제공 목적 외의 용도로 사용하지 않습니다.
        </p>
      </div>

      {/* 3. 제3자 제공 */}
      <div style={styles.section}>
        <h2 style={styles.sectionTitle}>3. 제3자 제공</h2>
        <p style={styles.paragraph}>
          회사는 이용자의 동의 없이 수집된 정보를 외부에 제공하지 않습니다.
          단, 법령에 따라 관계 기관의 요청이 있는 경우 예외적으로 제공될 수 있습니다.
        </p>
        <p style={styles.paragraph}>
          Google Ads API를 통해 수집한 데이터는 제3자 마케팅, 광고 타겟팅 또는 분석 목적의 재판매에 사용되지 않습니다.
        </p>
      </div>

      {/* 4. 데이터 보관 */}
      <div style={styles.section}>
        <h2 style={styles.sectionTitle}>4. 데이터 보관</h2>
        <p style={styles.paragraph}>
          수집된 정보는 서비스 이용 기간 동안 보관되며, 이용 계약 종료 또는 이용자 요청 시 지체 없이 파기합니다.
        </p>
        <ul style={styles.ul}>
          <li style={styles.li}>서비스 이용 기간: 계약 존속 기간 동안 보관</li>
          <li style={styles.li}>계약 종료 또는 탈퇴 시: 즉시 삭제 처리</li>
          <li style={styles.li}>법령에 의해 보관이 필요한 경우: 해당 법령에서 정한 기간 동안 보관</li>
        </ul>
      </div>

      {/* 5. Google API 사용 고지 */}
      <div style={styles.section}>
        <h2 style={styles.sectionTitle}>5. Google API 사용 및 데이터 정책 준수</h2>
        <div style={styles.googleNotice}>
          <p style={styles.googleNoticeText}>
            본 서비스는 Google API Services를 사용하며,{" "}
            <strong>Google API Services User Data Policy</strong>를 준수합니다.
            수집된 Google 계정 및 광고 데이터는 해당 정책에서 허용된 범위 내에서만 사용됩니다.
          </p>
        </div>
        <p style={styles.paragraph} style={{ marginTop: "12px" }}>
          본 서비스는 Google Ads API를 사용하여 광고 성과 데이터를 <strong>읽기 전용</strong>으로 조회합니다.
          광고 설정 변경, 데이터 수정 등의 쓰기 작업은 수행하지 않습니다.
        </p>
        <p style={styles.paragraph}>
          Google API를 통해 수집한 데이터는 다음 행위에 사용되지 않습니다:
        </p>
        <ul style={styles.ul}>
          <li style={styles.li}>Google 계정 정보의 제3자 판매 또는 공유</li>
          <li style={styles.li}>광고 게재, 사용자 추적 또는 리타겟팅</li>
          <li style={styles.li}>신용평가 또는 대출 심사 목적 사용</li>
          <li style={styles.li}>서비스 제공 목적 외 기타 상업적 활용</li>
        </ul>
        <p style={styles.paragraph}>
          자세한 내용은{" "}
          <a
            href="https://developers.google.com/terms/api-services-user-data-policy"
            target="_blank"
            rel="noopener noreferrer"
            style={{ color: "#1a73e8" }}
          >
            Google API Services User Data Policy
          </a>
          를 참고하시기 바랍니다.
        </p>
      </div>

      {/* 6. 문의처 */}
      <div style={styles.section}>
        <h2 style={styles.sectionTitle}>6. 개인정보 관련 문의처</h2>
        <p style={styles.paragraph}>
          개인정보 처리에 관한 문의, 열람, 정정, 삭제 요청은 아래 연락처로 문의하시기 바랍니다.
        </p>
        <div style={styles.contactBox}>
          <p style={styles.contactLabel}>회사명: 퍼널솔루션 (Funnel Solution)</p>
          <p style={styles.contactLabel}>이메일:&nbsp;
            <a href="mailto:contact@funnelsolution.co.kr" style={styles.contactEmail}>
              contact@funnelsolution.co.kr
            </a>
          </p>
        </div>
      </div>

      <hr style={styles.divider} />

      {/* 영문 버전 (English Version) */}
      <div>
        <h2 style={styles.enHeader}>Privacy Policy (English)</h2>
        <p style={styles.enSubtitle}>Funnel Solution &nbsp;|&nbsp; Effective: January 1, 2025 &nbsp;|&nbsp; Last Updated: March 1, 2026</p>

        <p style={styles.enParagraph}>
          Funnel Solution ("Company") operates a medical marketing management system that uses the
          Google Ads API to provide advertising performance analytics. This policy describes how we
          collect, use, and protect your information.
        </p>

        <h3 style={styles.enSectionTitle}>1. Information We Collect</h3>
        <p style={styles.enParagraph}>
          We collect the following advertising performance data through the Google Ads API on a
          read-only basis, with explicit authorization from the account holder:
        </p>
        <ul style={styles.enUl}>
          <li style={styles.enLi}>Campaign and ad group names</li>
          <li style={styles.enLi}>Impressions, clicks, cost, and conversions</li>
          <li style={styles.enLi}>Derived metrics (CTR, conversion rate, etc.)</li>
          <li style={styles.enLi}>Google account identifiers (for authentication purposes only)</li>
        </ul>

        <h3 style={styles.enSectionTitle}>2. How We Use the Information</h3>
        <p style={styles.enParagraph}>
          Collected data is used solely for:
        </p>
        <ul style={styles.enUl}>
          <li style={styles.enLi}>Displaying advertising performance dashboards</li>
          <li style={styles.enLi}>Generating ad spend reports for authorized users</li>
          <li style={styles.enLi}>Internal marketing efficiency analysis</li>
        </ul>

        <h3 style={styles.enSectionTitle}>3. Data Sharing</h3>
        <p style={styles.enParagraph}>
          We do not sell, rent, or share user data with third parties. Google Ads data is never
          used for advertising targeting, re-selling, or any purpose beyond the scope of this service.
        </p>

        <h3 style={styles.enSectionTitle}>4. Data Retention</h3>
        <p style={styles.enParagraph}>
          Data is retained for the duration of the service agreement and deleted promptly upon
          termination or upon user request.
        </p>

        <h3 style={styles.enSectionTitle}>5. Google API Services User Data Policy</h3>
        <p style={styles.enParagraph}>
          Our use of information received from Google APIs adheres to the{" "}
          <a
            href="https://developers.google.com/terms/api-services-user-data-policy"
            target="_blank"
            rel="noopener noreferrer"
            style={{ color: "#1a73e8" }}
          >
            Google API Services User Data Policy
          </a>
          , including the Limited Use requirements. We only request read access to Google Ads data
          and do not perform write operations.
        </p>

        <h3 style={styles.enSectionTitle}>6. Contact</h3>
        <p style={styles.enParagraph}>
          For privacy-related inquiries, please contact us at:{" "}
          <a href="mailto:contact@funnelsolution.co.kr" style={{ color: "#1a73e8" }}>
            contact@funnelsolution.co.kr
          </a>
        </p>
      </div>
    </div>
  );
}

export default PrivacyPolicy;
