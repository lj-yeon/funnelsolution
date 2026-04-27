import React, { useMemo, useEffect, useRef } from "react";

// 날짜 계산 헬퍼를 순수 함수로 분리.
// useState 초기값으로 고정하던 것을 제거하여, useMemo 재실행 시마다 최신 날짜를 반영한다.
const getTodayString = () => {
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}${m}${day}`;
};

const AdTitlePreview = ({
  adNumber,
  mediaName,
  notes,
  creatorName,
  regionName,
  onTitleChange,
}) => {
  const title = useMemo(() => {
    // [Fix 1] adNumber === 0 같은 숫자 0도 유효한 랜딩번호로 취급한다.
    // 이전 코드: adNumber ? ... 는 0을 falsy로 평가하여 [0] 포맷을 생성하지 못했다.
    const adNum =
      adNumber !== null && adNumber !== undefined && adNumber !== ""
        ? `[${adNumber}]`
        : "";
    const media = mediaName || "";

    // [Fix 2] 매체는 필수 항목(CodeForm에서 required로 지정)이므로,
    // adNumber가 있어도 mediaName이 없으면 스펙 포맷 [랜딩번호]매체_... 를 완성할 수 없다.
    // 이전 코드: !adNum && !media 조건은 adNumber만 있고 media가 없는 경우를
    // 통과시켜 "[123]_20260325" 같은 스펙 위반 포맷을 출력했다.
    if (!adNum || !media) return "";

    // 필수 prefix: [랜딩번호]매체 를 구분자 없이 붙여 구성
    const prefix = `${adNum}${media}`;

    const optionalSegments = [];
    if (notes) optionalSegments.push(notes);
    if (creatorName) optionalSegments.push(creatorName);
    if (regionName) optionalSegments.push(regionName);

    // useMemo 실행 시점의 날짜를 사용하므로, 항상 최신 날짜를 반영
    const dateStr = getTodayString();

    // 세그먼트 배열에 날짜도 포함시켜 join으로 '_' 연결.
    // 선택항목이 모두 비어 있어도 prefix와 날짜 사이에
    // 정확히 '_' 하나만 들어가며, 연속 '__' 가 생기지 않는다.
    const segments = [...optionalSegments, dateStr];

    return `${prefix}_${segments.join("_")}`;
  }, [adNumber, mediaName, notes, creatorName, regionName]);

  // onTitleChange를 ref로 저장하여 의존성 배열에서 제거.
  // onTitleChange가 매 렌더마다 새 함수 참조로 내려와도 useEffect 가 재실행되지 않아
  // 부모 상태 업데이트 → 리렌더 → useEffect 재실행의 무한 루프를 방지한다.
  const onTitleChangeRef = useRef(onTitleChange);
  useEffect(() => {
    onTitleChangeRef.current = onTitleChange;
  });

  useEffect(() => {
    if (onTitleChangeRef.current) {
      onTitleChangeRef.current(title);
    }
  }, [title]);

  return (
    <div style={{ display: "flex", alignItems: "center", gap: "8px", padding: "8px 0", fontSize: "13px", color: "#374151" }}>
      <span style={{ fontWeight: 600, whiteSpace: "nowrap", color: "#6b7280" }}>광고제목</span>
      <span style={{ color: title ? "#111827" : "#9ca3af", fontFamily: "monospace" }}>
        {title || "랜딩번호·매체 입력 시 자동생성"}
      </span>
    </div>
  );
};

export default React.memo(AdTitlePreview);
