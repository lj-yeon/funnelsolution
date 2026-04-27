# funnelsolution 개발 컨벤션 가이드

## 📋 목차

- [파일/폴더 네이밍 규칙](#파일폴더-네이밍-규칙)
- [코드 스타일 규칙](#코드-스타일-규칙)
- [React 컴포넌트 구조](#react-컴포넌트-구조)
- [네이밍 컨벤션](#네이밍-컨벤션)
- [funnelsolution 특화 규칙](#funnelsolution-특화-규칙)
- [주석 및 문서화](#주석-및-문서화)
- [상태 관리 규칙](#상태-관리-규칙)
- [에러 핸들링](#에러-핸들링)
- [체크리스트](#체크리스트)

---

## 📁 파일/폴더 네이밍 규칙

### 파일 네이밍

| 파일 유형       | 규칙                               | 예시                               |
| --------------- | ---------------------------------- | ---------------------------------- |
| React 컴포넌트  | PascalCase.jsx                     | `SideMenu.jsx`, `UserProfile.jsx`  |
| 컴포넌트 스타일 | PascalCase.css (컴포넌트명과 동일) | `SideMenu.css`, `UserProfile.css`  |
| 커스텀 훅       | camelCase.js, use로 시작           | `useAuth.js`, `useLocalStorage.js` |
| 유틸리티        | camelCase.js                       | `dateUtils.js`, `apiHelper.js`     |
| 전역 스타일     | kebab-case.css                     | `globals.css`, `variables.css`     |

## 폴더 구조

./front-end-folder-structure.md 폴더 구조 참조

## 🏗️ 컴포넌트 구조 규칙

### 컴포넌트 폴더 구성

각 컴포넌트는 독립적인 폴더를 가지며, JSX와 CSS 파일로 구성됩니다:

```
/ComponentName
  ├── ComponentName.jsx    # 컴포넌트 로직
  └── ComponentName.css    # 컴포넌트 전용 스타일
```

### Import 패턴 (렌더링 최적화 순서)

```jsx
// 1. React 및 React 내장 훅 (가장 먼저 로드)
import React, {
  useState,
  useEffect,
  useCallback,
  useMemo,
  useRef,
} from "react";

// 2. React Router 등 React 생태계 라이브러리
import { useLocation, useNavigate, useParams } from "react-router-dom";

// 3. 외부 라이브러리 (번들 크기가 큰 순서)
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import axios from "axios";

// 4. 내부 컴포넌트 (상위 → 하위 순서)
import AlertModal from "../components/AlertModal/AlertModal";
import SideMenu from "../layout/SideMenu/SideMenu";
import UserTable from "../pages/admin/UserTable/UserTable";

// 5. 유틸리티 및 헬퍼 함수 (가벼운 함수들)
import { formatDate, validateInput } from "../utils/helpers";
import { getUserRole, checkPermission } from "../utils/auth";

// 6. CSS 파일 (마지막에 로드하여 스타일 적용)
import "./ComponentName.css";
```

### 컴포넌트 내부 구조 순서

```jsx
function ComponentName({ role, onNavigate }) {
  // 1. Props 구조분해
  // 2. State 선언 (useState, useReducer)
  const [openIndexes, setOpenIndexes] = useState({});
  const [isLoading, setIsLoading] = useState(false);

  // 3. Hooks (Router, 커스텀 훅)
  const location = useLocation();
  const navigate = useNavigate();

  // 4. 일반 함수들
  const isMainMenuActive = useCallback(
    (menu) => location.pathname === menu.path,
    [location.pathname]
  );

  // 5. 이벤트 핸들러
  const handleMenuClick = (path) => {
    navigate(path);
    onNavigate?.(path);
  };

  // 6. Effects (useEffect)
  useEffect(() => {
    // 초기 설정 로직
  }, []);

  // 7. 조건부 렌더링 및 return
  if (isLoading) return <div>Loading...</div>;

  return <nav className="sidebar">{/* JSX 내용 */}</nav>;
}
```

### CSS Import 규칙

```jsx
// ComponentName.jsx
import React from "react";
import "./ComponentName.css"; // 동일한 이름의 CSS 파일

function ComponentName() {
  return <div className="component-name">{/* 컴포넌트 내용 */}</div>;
}

export default ComponentName;
```

### 스타일 클래스 네이밍

```css
/* ComponentName.css */
.component-name {
  /* 기본 컴포넌트 스타일 */
  padding: 1rem;
}

.component-name.header {
  /* 수식자 클래스 - 점으로 연결 */
  font-size: 1.2rem;
}

.component-name.large {
  /* 크기 수식자 */
  font-size: 1.5rem;
}

.component-name.active {
  /* 상태 수식자 */
  background: var(--sidebar-primary);
}

.component-name.disabled {
  /* 비활성화 상태 */
  opacity: 0.5;
  pointer-events: none;
}
```

---

## 🔤 네이밍 컨벤션

### 변수명

| 타입      | 규칙                 | 예시                                         |
| --------- | -------------------- | -------------------------------------------- |
| 일반 변수 | camelCase            | `userData`, `menuItems`, `currentIndex`      |
| Boolean   | is/has/should로 시작 | `isVisible`, `hasPermission`, `shouldUpdate` |
| 배열      | 복수형               | `menuItems`, `userList`, `errorMessages`     |
| 객체      | 단수형 명사          | `userInfo`, `apiConfig`, `menuState`         |

### 함수명

| 타입             | 규칙             | 예시                                              |
| ---------------- | ---------------- | ------------------------------------------------- |
| 이벤트 핸들러    | handle로 시작    | `handleClick`, `handleSubmit`, `handleModalClose` |
| API 함수 (axios) | 동사로 시작      | `fetchUsers`, `createUser`, `updateProfile`       |
| 유틸리티         | 동사/동사구      | `formatDate`, `validateEmail`, `calculateTotal`   |
| Boolean 반환     | is/check로 시작  | `isValid`, `checkPermission`, `hasAccess`         |
| 비동기 함수      | async/await 사용 | `async fetchUserData()`, `async handleSubmit()`   |

### 로컬 변수

| 타입      | 규칙      | 예시                                           |
| --------- | --------- | ---------------------------------------------- |
| 옵션 객체 | camelCase | `defaultOptions`, `initialState`, `menuConfig` |

---

---

## 🎯 funnelsolution 특화 규칙

### 역할 기반 네이밍

```jsx
// ✅ 권장
const userRole = getUserRole();
const hasAdminPermission = checkAdminAccess(userRole);
const menuItems = getMenuItemsByRole(userRole);

// ❌ 비권장
const role = getRole();
const admin = checkAdmin(role);
const items = getItems(role);
```

### 페이지/컴포넌트 분류

| 컴포넌트 타입   | Suffix       | 예시                                 |
| --------------- | ------------ | ------------------------------------ |
| 페이지 컴포넌트 | `~Page.jsx`  | `AdminPage.jsx`, `LoginPage.jsx`     |
| 모달 컴포넌트   | `~Modal.jsx` | `AlertModal.jsx`, `ConfirmModal.jsx` |
| 폼 컴포넌트     | `~Form.jsx`  | `LoginForm.jsx`, `UserForm.jsx`      |
| 테이블 컴포넌트 | `~Table.jsx` | `UserTable.jsx`, `DataTable.jsx`     |

### 메뉴/네비게이션 관련

```jsx
// 메뉴 상태 관리
const [openIndexes, setOpenIndexes] = useState({});
const [activeMenuItem, setActiveMenuItem] = useState(null);

// 메뉴 관련 함수
const toggleSubMenu = (index) => {
  /* ... */
};
const isMainMenuActive = (menuItem) => {
  /* ... */
};
const handleNavigationConfirm = () => {
  /* ... */
};

// 메뉴 데이터 구조
const menuItems = getMenuItemsByRole(role);
const subMenuItems = item.subMenu || [];
```

---

## 📝 주석 및 문서화

### 함수 주석 (기능 설명만 간단히)

```jsx
// 사용자 역할에 따라 메뉴 항목 필터링
const getMenuItemsByRole = (role) => {
  switch (role) {
    case 1:
      return role1MenuItems;
    // ...
  }
};

// 현재 경로와 메뉴 경로 매칭 확인
const isMainMenuActive = (menu) => {
  if (location.pathname === menu.path) {
    return true;
  }

  if (
    menu.subMenu &&
    menu.subMenu.some((subItem) => location.pathname === subItem.path)
  ) {
    return true;
  }

  return false;
};
```

---

## 🔄 상태 관리 규칙

### useState 사용법

```jsx
// ✅ 권장: 명확한 초기값과 의미있는 네이밍
const [userData, setUserData] = useState(null);
const [isLoading, setIsLoading] = useState(false);
const [errorMessage, setErrorMessage] = useState("");

// ✅ 복합 상태는 개별 state로 분리
const [openIndexes, setOpenIndexes] = useState({});
const [modals, setModals] = useState({ isOpen: false, navigateTo: null });

// ❌ 비권장: 모호한 네이밍
const [data, setData] = useState();
const [flag, setFlag] = useState();
```

### useEffect와 API 호출

```jsx
// ✅ 권장: useEffect에서 API 호출
useEffect(() => {
  const fetchData = async () => {
    try {
      const data = await fetchUserById(userId);
      setUserData(data);
    } catch (error) {
      setErrorMessage(error.response?.data?.message || "로드 실패");
    }
  };

  if (userId) fetchData();
}, [userId]);

// ❌ 비권장: .then() 사용 금지
// fetchUser().then(data => setUser(data));
```

````

---

## 🚨 에러 핸들링

### 백엔드 응답 구조 (필수 준수)

모든 백엔드 API 응답은 다음 구조를 따릅니다:

```js
// 성공 응답
{
  "success": true,
  "data": {},
  "msg": "성공 메시지"
}

// 실패 응답
{
  "success": false,
  "msg": "실패 메시지"
}
```

### API 호출 처리 (백엔드 응답 구조 기반)

```jsx
// ✅ 권장: 백엔드 응답 구조에 맞춘 처리
const handleSubmit = async (formData) => {
  try {
    setIsLoading(true);
    const response = await axios.post("/api/users", formData);

    // 백엔드 응답 구조에 따른 성공 처리
    if (response.data.success) {
      setSuccessMessage(response.data.msg);
      onSuccess?.(response.data.data);
    } else {
      setErrorMessage(response.data.msg);
    }
  } catch (error) {
    // 네트워크 에러 또는 예외 상황
    const errorMessage = error.response?.data?.msg || "네트워크 오류가 발생했습니다";
    setErrorMessage(errorMessage);
  } finally {
    setIsLoading(false);
  }
};

// ✅ 성공/실패 분기 처리 예시
const fetchUserData = async (userId) => {
  try {
    const response = await fetchUserById(userId);

    if (response.success) {
      setUserData(response.data);
      setSuccessMessage(response.msg);
    } else {
      setErrorMessage(response.msg);
    }
  } catch (error) {
    const errorMessage = error.response?.data?.msg || "사용자 정보를 불러올 수 없습니다";
    setErrorMessage(errorMessage);
  }
};
```

### 조건부 렌더링

```jsx
// ✅ 권장: early return 사용
if (isLoading) {
  return <Spinner />;
}

if (error) {
  return <ErrorMessage message={error} />;
}

if (!userData) {
  return <EmptyState message="데이터가 없습니다." />;
}

// ✅ optional chaining 활용
return (
  <div>
    <h1>{userData?.name || "이름 없음"}</h1>
    <p>{userData?.profile?.bio ?? "소개글이 없습니다."}</p>
  </div>
);
```

---

## 🌐 API 통신 규칙

### API 폴더 구조 (pages 폴더 기반)

```
/src
  /utils
    /api
      /admin              # pages/admin 폴더에 대응
        ├── userApi.js    # 사용자 관련 API
        ├── blacklistApi.js # 블랙리스트 관련 API
      /tm                 # pages/tm 폴더에 대응
        ├── tmMainApi.js  # TM 메인 관련 API
      /common             # 공통 API
        ├── authApi.js    # 로그인/인증 관련
        ├── uploadApi.js  # 파일 업로드 관련
```

### API 함수 작성 규칙

```jsx
// /utils/api/admin/userApi.js
import apiClient from "../apiClient";

// 사용자 목록 조회
export const fetchUsers = async () => {
  const response = await apiClient.get("/admin/users");
  return response.data;
};

// 사용자 생성
export const createUser = async (userData) => {
  const response = await apiClient.post("/admin/users", userData);
  return response.data;
};

// 사용자 수정
export const updateUser = async (id, userData) => {
  const response = await apiClient.put(`/admin/users/${id}`, userData);
  return response.data;
};
```

### 컴포넌트에서 API 사용

```jsx
// /pages/admin/UserManagement/UserManagement.jsx
import { fetchUsers, createUser } from "../../../utils/api/admin/userApi";

const UserManagement = () => {
  const handleSubmit = async (userData) => {
    try {
      setIsLoading(true);
      const newUser = await createUser(userData);
      setUsers((prev) => [...prev, newUser]);
    } catch (err) {
      const errorMessage = err.response?.data?.msg || "백엔드 msg 필요";
      setError(errorMessage);
    } finally {
      setIsLoading(false);
    }
  };
};
```

---

## 🔧 도구 설정

### Prettier 설정 (.prettierrc)

```json
{
  "tabWidth": 2,
  "semi": true,
  "singleQuote": false,
  "trailingComma": "es2017"
}
```


## ⚠️ 파일 구조 수정 제한사항

### src/components 폴더 보호 규칙
- **절대 금지**: `src/components` 폴더 내부의 파일 및 폴더 구조 수정 금지
- **에이전트 제한**: 모든 자동화 도구 및 에이전트는 `src/components` 폴더 구조 변경 불가
- **파일 이동 금지**: 기존 컴포넌트 파일의 위치 변경 금지
- **폴더 재구성 금지**: 컴포넌트 폴더의 계층 구조 변경 금지

```
✅ 허용된 작업들:
- 기존 컴포넌트 파일 내용 수정
- 새로운 컴포넌트 추가 (기존 구조 유지)
- CSS 파일 내용 수정
```

---

## 🚨 HTTP 상태 코드 (백엔드 응답)

| 코드    | 의미           | 사용 시점           |
| ------- | -------------- | ------------------- |
| **200** | 조회/수정 성공 | GET, PUT 성공       |
| **201** | 생성 성공      | POST 성공           |
| **400** | 잘못된 요청    | 유효성 검사 실패    |
| **401** | 인증 실패      | 로그인 필요         |
| **403** | 권한 없음      | 접근 거부           |
| **404** | 리소스 없음    | 데이터 찾을 수 없음 |
| **409** | 데이터 충돌    | 중복 데이터 생성    |
| **500** | 서버 오류      | 예상치 못한 에러    |

### 백엔드 응답 처리 규칙

```jsx
// ✅ 권장: 백엔드 응답 구조에 따른 처리
const handleApiResponse = async () => {
  try {
    const response = await apiCall();

    // 성공 응답 처리
    if (response.status === 200 || response.status === 201) {
      setData(response.data);
      setSuccessMessage(response.data.msg || "처리 완료");
    }
  } catch (error) {
    // 에러 응답 처리
    const statusCode = error.response?.status;
    const errorMessage = error.response?.data?.msg || "알 수 없는 오류";

    switch (statusCode) {
      case 400:
        setErrorMessage(`잘못된 요청: ${errorMessage}`);
        break;
      case 401:
        setErrorMessage("로그인이 필요합니다");
        // 로그인 페이지로 리다이렉트
        break;
      case 403:
        setErrorMessage("접근 권한이 없습니다");
        break;
      case 404:
        setErrorMessage("요청한 데이터를 찾을 수 없습니다");
        break;
      case 409:
        setErrorMessage(`데이터 충돌: ${errorMessage}`);
        break;
      case 500:
        setErrorMessage("서버 오류가 발생했습니다");
        break;
      default:
        setErrorMessage(errorMessage);
    }
  }
};
```

---

이 컨벤션은 funnelsolution 프로젝트의 코드 품질과 일관성을 위해 제정되었습니다. 모든 팀원이 준수해야 하며, 필요에 따라 업데이트될 수 있습니다.
