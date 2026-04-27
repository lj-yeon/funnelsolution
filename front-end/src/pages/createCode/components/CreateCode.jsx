// 1. React 및 React 내장 훅 (가장 먼저 로드)
import React, { useState, useEffect, useCallback, useMemo, useRef } from "react";
import ReactDOM from "react-dom";

// 3. 외부 라이브러리 (번들 크기가 큰 순서)
import axios from "../../../utils/axiosConfig";

// 4. 내부 컴포넌트 (상위 → 하위 순서)
import TitleBox from "../../../components/TitleBox";
import CodeForm from "./CodeForm/CodeForm";

// 6. CSS 파일 (마지막에 로드하여 스타일 적용)
import "./CreateCode.css";
import "./CodeForm/CodeForm.css";

const LandingImagePreview = React.memo(({ adNumber, x, y }) => {
  const [idx, setIdx] = React.useState(0);

  if (!adNumber.startsWith('A')) return null;

  const attempts = ['1-1-9.jpg','1-1-9.png','1-1-9.gif','1-1-8.jpg','1-1-8.png','1-1-8.gif','1-1-7.jpg','1-1-7.png','1-1-7.gif','1-1-6.jpg','1-1-6.png','1-1-6.gif','1-1-5.jpg','1-1-5.png','1-1-5.gif','1-1-4.jpg','1-1-4.png','1-1-4.gif','1-1-3.jpg','1-1-3.png','1-1-3.gif','1-1-2.jpg','1-1-2.png','1-1-2.gif','1-1-1.jpg','1-1-1.png','1-1-1.gif','1-1.jpg','1-1.png','1-1.gif'].map(f => `https://smilevent-assets.s3.ap-northeast-2.amazonaws.com/landing-studio/${adNumber}/${f}`);

  if (idx >= attempts.length) return null;

  return ReactDOM.createPortal(
    <div style={{
      position: 'fixed', top: y, left: x, transform: 'translateX(-50%)',
      zIndex: 99999, pointerEvents: 'none',
      background: '#fff', border: '1px solid #e2e8f0', borderRadius: '8px',
      boxShadow: '0 4px 16px rgba(0,0,0,0.18)', padding: '4px',
    }}>
      <img
        src={attempts[idx]}
        onError={() => setIdx(prev => prev + 1)}
        alt=""
        style={{ width: '120px', height: 'auto', display: 'block', borderRadius: '4px' }}
      />
    </div>,
    document.body
  );
});

const isVideoUrl = (url) => /\.(mp4|mov|webm|avi|mkv)(\?|$)/i.test(url);

const RecentSourceLinkPreview = React.memo(({ url, x, y }) => {
  const [mediaSrc, setMediaSrc] = React.useState(null);
  const [failed, setFailed] = React.useState(false);

  React.useEffect(() => {
    if (!url) return;
    setMediaSrc(null);
    setFailed(false);

    if (!url.includes('amazonaws.com')) {
      setMediaSrc(url);
      return;
    }

    const token = localStorage.getItem('token');
    fetch(`/api/urlCode/presigned?url=${encodeURIComponent(url)}`, {
      headers: { Authorization: `Bearer ${token}` },
    })
      .then(r => r.json())
      .then(data => {
        if (data.success) setMediaSrc(data.data.presignedUrl);
        else setFailed(true);
      })
      .catch(() => setFailed(true));
  }, [url]);

  if (failed) return null;

  return ReactDOM.createPortal(
    <div style={{
      position: 'fixed', top: y, left: x, transform: 'translateX(-50%)',
      zIndex: 99999, pointerEvents: 'none',
      background: '#fff', border: '1px solid #e2e8f0', borderRadius: '8px',
      boxShadow: '0 4px 16px rgba(0,0,0,0.18)', padding: '4px',
    }}>
      {mediaSrc ? (
        isVideoUrl(url) ? (
          <video
            src={mediaSrc}
            style={{ width: '120px', height: 'auto', display: 'block', borderRadius: '4px' }}
            muted autoPlay loop playsInline
          />
        ) : (
          <img
            src={mediaSrc}
            onError={() => setFailed(true)}
            alt="시안"
            style={{ width: '120px', height: 'auto', display: 'block', borderRadius: '4px' }}
          />
        )
      ) : (
        <div style={{ width: '120px', height: '80px', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '11px', color: '#9ca3af' }}>로딩 중...</div>
      )}
    </div>,
    document.body
  );
});

