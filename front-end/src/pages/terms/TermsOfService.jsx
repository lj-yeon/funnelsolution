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
  warningBox: {
    background: "#fff8e1",
    border: "1px solid #ffe082",
    borderRadius: "8px",
    padding: "16px 20px",
    marginTop: "12px",
  },
  warningText: {
    fontSize: "14px",
    color: "#795548",
    margin: "0",
  },
};

function TermsOfService() {
  return (
    <div style={styles.container}>
      {/* 한국어 섹션 */}
      <div style={styles.header}>
        <p style={styles.companyName}>퍼널솔루션 (Funnel Solution)</p>
        <h1 style={styles.title}>서비스 이용약관</h1>
        <p style={styles.effectiveDate}>시행일: 2025년 1월 1일 &nbsp;|&nbsp; 최종 업데이트: 2026년 3월 1일</p>
      </div>

      {/* 1. 약관 동의 */}
      <div style={styles.section}>
        <h2 style={styles.sectionTitle}>1. 서비스 이용약관 동의</h2>
        <p style={styles.paragraph}>
          본 약관은 퍼널솔루션(이하 "회사")이 제공하는 의료 마케팅 관리 시스템(이하 "서비스")의
          이용에 관한 조건 및 절차, 회사와 이용자의 권리, 의무 및 책임 사항을 규정합니다.
        </p>
        <p style={styles.paragraph}>
          서비스에 접속하거나 이용함으로써 본 약관에 동의하는 것으로 간주됩니다.
          약관에 동의하지 않는 경우 서비스 이용을 즉시 중단해 주시기 바랍니다.
        </p>
      </div>

      {/* 2. 서비스 설명 */}
      <div style={styles.section}>
        <h2 style={styles.sectionTitle}>2. 서비스 설명</h2>
        <p style={styles.paragraph}>
          본 서비스는 병원 및 의료기관의 마케팅 담당자를 위한 광고 성과 데이터 조회 및 분석 플랫폼입니다.
          Google Ads API를 통해 광고 성과 데이터를 읽기 전용으로 수집하여 다음 기능을 제공합니다.
        </p>
        <ul style={styles.ul}>
          <li style={styles.li}>Google Ads 캠페인 성과 지표 조회 (노출수, 클릭수, 광고비, 전환수 등)</li>
          <li style={styles.li}>광고 성과 대시보드 및 시각화 리포트</li>
          <li style={styles.li}>광고비 집행 현황 모니터링</li>
          <li style={styles.li}>마케팅 효율 분석 및 성과 비교</li>
          <li style={styles.li}>고객 DB 및 TM(텔레마케팅) 업무 관리</li>
        </ul>
        <p style={styles.paragraph}>
          본 서비스는 Google Ads 설정을 변경하거나 광고를 게재하는 기능을 포함하지 않습니다.
          모든 Google API 접근은 읽기 전용(read-only)으로 제한됩니다.
        </p>
      </div>

      {/* 3. 이용자 의무 */}
      <div style={styles.section}>
        <h2 style={styles.sectionTitle}>3. 이용자 의무</h2>
        <p style={styles.paragraph}>이용자는 다음 사항을 준수해야 합니다.</p>
        <ul style={styles.ul}>
          <li style={styles.li}>
            <strong>계정 보안:</strong> 로그인 자격 증명(아이디, 비밀번호)을 안전하게 관리하고
            타인과 공유하지 않아야 합니다. 계정의 무단 사용이 의심되는 경우 즉시 회사에 통보해야 합니다.
          </li>
          <li style={styles.li}>
            <strong>허가된 용도:</strong> 서비스는 오직 병원 광고 성과 분석 목적으로만 사용해야 하며,
            회사의 명시적 동의 없이 상업적 목적으로 재판매하거나 제3자에게 제공할 수 없습니다.
          </li>
          <li style={styles.li}>
            <strong>정확한 정보 제공:</strong> 서비스 이용 시 허위 정보를 입력하거나 타인의 계정을
            도용하는 행위를 금지합니다.
          </li>
          <li style={styles.li}>
            <strong>법령 준수:</strong> 관계 법령 및 본 약관을 준수하며 서비스를 이용해야 합니다.
          </li>
        </ul>
      </div>

      {/* 4. 서비스 제한 */}
      <div style={styles.section}>
        <h2 style={styles.sectionTitle}>4. 서비스 제한 및 금지 행위</h2>
        <p style={styles.paragraph}>이용자는 다음 행위를 해서는 안 됩니다.</p>
        <ul style={styles.ul}>
          <li style={styles.li}>서비스의 소스코드, 알고리즘, 데이터베이스 구조에 대한 무단 역설계(Reverse Engineering)</li>
          <li style={styles.li}>자동화된 스크립트, 봇, 크롤러를 이용한 무단 데이터 수집</li>
          <li style={styles.li}>서비스 서버에 과도한 부하를 유발하는 행위</li>
          <li style={styles.li}>보안 취약점을 악용하거나 시스템 무결성을 침해하는 행위</li>
          <li style={styles.li}>다른 이용자의 계정 정보에 무단으로 접근하는 행위</li>
          <li style={styles.li}>서비스를 통해 수집한 데이터를 제3자에게 판매, 임대 또는 무단 공유하는 행위</li>
          <li style={styles.li}>법령 또는 공공질서에 반하는 용도로 서비스를 이용하는 행위</li>
        </ul>
        <div style={styles.warningBox}>
          <p style={styles.warningText}>
            위 금지 행위 위반 시 사전 통지 없이 서비스 이용이 제한되거나 계약이 해지될 수 있으며,
            관련 법령에 따라 법적 책임을 질 수 있습니다.
          </p>
        </div>
      </div>

      {/* 5. Google API 관련 조항 */}
      <div style={styles.section}>
        <h2 style={styles.sectionTitle}>5. Google API 관련 조항</h2>
        <div style={styles.googleNotice}>
          <p style={styles.googleNoticeText}>
            본 서비스는 Google API Services를 사용하며,{" "}
            <strong>Google API Services User Data Policy</strong>를 포함한 모든 관련 Google 정책을 준수합니다.
          </p>
        </div>
        <p style={styles.paragraph} style={{ marginTop: "12px" }}>
          Google Ads API 사용과 관련하여 다음 사항을 고지합니다.
        </p>
        <ul style={styles.ul}>
          <li style={styles.li}>
            서비스는 이용자가 Google 계정으로 인증한 후, 해당 계정에 연결된 Google Ads 데이터에
            읽기 전용으로 접근합니다.
          </li>
          <li style={styles.li}>
            Google OAuth 인증을 통해 부여된 권한은 이용자가 Google 계정 보안 설정에서 언제든지 철회할 수 있습니다.
          </li>
          <li style={styles.li}>
            Google API를 통해 수집한 데이터는 광고 게재, 사용자 추적, 리타겟팅 또는 제3자 판매 목적으로
            사용되지 않습니다.
          </li>
          <li style={styles.li}>
            본 서비스는{" "}
            <a
              href="https://developers.google.com/terms/api-services-user-data-policy"
              target="_blank"
              rel="noopener noreferrer"
              style={{ color: "#1a73e8" }}
            >
              Google API Services User Data Policy
            </a>
            의 Limited Use 요구 사항을 준수합니다.
          </li>
        </ul>
        <p style={styles.paragraph}>
          Google Ads API 이용 약관에 대한 자세한 내용은{" "}
          <a
            href="https://developers.google.com/google-ads/api/docs/start"
            target="_blank"
            rel="noopener noreferrer"
            style={{ color: "#1a73e8" }}
          >
            Google Ads API 공식 문서
          </a>
          를 참조하시기 바랍니다.
        </p>
      </div>

      {/* 6. 책임 제한 */}
      <div style={styles.section}>
        <h2 style={styles.sectionTitle}>6. 책임 제한</h2>
        <p style={styles.paragraph}>
          회사는 다음의 경우에 발생하는 손해에 대해 책임을 지지 않습니다.
        </p>
        <ul style={styles.ul}>
          <li style={styles.li}>천재지변, 전쟁, 테러, 해킹 등 불가항력적 사유로 인한 서비스 중단</li>
          <li style={styles.li}>이용자의 귀책사유로 인한 서비스 이용 장애</li>
          <li style={styles.li}>이용자가 서비스를 통해 얻은 정보를 바탕으로 내린 경영 판단의 결과</li>
          <li style={styles.li}>Google Ads API의 정책 변경 또는 서비스 중단으로 인한 데이터 제공 불가</li>
          <li style={styles.li}>제3자의 무단 접근 또는 이용자 부주의로 인한 계정 정보 유출</li>
        </ul>
        <p style={styles.paragraph}>
          회사는 서비스의 안정적 제공을 위해 최선을 다하나, 서비스의 완전한 무결성 또는 중단 없는
          가용성을 보장하지 않습니다.
        </p>
      </div>

      {/* 7. 약관 변경 */}
      <div style={styles.section}>
        <h2 style={styles.sectionTitle}>7. 약관 변경</h2>
        <p style={styles.paragraph}>
          회사는 관련 법령을 위반하지 않는 범위에서 본 약관을 변경할 수 있습니다.
          약관 변경 시 시행일 7일 전부터 서비스 내 공지 또는 이메일을 통해 이용자에게 안내합니다.
        </p>
        <p style={styles.paragraph}>
          변경된 약관의 시행일 이후 서비스를 계속 이용하는 경우, 변경된 약관에 동의한 것으로 간주됩니다.
          변경 약관에 동의하지 않는 이용자는 서비스 이용을 중단하고 계정 삭제를 요청할 수 있습니다.
        </p>
      </div>

      {/* 8. 문의처 */}
      <div style={styles.section}>
        <h2 style={styles.sectionTitle}>8. 문의처</h2>
        <p style={styles.paragraph}>
          서비스 이용약관에 관한 문의 사항은 아래 연락처로 문의하시기 바랍니다.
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

      {/* 영문 요약본 (English Summary) */}
      <div>
        <h2 style={styles.enHeader}>Terms of Service (English Summary)</h2>
        <p style={styles.enSubtitle}>Funnel Solution &nbsp;|&nbsp; Effective: January 1, 2025 &nbsp;|&nbsp; Last Updated: March 1, 2026</p>

        <p style={styles.enParagraph}>
          These Terms of Service ("Terms") govern your access to and use of the medical marketing
          management system ("Service") provided by Funnel Solution ("Company"). By accessing or
          using the Service, you agree to be bound by these Terms.
        </p>

        <h3 style={styles.enSectionTitle}>1. Agreement to Terms</h3>
        <p style={styles.enParagraph}>
          By accessing or using our Service, you confirm that you have read, understood, and agreed
          to these Terms. If you do not agree, please discontinue use of the Service immediately.
        </p>

        <h3 style={styles.enSectionTitle}>2. Service Description</h3>
        <p style={styles.enParagraph}>
          The Service is an advertising performance analytics platform for medical institutions and
          their marketing teams. It uses the Google Ads API in read-only mode to collect and display
          advertising performance data, including impressions, clicks, cost, and conversions.
          The Service does not perform any write operations on Google Ads accounts.
        </p>

        <h3 style={styles.enSectionTitle}>3. User Obligations</h3>
        <ul style={styles.enUl}>
          <li style={styles.enLi}>
            <strong>Account Security:</strong> Keep your login credentials confidential and notify us immediately of any unauthorized access.
          </li>
          <li style={styles.enLi}>
            <strong>Permitted Use:</strong> Use the Service solely for its intended purpose of advertising performance analysis. Reselling or redistributing access to third parties without explicit consent is prohibited.
          </li>
          <li style={styles.enLi}>
            <strong>Accurate Information:</strong> Do not provide false information or impersonate others.
          </li>
          <li style={styles.enLi}>
            <strong>Legal Compliance:</strong> Comply with all applicable laws and regulations when using the Service.
          </li>
        </ul>

        <h3 style={styles.enSectionTitle}>4. Prohibited Activities</h3>
        <ul style={styles.enUl}>
          <li style={styles.enLi}>Reverse engineering, decompiling, or disassembling the Service</li>
          <li style={styles.enLi}>Unauthorized automated data scraping or crawling</li>
          <li style={styles.enLi}>Overloading or disrupting the Service's infrastructure</li>
          <li style={styles.enLi}>Unauthorized access to other users' accounts or data</li>
          <li style={styles.enLi}>Selling, renting, or sharing data obtained through the Service with third parties</li>
        </ul>

        <h3 style={styles.enSectionTitle}>5. Google API Terms</h3>
        <p style={styles.enParagraph}>
          The Service uses Google API Services and complies with the{" "}
          <a
            href="https://developers.google.com/terms/api-services-user-data-policy"
            target="_blank"
            rel="noopener noreferrer"
            style={{ color: "#1a73e8" }}
          >
            Google API Services User Data Policy
          </a>
          , including the Limited Use requirements. Google Ads data is accessed in read-only mode
          and is never used for advertising targeting, retargeting, or resale to third parties.
          Users may revoke Google OAuth permissions at any time through their Google account settings.
        </p>

        <h3 style={styles.enSectionTitle}>6. Limitation of Liability</h3>
        <p style={styles.enParagraph}>
          The Company is not liable for damages arising from force majeure events, user negligence,
          business decisions made based on Service data, or changes to Google Ads API policies.
          The Company does not guarantee uninterrupted or error-free operation of the Service.
        </p>

        <h3 style={styles.enSectionTitle}>7. Changes to Terms</h3>
        <p style={styles.enParagraph}>
          The Company may update these Terms at any time. Users will be notified at least 7 days
          before changes take effect via in-service notice or email. Continued use of the Service
          after the effective date constitutes acceptance of the updated Terms.
        </p>

        <h3 style={styles.enSectionTitle}>8. Contact</h3>
        <p style={styles.enParagraph}>
          For questions regarding these Terms, please contact us at:{" "}
          <a href="mailto:contact@funnelsolution.co.kr" style={{ color: "#1a73e8" }}>
            contact@funnelsolution.co.kr
          </a>
        </p>
      </div>
    </div>
  );
}

export default TermsOfService;
