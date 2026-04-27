import React, { useMemo } from "react";
import "./OtherCustomerMemos.css";

// 날짜 포맷 함수
const formatDateTime = (dateString) => {
  if (!dateString) return '';
  try {
    const date = new Date(dateString);
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const day = String(date.getDate()).padStart(2, '0');
    const hours = String(date.getHours()).padStart(2, '0');
    const minutes = String(date.getMinutes()).padStart(2, '0');
    return `${year}.${month}.${day} ${hours}:${minutes}`;
  } catch {
    return dateString;
  }
};

// 콜메모 파싱 함수
const parseCallMemo = (callMemoFromDB) => {
  if (!callMemoFromDB) return {};

  try {
    const parsed = JSON.parse(callMemoFromDB);
    return parsed;
  } catch {
    // JSON 파싱 실패 시 빈 객체 반환
    return {};
  }
};

// 지난 콜메모의 형식 판별
const getMemoFormat = (item) => {
  const parsed = parseCallMemo(item.memo);
  return Object.keys(parsed).length > 0 ? 'json' : 'text';
};

const OtherCustomerMemos = ({ allCallMemos: all_call_memos, openIndexes, toggleMemo }) => {
  // 콜메모 파싱 (JSON 형태와 텍스트 형태 모두)
  const parsedCallMemos = useMemo(() => {
    return all_call_memos.map((item) => {
      const parsed = parseCallMemo(item.memo);
      const isJson = Object.keys(parsed).length > 0;

      return {
        ...item,
        callMemos: isJson ? parsed : {},
        isJsonFormat: isJson,
        originalMemo: item.memo
      };
    });
  }, [all_call_memos]);

  return (
    <div>
      <div className="other-tm-memos call-memos">
        <h3>콜메모</h3>
        <div>
          {parsedCallMemos.length > 0 ? (
            parsedCallMemos.map((item, customerIdx) => (
              <div key={customerIdx} className="other-customer-section">
                <div className="other-customer-header">
                  <span className="customer-info">
                    {item.name} ({item.matchType === "phone" ? "전화번호" : "예약자번호"} 일치)
                  </span>
                  <span className="customer-date">{item.date ? new Date(new Date(item.date).getTime() - 9 * 60 * 60 * 1000).toLocaleDateString() : ''}</span>
                </div>

                {item.isJsonFormat ? (
                  /* JSON 형태: 차수별 콜메모 표시 */
                  <div className="call-memos-list">
                    {Object.keys(item.callMemos)
                      .map(Number)
                      .sort((a, b) => b - a)
                      .map((callNum) => {
                        const memos = item.callMemos[callNum];
                        const memosArray = Array.isArray(memos) ? memos : [memos];

                        // 같은 차수 내에서 최신순 정렬
                        const sortedMemos = [...memosArray].sort((a, b) => {
                          if (!a.created_at) return 1;
                          if (!b.created_at) return -1;
                          return new Date(b.created_at) - new Date(a.created_at);
                        });

                        const key = `other-call-${customerIdx}-${callNum}`;

                        return (
                          <div key={key} className="call-memo-item">
                            <div
                              className="memo-header"
                              onClick={() => toggleMemo(key)}
                            >
                              <span className="memo-number">{callNum}차 ({sortedMemos.length}개 메모)</span>
                              <span className="memo-toggle">{openIndexes[key] ? "▲" : "▼"}</span>
                            </div>
                            {openIndexes[key] && (
                              <div className="memo-body">
                                {sortedMemos.map((memo, idx) => (
                                  <div key={`${key}-${idx}`} className="memo-item-in-group">
                                    <div className="memo-item-header">
                                      <span className="memo-author">{memo.created_by || '-'}</span>
                                      <span className="memo-datetime">{memo.created_at ? formatDateTime(memo.created_at) : '-'}</span>
                                    </div>
                                    <div className="memo-body-content">{memo.memo}</div>
                                    {memo.updated_at && memo.updated_by && (
                                      <div className="memo-edit-info">
                                        수정자: {memo.updated_by} | 수정시간: {formatDateTime(memo.updated_at)}
                                      </div>
                                    )}
                                    {idx < sortedMemos.length - 1 && <hr className="memo-divider" />}
                                  </div>
                                ))}
                              </div>
                            )}
                          </div>
                        );
                      })}
                  </div>
                ) : (
                  /* 텍스트 형태: 전체 콜메모 */
                  <div className="call-memo-item">
                    <div
                      className="memo-header"
                      onClick={() => toggleMemo(`call-text-${customerIdx}`)}
                    >
                      <span className="memo-number">-</span>
                      <span className="memo-author">-</span>
                      <span className="memo-datetime">-</span>
                      <span className="memo-toggle">{openIndexes[`call-text-${customerIdx}`] ? "▲" : "▼"}</span>
                    </div>
                    {openIndexes[`call-text-${customerIdx}`] && (
                      <div className="memo-body">
                        <div className="memo-body-content">{item.memo}</div>
                      </div>
                    )}
                  </div>
                )}
              </div>
            ))
          ) : (
            <div className="none">지난 콜메모가 없습니다.</div>
          )}
        </div>
      </div>
    </div>
  );
};

export default OtherCustomerMemos;