const buildLandingUrl = (domainLabel, adNumber, urlCode, hospitalNameId, hospitalsList) => {
  const isRafinity = domainLabel && domainLabel.toLowerCase().includes('rafinity');
  if (isRafinity && adNumber && !String(adNumber).startsWith('A')) {
    const hospital = hospitalsList.find(h => String(h.value) === String(hospitalNameId));
    const hospitalCode = hospital?.code || '';
    if (hospitalCode) return `${domainLabel}/${hospitalCode}/${adNumber}/${urlCode}`;
  }
  return domainLabel ? `${domainLabel}/${adNumber}/${urlCode}` : `${adNumber}/${urlCode}`;
};

const CreateCode = () => {
  const [isLoading, setIsLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");
  const [hospitals, setHospitals] = useState([]);
  const [events, setEvents] = useState([]);
  const [companies, setCompanies] = useState([]);

  // 신규 상태
  const [options, setOptions] = useState({
    region: [],
    content_type: [],
    marketer: [],
    creator: [],
    domain: [],
  });
  const [adTitle, setAdTitle] = useState("");
  const [eventResetKey, setEventResetKey] = useState(0);
  const [lastGenerated, setLastGenerated] = useState(null); // 마지막 생성 결과
  const [recentCodes, setRecentCodes] = useState([]);

  // 폼 데이터
  const initialFormData = useMemo(
    () => ({
      ad_title: "",
      ad_number: "",
      hospital_name_id: "",
      event_name_id: [],
      advertising_company_id: "",
      url_code: "",
      // 신규 필드
      region: "",
      content_type: "",
      marketer: "",
      creator: "",
      domain: "",
      notes: "",
      source_link: "",
    }),
    []
  );

  const [formData, setFormData] = useState(initialFormData);

  // 초기 데이터 로딩 (병원/이벤트/매체 + 5개 options 병렬 호출)
  useEffect(() => {
    const fetchData = async () => {
      try {
        setIsLoading(true);
        setErrorMessage("");

        const [
          hospitalRes,
          eventRes,
          companyRes,
          regionRes,
          contentTypeRes,
          usersWithInitialRes,
          domainRes,
          recentRes,
        ] = await Promise.all([
          axios.get("/api/urlCode/hospitals"),
          axios.get("/api/urlCode/events"),
          axios.get("/api/urlCode/advertising-companies"),
          axios.get("/api/urlCode/options?type=region"),
          axios.get("/api/urlCode/options?type=content_type"),
          axios.get("/api/admin/user-management/users-with-initial"),
          axios.get("/api/urlCode/options?type=domain"),
          axios.get("/api/urlCode/recent"),
        ]);

        const hospitalOptions =
          (hospitalRes.data.success &&
            hospitalRes.data.data?.items?.map((h) => ({
              value: h.id,
              label: h.name,
              code: h.hospital_code || '',
            }))) ||
          [];

        const eventOptions =
          (eventRes.data.success &&
            eventRes.data.data?.items?.map((e) => ({
              value: e.id,
              label: e.name,
            }))) ||
          [];

        const companyOptions =
          (companyRes.data.success &&
            companyRes.data.data?.items?.map((c) => ({
              value: c.id,
              label: c.name,
            }))) ||
          [];

        const mapOptions = (res) => {
          if (!res.data.success) return [];
          const items = res.data.data?.items || res.data.data || [];
          return items.map((item) => ({ value: item.id, label: item.name }));
        };

        const usersWithInitial = (() => {
          const items = usersWithInitialRes.data?.data?.items || usersWithInitialRes.data?.data || usersWithInitialRes.data?.items || [];
          return items.map((u) => ({
            value: u.user_id,
            label: `${u.name} (${u.initial})`,
          }));
        })();

        const domainOptions = mapOptions(domainRes);

        setHospitals(hospitalOptions);
        setEvents(eventOptions);
        setCompanies(companyOptions);
        setOptions({
          region: mapOptions(regionRes),
          content_type: mapOptions(contentTypeRes),
          marketer: usersWithInitial,
          creator: usersWithInitial,
          domain: domainOptions,
        });

        if (recentRes.data.success) {
          const recents = (recentRes.data.data || []).map((c) => {
            const domainLabel = domainOptions.find(d => String(d.value) === String(c.domain))?.label || '';
            return {
            ad_title: c.ad_title || "",
            ad_number: c.ad_number || "",
            landing: buildLandingUrl(domainLabel, c.ad_number, c.url_code, c.hospital_name_id, hospitalOptions),
            source_link: c.source_link || "",
            createdAt: new Date(c.created_at).toLocaleString("ko-KR"),
            snapshot: {
              ad_title: c.ad_title || "",
              ad_number: c.ad_number || "",
              hospital_name_id: c.hospital_name_id || "",
              event_name_id: c.event_name_id
                ? (Array.isArray(c.event_name_id)
                  ? c.event_name_id.map(Number)
                  : c.event_name_id.split(",").map(s => Number(s.trim())).filter(n => !isNaN(n) && n > 0))
                : [],
              advertising_company_id: c.advertising_company_id || "",
              region: c.region || "",
              content_type: c.content_type || "",
              marketer: c.marketer || "",
              creator: c.creator || "",
              domain: c.domain || "",
              notes: c.notes || "",
              source_link: c.source_link || "",
            },
          };});
          setRecentCodes(recents);
        }
      } catch (error) {
        console.error("초기 데이터 로딩 오류:", error);
        setErrorMessage("초기 데이터를 불러오는데 실패했습니다.");
      } finally {
        setIsLoading(false);
      }
    };

    fetchData();
  }, []);

  // 폼 핸들러
  const handleFormChange = useCallback((e) => {
    const { name, value } = e.target;
    setFormData((prev) => ({ ...prev, [name]: value }));
  }, []);

  const handleDropdownChange = useCallback((name, value) => {
    setFormData((prev) => ({ ...prev, [name]: value }));
  }, []);

  const handleOptionsChange = useCallback((type, updatedOptions) => {
    setOptions((prev) => ({ ...prev, [type]: updatedOptions }));
  }, []);

  // 랜덤 코드 생성
  const generateRandomCode = useCallback(() => {
    const characters = "ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789";
    let result = "";
    for (let i = 0; i < 6; i++) {
      result += characters.charAt(Math.floor(Math.random() * characters.length));
    }
    return result;
  }, []);

  // 코드 생성
  const handleSubmit = useCallback(async () => {
    // 필수 항목 검증
    if (!adTitle) {
      alert("광고제목은 필수 항목입니다.");
      return;
    }
    const requiredFields = [
      { key: 'hospital_name_id', label: '병원명' },
      { key: 'advertising_company_id', label: '매체' },
      { key: 'ad_number', label: '랜딩번호' },
      { key: 'event_name_id', label: '이벤트명' },
      { key: 'marketer', label: '마케터' },
      { key: 'domain', label: '도메인' },
    ];
    for (const { key, label } of requiredFields) {
      const val = formData[key];
      const isEmpty = Array.isArray(val) ? val.length === 0 : !val;
      if (isEmpty) {
        alert(`${label}은(는) 필수 항목입니다.`);
        return;
      }
    }

    const urlCode = generateRandomCode();
    const dataToSubmit = {
      ...formData,
      url_code: urlCode,
      ad_title: adTitle,
    };

    try {
      setIsLoading(true);
      setErrorMessage("");
      const token = localStorage.getItem("token");
      const response = await axios.post("/api/urlCode/new", dataToSubmit, {
        headers: { Authorization: `Bearer ${token}` },
      });

      if (response.data.success) {
        const created = response.data.data;
        const domainLabel = (options.domain || []).find(d => String(d.value) === String(formData.domain))?.label || '';
        const generated = {
          ad_title: created.ad_title,
          landing: buildLandingUrl(domainLabel, created.ad_number, created.url_code, formData.hospital_name_id, hospitals),
          source_link: created.source_link || "",
          // 불러오기용 폼 데이터 스냅샷
          snapshot: { ...formData, ad_title: adTitle },
          createdAt: new Date().toLocaleString("ko-KR"),
        };
        setLastGenerated(generated);
        // API에서 최근 코드 재조회
        try {
          const recentRes = await axios.get("/api/urlCode/recent");
          if (recentRes.data.success) {
            const recents = (recentRes.data.data || []).map((c) => {
              const rDomainLabel = (options.domain || []).find(d => String(d.value) === String(c.domain))?.label || '';
              return {
              ad_title: c.ad_title || "",
              ad_number: c.ad_number || "",
              landing: buildLandingUrl(rDomainLabel, c.ad_number, c.url_code, c.hospital_name_id, hospitals),
              source_link: c.source_link || "",
              createdAt: new Date(c.created_at).toLocaleString("ko-KR"),
              snapshot: {
                ad_title: c.ad_title || "",
                ad_number: c.ad_number || "",
                hospital_name_id: c.hospital_name_id || "",
                event_name_id: c.event_name_id
                  ? (Array.isArray(c.event_name_id)
                    ? c.event_name_id.map(Number)
                    : c.event_name_id.split(",").map(s => Number(s.trim())).filter(n => !isNaN(n) && n > 0))
                  : [],
                advertising_company_id: c.advertising_company_id || "",
                region: c.region || "",
                content_type: c.content_type || "",
                marketer: c.marketer || "",
                creator: c.creator || "",
                domain: c.domain || "",
                notes: c.notes || "",
                source_link: c.source_link || "",
              },
            };});
            setRecentCodes(recents);
          }
        } catch {}
        setFormData(initialFormData);
        setAdTitle("");
        setEventResetKey((prev) => prev + 1);
      } else {
        const msg = response.data.msg || "코드 생성에 실패했습니다.";
        setErrorMessage(msg);
        alert(msg);
      }
    } catch (error) {
      console.error("코드 생성 오류:", error);
      const statusCode = error.response?.status;
      const msg =
        error.response?.data?.msg || "코드 생성 중 오류가 발생했습니다.";

      switch (statusCode) {
        case 400:
          alert("중복된 코드입니다. 다시 생성해 주세요.");
          break;
        case 401:
          alert("로그인이 필요합니다. 다시 로그인해주세요.");
          break;
        case 403:
          alert("코드 생성 권한이 없습니다.");
          break;
        case 500:
          alert("서버 오류가 발생했습니다. 잠시 후 다시 시도해주세요.");
          break;
        default:
          alert(msg);
      }
      setErrorMessage(msg);
    } finally {
      setIsLoading(false);
    }
  }, [formData, adTitle, generateRandomCode, initialFormData, options]);

  const [hoveredRecentId, setHoveredRecentId] = useState(null);
  const [recentPreviewPos, setRecentPreviewPos] = useState({ landingX: 0, landingY: 0, sourceLinkX: 0, sourceLinkY: 0 });
  const hoverRecentTimerRef = useRef(null);

  const handleRecentMouseEnter = useCallback((idx, e) => {
    const rect = e.currentTarget.getBoundingClientRect();
    setRecentPreviewPos({
      landingX: rect.right + 72,
      landingY: rect.top,
      sourceLinkX: rect.right + 72 + 136,
      sourceLinkY: rect.top,
    });
    hoverRecentTimerRef.current = setTimeout(() => setHoveredRecentId(idx), 300);
  }, []);

  const handleRecentMouseLeave = useCallback(() => {
    clearTimeout(hoverRecentTimerRef.current);
    setHoveredRecentId(null);
  }, []);

  const handleLoadRecent = useCallback((item) => {
    setFormData(item.snapshot);
    setEventResetKey((prev) => prev + 1);
  }, []);

  return (
    <div className="create-code container">
      <TitleBox mainmenu="코드 생성" />
      <CodeForm
        formData={formData}
        hospitals={hospitals}
        events={events}
        companies={companies}
        options={options}
        isLoading={isLoading}
        onFormChange={handleFormChange}
        onDropdownChange={handleDropdownChange}
        onOptionsChange={handleOptionsChange}
        onAdTitleChange={setAdTitle}
        onSubmit={handleSubmit}
        eventResetKey={eventResetKey}
      />
      {errorMessage && (
        <div className="error-message" style={{ color: "red", margin: "10px 0", padding: "10px", backgroundColor: "#ffebee", borderRadius: "4px" }}>
          {errorMessage}
        </div>
      )}

      {/* 생성 결과 */}
      {lastGenerated && (
        <div className="generated-result">
          <div className="generated-result-header">
            <span className="generated-result-title">코드 생성 완료</span>
            <span className="generated-result-badge">✓</span>
          </div>
          <div className="generated-result-body">
            <div className="generated-result-row">
              <span className="generated-result-label">광고제목</span>
              <span className="generated-result-value">{lastGenerated.ad_title || "-"}</span>
            </div>
            <div className="generated-result-row">
              <span className="generated-result-label">랜딩주소</span>
              <span className="generated-result-value mono">{lastGenerated.landing}</span>
              <button className="generated-copy-btn" onClick={() => navigator.clipboard.writeText(lastGenerated.landing)}>복사</button>
            </div>
            {lastGenerated.source_link && (
              <div className="generated-result-row">
                <span className="generated-result-label">시안주소</span>
                <a className="generated-result-value link" href={lastGenerated.source_link} target="_blank" rel="noreferrer">{lastGenerated.source_link}</a>
              </div>
            )}
          </div>
        </div>
      )}

      {/* 최근 생성 5개 */}
      {recentCodes.length > 0 && (
        <div className="recent-codes">
          <div className="recent-codes-header">
            <span className="recent-codes-title">최근 생성 코드</span>
            <span className="recent-codes-count">{recentCodes.length}개</span>
          </div>
          <div className="recent-codes-grid">
            {recentCodes.map((item, idx) => (
              <div
                key={idx}
                className="recent-code-card"
                onClick={() => handleLoadRecent(item)}
                onMouseEnter={(e) => handleRecentMouseEnter(idx, e)}
                onMouseLeave={handleRecentMouseLeave}
              >
                <div className="recent-code-card-title">{item.ad_title || "-"}</div>
                <div className="recent-code-card-landing">{item.landing}</div>
                <div className="recent-code-card-footer">
                  <span className="recent-code-card-date">{item.createdAt}</span>
                  <div className="recent-code-card-actions" onClick={e => e.stopPropagation()}>
                    <button
                      className="recent-copy-btn"
                      onClick={() => navigator.clipboard.writeText(item.landing)}
                    >복사</button>
                    <button className="recent-load-btn" onClick={() => handleLoadRecent(item)}>불러오기</button>
                  </div>
                </div>
                {hoveredRecentId === idx && item.ad_number && (
                  <LandingImagePreview adNumber={item.ad_number} x={recentPreviewPos.landingX} y={recentPreviewPos.landingY} />
                )}
                {hoveredRecentId === idx && item.source_link && (
                  <RecentSourceLinkPreview url={item.source_link} x={recentPreviewPos.sourceLinkX} y={recentPreviewPos.sourceLinkY} />
                )}
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};

export default React.memo(CreateCode);
