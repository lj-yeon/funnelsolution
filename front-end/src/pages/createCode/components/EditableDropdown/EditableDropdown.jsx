import React, { useState, useEffect, useRef, useCallback, useMemo } from "react";
// axiosConfig의 인터셉터(Authorization 헤더 자동 주입, 401 리다이렉트)가
// 적용되도록 bare "axios" 대신 axiosConfig 모듈에서 import한다.
import axios from "../../../../utils/axiosConfig";
import DeleteBox from "../../../admin/userManagement/components/DeleteBox";
import "./EditableDropdown.css";

const EditableDropdown = ({
  // [FIX 1] options prop이 null/undefined로 내려올 경우 .find/.map/.filter 등에서
  // TypeError가 발생하지 않도록 default value = []를 지정한다.
  options = [],
  selectedValue,
  onChange,
  type,
  placeholder,
  onOptionsChange,
  favoriteKey,
  readOnly = false,
}) => {
  const [isOpen, setIsOpen] = useState(false);
  const [addInput, setAddInput] = useState("");
  const [editingId, setEditingId] = useState(null);
  const [editingValue, setEditingValue] = useState("");
  const [inlineError, setInlineError] = useState("");
  const [deleteConfirm, setDeleteConfirm] = useState(null); // { id, label }
  const [editConfirm, setEditConfirm] = useState(null); // { id, originalLabel, newLabel }
  const [favorites, setFavorites] = useState(() => {
    if (!favoriteKey) return [];
    try {
      return JSON.parse(localStorage.getItem(`favorites_${favoriteKey}`)) || [];
    } catch {
      return [];
    }
  });
  const dropdownRef = useRef(null);

  useEffect(() => {
    function handleClickOutside(event) {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target)) {
        setIsOpen(false);
        // 외부 클릭으로 드롭다운이 닫힐 때 수정 중이던 값도 함께 초기화한다.
        setEditingId(null);
        setEditingValue("");
        setInlineError("");
      }
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const selectedLabel = useMemo(() => {
    const found = options.find((o) => String(o.value) === String(selectedValue));
    return found ? found.label : placeholder || "선택";
  }, [options, selectedValue, placeholder]);

  const sortedOptions = useMemo(() => {
    if (!favoriteKey || favorites.length === 0) return options;
    const favItems = options.filter(o => favorites.includes(o.value));
    const rest = options.filter(o => !favorites.includes(o.value));
    return [...favItems, ...rest];
  }, [options, favorites, favoriteKey]);

  const handleSelect = useCallback(
    (option) => {
      onChange(String(option.value));
      setIsOpen(false);
      setInlineError("");
    },
    [onChange]
  );

  const handleAdd = useCallback(async () => {
    const trimmed = addInput.trim();
    if (!trimmed) return;
    setInlineError("");
    try {
      const response = await axios.post("/api/urlCode/options", {
        type,
        name: trimmed,
      });
      if (response.data.success) {
        const newItem = response.data.data;
        const newId = newItem?.id ?? newItem;
        const serverLabel = newItem?.name ?? trimmed;
        const updated = [
          ...options,
          { value: newId, label: serverLabel },
        ];
        onOptionsChange(updated);
        setAddInput("");
      }
    } catch (error) {
      if (error.response?.status === 409) {
        setInlineError("이미 존재하는 항목입니다.");
      } else {
        setInlineError("추가 중 오류가 발생했습니다.");
      }
    }
  }, [addInput, type, options, onOptionsChange]);

  const handleAddKeyDown = useCallback(
    (e) => {
      if (e.key === "Enter") {
        e.preventDefault();
        handleAdd();
      }
    },
    [handleAdd]
  );

  const handleEditStart = useCallback((option, e) => {
    e.stopPropagation();
    // 다른 항목의 수정 버튼 클릭 시 editingId/editingValue를 새 항목으로 즉시 교체한다.
    // editingId만 바꾸면 이전 editingValue가 새 항목의 input에 노출되는 버그 방지.
    setEditingId(option.value);
    setEditingValue(option.label);
    setInlineError("");
  }, []);

  const handleEditSave = useCallback(
    (id) => {
      const trimmed = editingValue.trim();
      if (!trimmed) return;
      const original = options.find(o => String(o.value) === String(id));
      setEditConfirm({ id, originalLabel: original?.label || "", newLabel: trimmed });
    },
    [editingValue, options]
  );

  const handleEditKeyDown = useCallback(
    (e, id) => {
      if (e.key === "Enter") {
        e.preventDefault();
        handleEditSave(id);
      }
      if (e.key === "Escape") {
        // Escape 취소 시 editingId/editingValue/inlineError 모두 초기화한다.
        setEditingId(null);
        setEditingValue("");
        setInlineError("");
      }
    },
    [handleEditSave]
  );

  const executeEdit = useCallback(async () => {
    if (!editConfirm) return;
    const { id, newLabel } = editConfirm;
    setEditConfirm(null);
    setInlineError("");
    try {
      const response = await axios.put(`/api/urlCode/options/${id}`, {
        name: newLabel,
      });
      if (response.data.success) {
        const serverLabel = response.data.data?.name ?? newLabel;
        const updated = options.map((o) =>
          String(o.value) === String(id) ? { ...o, label: serverLabel } : o
        );
        onOptionsChange(updated);
        setEditingId(null);
        setEditingValue("");
      }
    } catch (error) {
      if (error.response?.status === 409) {
        setInlineError("이미 존재하는 항목입니다.");
      } else {
        setInlineError("수정 중 오류가 발생했습니다.");
      }
    }
  }, [editConfirm, options, onOptionsChange]);

  const handleFavoriteToggle = useCallback((e, value) => {
    e.stopPropagation();
    setFavorites(prev => {
      const updated = prev.includes(value)
        ? prev.filter(v => v !== value)
        : [...prev, value];
      localStorage.setItem(`favorites_${favoriteKey}`, JSON.stringify(updated));
      return updated;
    });
  }, [favoriteKey]);

  const handleDelete = useCallback((id, e) => {
    e.stopPropagation();
    const target = options.find(o => String(o.value) === String(id));
    setDeleteConfirm({ id, label: target?.label || "" });
  }, [options]);

  const executeDelete = useCallback(async () => {
    if (!deleteConfirm) return;
    const { id } = deleteConfirm;
    setDeleteConfirm(null);
    setInlineError("");
    try {
      const response = await axios.delete(`/api/urlCode/options/${id}`);
      if (response.data.success) {
        if (editingId === id) {
          setEditingId(null);
          setEditingValue("");
        }
        const updated = options.filter((o) => String(o.value) !== String(id));
        onOptionsChange(updated);
        if (String(selectedValue) === String(id)) {
          onChange("");
        }
      }
    } catch (error) {
      setInlineError("삭제 중 오류가 발생했습니다.");
    }
  }, [deleteConfirm, editingId, options, onOptionsChange, selectedValue, onChange]);

  return (
    <div className="editable-dropdown" ref={dropdownRef}>
      <div
        className="editable-dropdown-header"
        onClick={() => {
          setIsOpen((prev) => !prev);
          setEditingId(null);
          setEditingValue("");
          setInlineError("");
        }}
      >
        <span className="editable-dropdown-label">{selectedLabel}</span>
        <span className={`editable-dropdown-arrow ${isOpen ? "open" : ""}`}></span>
      </div>

      {isOpen && (
        <div className="editable-dropdown-options">
          <div className="editable-dropdown-options-list">
            {sortedOptions.length > 0 ? (
              sortedOptions.map((option) => (
                <div
                  key={option.value}
                  className={`editable-dropdown-option ${
                    String(option.value) === String(selectedValue) ? "selected" : ""
                  }`}
                  onClick={() => {
                    if (editingId !== option.value) handleSelect(option);
                  }}
                >
                  {editingId === option.value ? (
                    <input
                      className="editable-dropdown-edit-input"
                      type="text"
                      value={editingValue}
                      onChange={(e) => setEditingValue(e.target.value)}
                      onKeyDown={(e) => handleEditKeyDown(e, option.value)}
                      onClick={(e) => e.stopPropagation()}
                      autoFocus
                    />
                  ) : (
                    <span className="editable-dropdown-option-label">{option.label}</span>
                  )}
                  {favoriteKey && (
                    <span
                      onClick={(e) => handleFavoriteToggle(e, option.value)}
                      style={{
                        cursor: "pointer",
                        color: favorites.includes(option.value) ? "#f5a623" : "#ccc",
                        fontSize: "14px",
                        marginLeft: "4px",
                        marginRight: "4px",
                        flexShrink: 0,
                      }}
                    >
                      ★
                    </span>
                  )}
                  {!readOnly && (
                    <div className="editable-dropdown-option-actions">
                      {editingId === option.value ? (
                        <button
                          className="editable-dropdown-action-btn save"
                          onClick={(e) => {
                            e.stopPropagation();
                            handleEditSave(option.value);
                          }}
                          title="저장"
                        >
                          ✓
                        </button>
                      ) : (
                        <button
                          className="editable-dropdown-action-btn edit"
                          onClick={(e) => handleEditStart(option, e)}
                          title="수정"
                        >
                          <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="#888" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                            <path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/>
                            <path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"/>
                          </svg>
                        </button>
                      )}
                      <button
                        className="editable-dropdown-action-btn delete"
                        onClick={(e) => handleDelete(option.value, e)}
                        title="삭제"
                      >
                        ✕
                      </button>
                    </div>
                  )}
                </div>
              ))
            ) : (
              <div className="editable-dropdown-no-options">옵션이 없습니다.</div>
            )}
          </div>

          {inlineError && (
            <div className="editable-dropdown-error">{inlineError}</div>
          )}

          {!readOnly && (
            <div className="editable-dropdown-add-row">
              <input
                type="text"
                className="editable-dropdown-add-input"
                value={addInput}
                onChange={(e) => setAddInput(e.target.value)}
                onKeyDown={handleAddKeyDown}
                placeholder="새 항목 입력"
                onClick={(e) => e.stopPropagation()}
              />
              <button
                className="editable-dropdown-add-btn"
                onClick={(e) => {
                  e.stopPropagation();
                  handleAdd();
                }}
              >
                추가
              </button>
            </div>
          )}
        </div>
      )}
      {deleteConfirm && (
        <DeleteBox
          message={`"${deleteConfirm.label}" 항목을 삭제하시겠습니까?`}
          onCancel={() => setDeleteConfirm(null)}
          onConfirm={executeDelete}
        />
      )}
      {editConfirm && (
        <DeleteBox
          message={`"${editConfirm.originalLabel}"을(를) "${editConfirm.newLabel}"으로 수정하시겠습니까?`}
          onCancel={() => {
            setEditConfirm(null);
          }}
          onConfirm={executeEdit}
        />
      )}
    </div>
  );
};

export default React.memo(EditableDropdown);
