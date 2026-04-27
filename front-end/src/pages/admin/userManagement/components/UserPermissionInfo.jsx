import React from 'react';

const UserPermissionInfo = () => {
  return (
    <div className="container-right">
      <div>
        ※권한 정리(25/12/31 변경)※
        <ul>
          <li>
            <span>[총관리자]</span>
            모든페이지
          </li>
          <li>
            <span>[광고 관리자]</span> '매출 및 실비 설정' 외 모든 페이지
          </li>
          <li>
            <span>[콜관리자]</span> 메인보고서, TM 페이지
          </li>
          <li>
            <span>[콜직원]</span> TM페이지에서 '검색 및 분배' 제외
            <br />
            환자별 디테일페이지 '총결제예상금액',
            <br />
            '미동의금액' 제외
          </li>
          <li>
            <span>[클라이언트]</span> 메인 보고서(저장된 기수 하나만, 일부
            테이블)
          </li>
          <li>
            <span>[클라이언트 확장]</span> 메인 보고서(저장된 기수 하나만,
            일부테이블),
            <br />
            디비 리스트, 에약달력, 환자별 디테일페이지
          </li>
          <li>
            <span>[클라이언트 예약달력]</span> 예약달력, 환자별 디테일페이지
            <br />
            (지난 콜메모/이벤트 메모 제외)
          </li>
        </ul>
        <p>
          <span>*클라이언트 관련 권한</span>
          [DB리스트], [TM페이지] 병원 및 담당자선택 보이지 않음.
          <br />- 본인 병원만 필터링돼서 다른 병원은 보이지 않음.
        </p>
      </div>
    </div>
  );
};

export default UserPermissionInfo;