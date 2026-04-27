// 1. React 및 React 내장 훅 (가장 먼저 로드)
import React from "react";

// 4. 내부 컴포넌트 (상위 → 하위 순서)
import CreateCode from "./components/CreateCode";

const CodePage = () => {
  return <CreateCode />;
};

// React.memo로 컴포넌트 메모이제이션 적용하여 렌더링 최적화
export default React.memo(CodePage);