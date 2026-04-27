import React from "react";
import ReactDOM from "react-dom";
import "./AlertModal.css";

const AlertModal = ({ message, onConfirm, onCancel, confirmText = "확인", cancelText = "취소" }) => {
  const modalContent = (
    <div className="alert-modal">
      <div className="alert-modal-content">
        <img
          className="alert-modal-icon"
          src={`${process.env.PUBLIC_URL}/images/warning_icon.png`}
          alt="경고 아이콘"
        />
        <p className="alert-modal-message">{message}</p>
        <div className="alert-modal-actions">
          {onCancel && (
            <button className="alert-modal-button cancel" onClick={onCancel}>
              {cancelText}
            </button>
          )}
          {onConfirm && (
            <button className="alert-modal-button confirm" onClick={onConfirm}>
              {confirmText}
            </button>
          )}
        </div>
      </div>
    </div>
  );

  return ReactDOM.createPortal(modalContent, document.body);
};

export default AlertModal;

//사용예시
{
  /*
   <AlertModal 
  message="정말로 계속하시겠습니까?" 
  onConfirm={() => console.log("확인 클릭됨")}
  onCancel={() => console.log("취소 클릭됨")}
/>
 */
}
