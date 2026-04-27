// 1. React 및 React 내장 훅 (가장 먼저 로드)
import React from "react";

// 2. CSS 파일 (마지막에 로드하여 스타일 적용)
import "./BlacklistForm.css";

const BlacklistForm = ({ new_black, onInputChange, onRegister, activeTab }) => {
  const getLabel = () => {
    switch (activeTab) {
      case "name":
        return "블랙 이름";
      case "phone":
        return "블랙 번호";
      case "ip":
        return "블랙 IP";
      default:
        return "블랙 이름";
    }
  };

  const getPlaceholder = () => {
    switch (activeTab) {
      case "name":
        return "블랙 리스트에 추가될 이름/단어를 입력하세요";
      case "phone":
        return "핸드폰번호를 입력하세요";
      case "ip":
        return "블랙 리스트에 추가될 IP를 입력하세요";
      default:
        return "블랙 리스트에 추가될 이름/단어를 입력하세요";
    }
  };

  const getInputType = () => {
    return activeTab === "phone" ? "tel" : "text";
  };

  return (
    <div className="postForm">
      <label>{getLabel()}</label>
      <input
        className="listInput"
        type={getInputType()}
        name={activeTab}
        value={new_black[activeTab]}
        onChange={(e) => {
          const value = e.target.value;
          if (activeTab === "phone") {
            const filteredValue = value.replace(/[^0-9]/g, "");
            onInputChange(activeTab, filteredValue);
          } else {
            onInputChange(activeTab, value);
          }
        }}
        placeholder={getPlaceholder()}
      />
      <button className="listPostBtn" onClick={() => onRegister(activeTab)}>
        등록하기
      </button>
    </div>
  );
};

export default BlacklistForm;
