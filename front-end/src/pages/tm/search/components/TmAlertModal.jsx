export default function TmAlertModal({ open, message, errorDetails, onClose }) {
  if (!open) return null;

  const handleMaskClick = (e) => {
    if (e.target.classList.contains("tm-alert-modal")) {
      onClose();
    }
  };

  return (
    <>
      <div className="tm-alert-modal" onClick={handleMaskClick}>
        <div className="tm-alert-modal-content">
          <button
            type="button"
            className="tm-alert-modal-close"
            onClick={onClose}
            aria-label="Close"
          >
            ×
          </button>
          {/* 스크롤 박스 */}
          <div className="tm-alert-modal-body">
            <pre>{message}</pre><pre>{errorDetails}</pre>
          </div>
        </div>
      </div>
      <style jsx>{`
        .tm-alert-modal {
          position: fixed;
          inset: 0;
          background: rgba(0, 0, 0, 0.5);
          display: flex;
          align-items: center;
          justify-content: center;
          padding: 16px;
          z-index: 1000;
        }
        .tm-alert-modal-content {
          position: relative;
          background: #fff;
          border-radius: 8px;
          width: 100%;
          max-width: 480px;
          padding: 16px;
          box-shadow: 0 4px 16px rgba(0, 0, 0, 0.2);
        }
        .tm-alert-modal-close {
          position: absolute;
          top: 12px;
          right: 12px;
          background: transparent;
          border: none;
          font-size: 20px;
          cursor: pointer;
          color: #666;
        }
        .tm-alert-modal-body {
          max-height: 200px;
          overflow-y: auto;
          padding: 8px;
          margin-bottom: 12px;
          background: #f5f5f5;
          border-radius: 4px;
        }
        .tm-alert-modal-body pre {
          margin: 0;
          white-space: pre-wrap;
          word-break: break-word;
          font-size: 14px;
          line-height: 1.4;
          color: #333;
        }
        .tm-alert-modal-link {
          display: inline-block;
          padding: 8px 16px;
          background: #1976d2;
          color: #fff;
          font-size: 14px;
          border-radius: 4px;
          text-decoration: none;
          transition: background 0.2s;
        }
        .tm-alert-modal-link:hover {
          background: #155fa0;
        }
      `}</style>
    </>
  );
}
