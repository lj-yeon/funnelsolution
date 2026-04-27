import React, { useEffect, useState, useCallback, useMemo } from "react";
import { useParams, useNavigate } from "react-router-dom";
import axios from "axios";
import { jwtDecode } from "jwt-decode";
import { useEditor, EditorContent } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import Placeholder from "@tiptap/extension-placeholder";
import Underline from "@tiptap/extension-underline";
import TitleBox from "../../../../components/TitleBox";
import "./NoticeDetail.css";

// 툴바 컴포넌트
const MenuBar = ({ editor }) => {
  if (!editor) return null;

  return (
    <div className="tiptap-toolbar">
      <button
        type="button"
        onClick={() => editor.chain().focus().toggleBold().run()}
        className={editor.isActive("bold") ? "is-active" : ""}
      >
        B
      </button>
      <button
        type="button"
        onClick={() => editor.chain().focus().toggleItalic().run()}
        className={editor.isActive("italic") ? "is-active" : ""}
      >
        I
      </button>
      <button
        type="button"
        onClick={() => editor.chain().focus().toggleUnderline().run()}
        className={editor.isActive("underline") ? "is-active" : ""}
      >
        U
      </button>
      <button
        type="button"
        onClick={() => editor.chain().focus().toggleStrike().run()}
        className={editor.isActive("strike") ? "is-active" : ""}
      >
        S
      </button>
      <span className="divider" />
      <button
        type="button"
        onClick={() => editor.chain().focus().toggleHeading({ level: 1 }).run()}
        className={editor.isActive("heading", { level: 1 }) ? "is-active" : ""}
      >
        H1
      </button>
      <button
        type="button"
        onClick={() => editor.chain().focus().toggleHeading({ level: 2 }).run()}
        className={editor.isActive("heading", { level: 2 }) ? "is-active" : ""}
      >
        H2
      </button>
      <button
        type="button"
        onClick={() => editor.chain().focus().toggleHeading({ level: 3 }).run()}
        className={editor.isActive("heading", { level: 3 }) ? "is-active" : ""}
      >
        H3
      </button>
      <span className="divider" />
      <button
        type="button"
        onClick={() => editor.chain().focus().toggleBulletList().run()}
        className={editor.isActive("bulletList") ? "is-active" : ""}
      >
        •
      </button>
      <button
        type="button"
        onClick={() => editor.chain().focus().toggleOrderedList().run()}
        className={editor.isActive("orderedList") ? "is-active" : ""}
      >
        1.
      </button>
      <span className="divider" />
      <button
        type="button"
        onClick={() => editor.chain().focus().toggleBlockquote().run()}
        className={editor.isActive("blockquote") ? "is-active" : ""}
      >
        "
      </button>
      <button
        type="button"
        onClick={() => editor.chain().focus().setHorizontalRule().run()}
      >
        ―
      </button>
    </div>
  );
};

const NoticeDetail = () => {
  const { id } = useParams();
  const navigate = useNavigate();

  const [notice, setNotice] = useState({
    title: "",
    content: "",
    type: "GENERAL",
    user: {
      name: "",
    },
  });
  const [isEditing, setIsEditing] = useState(!id);
  const [isLoading, setIsLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");
  const [successMessage, setSuccessMessage] = useState("");

  // Tiptap 에디터 설정
  const editor = useEditor({
    extensions: [
      StarterKit,
      Underline,
      Placeholder.configure({
        placeholder: "내용을 입력하세요",
      }),
    ],
    content: notice.content,
    editable: isEditing,
    onUpdate: ({ editor }) => {
      const html = editor.getHTML();
      setNotice((prev) => ({ ...prev, content: html }));
      if (errorMessage) setErrorMessage("");
    },
  });

  // 에디터 편집 모드 변경 시 업데이트
  useEffect(() => {
    if (editor) {
      editor.setEditable(isEditing);
    }
  }, [isEditing, editor]);

  // notice.content 변경 시 에디터 내용 업데이트
  useEffect(() => {
    if (editor && notice.content && editor.getHTML() !== notice.content) {
      editor.commands.setContent(notice.content);
    }
  }, [notice.content, editor]);

  // 현재 로그인 사용자 정보 가져오기
  const getCurrentUser = useCallback(() => {
    const token =
      localStorage.getItem("token") || sessionStorage.getItem("token");
    if (token) {
      try {
        const decoded = jwtDecode(token);
        return decoded.name || "";
      } catch (error) {
        console.error("Token decode error:", error);
        return "";
      }
    }
    return "";
  }, []);

  // 새 글 작성 시 현재 사용자를 작성자로 설정
  useEffect(() => {
    if (!id) {
      const currentUserName = getCurrentUser();
      if (currentUserName) {
        setNotice((prevNotice) => ({
          ...prevNotice,
          user: {
            name: currentUserName,
          },
        }));
      }
    }
  }, [id, getCurrentUser]);

  useEffect(() => {
    if (id) {
      const fetchNoticeDetail = async () => {
        setIsLoading(true);
        setErrorMessage("");

        try {
          const token =
            localStorage.getItem("token") || sessionStorage.getItem("token");
          const response = await axios.get(`/api/tm-notice/${id}`, {
            headers: {
              Authorization: `Bearer ${token}`,
            },
          });

          if (response.data.success) {
            setNotice(response.data.data || response.data);
          } else {
            setErrorMessage(
              response.data.msg || "데이터를 불러오는데 실패했습니다."
            );
          }
        } catch (error) {
          const errorMsg =
            error.response?.data?.msg || "공지사항을 불러오는데 실패했습니다.";
          setErrorMessage(errorMsg);
        } finally {
          setIsLoading(false);
        }
      };

      fetchNoticeDetail();
    }
  }, [id]);

  // 입력 필드 변경 핸들러 (메모이제이션)
  const handleInputChange = useCallback(
    (e) => {
      const { name, value } = e.target;
      setNotice((prevNotice) => ({
        ...prevNotice,
        [name]: value,
      }));

      if (errorMessage) {
        setErrorMessage("");
      }
    },
    [errorMessage]
  );


  // 저장 핸들러 (메모이제이션)
  const handleSaveClick = useCallback(async () => {
    if (!notice.title.trim()) {
      setErrorMessage("제목을 입력해주세요.");
      return;
    }

    if (!notice.content.trim()) {
      setErrorMessage("내용을 입력해주세요.");
      return;
    }

    const method = id ? "put" : "post";
    const url = id ? `/api/tm-notice/${id}` : "/api/tm-notice/new";

    setIsLoading(true);
    setErrorMessage("");
    setSuccessMessage("");

    try {
      const token =
        localStorage.getItem("token") || sessionStorage.getItem("token");
      const response = await axios({
        method,
        url,
        data: notice,
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });

      if (
        response.data.success ||
        response.status === 200 ||
        response.status === 201
      ) {
        const successMsg = id
          ? "수정이 완료되었습니다."
          : "새 공지가 작성되었습니다.";
        setSuccessMessage(successMsg);

        setTimeout(() => {
          navigate("/tm/notice");
        }, 1000);
      } else {
        setErrorMessage(response.data.msg || "저장에 실패했습니다.");
      }
    } catch (error) {
      const errorMsg = error.response?.data?.msg || "저장에 실패했습니다.";
      setErrorMessage(errorMsg);
    } finally {
      setIsLoading(false);
    }
  }, [id, notice, navigate]);

  // 삭제 핸들러 (멤모이제이션)
  const handleDeleteClick = useCallback(async () => {
    if (!id) return;

    if (!window.confirm("정말 삭제하시겠습니까?")) {
      return;
    }

    setIsLoading(true);
    setErrorMessage("");
    setSuccessMessage("");

    try {
      const token =
        localStorage.getItem("token") || sessionStorage.getItem("token");
      const response = await axios.delete(`/api/tm-notice/${id}`, {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });

      if (
        response.data.success ||
        response.status === 200 ||
        response.status === 204
      ) {
        setSuccessMessage("삭제가 완료되었습니다.");

        setTimeout(() => {
          navigate("/tm/notice");
        }, 1000);
      } else {
        setErrorMessage(response.data.msg || "삭제에 실패했습니다.");
      }
    } catch (error) {
      const errorMsg = error.response?.data?.msg || "삭제에 실패했습니다.";
      setErrorMessage(errorMsg);
    } finally {
      setIsLoading(false);
    }
  }, [id, navigate]);

  // 작성자 확인 (메모이제이션)
  const isAuthor = useMemo(() => {
    const currentUser = getCurrentUser();
    return currentUser && notice.user.name && currentUser === notice.user.name;
  }, [getCurrentUser, notice.user.name]);

  // 날짜 포맷팅 메모이제이션
  const formattedCreatedDate = useMemo(() => {
    return notice.created_at
      ? new Date(notice.created_at).toISOString().split("T")[0]
      : "";
  }, [notice.created_at]);

  const formattedUpdatedDate = useMemo(() => {
    if (!notice.updated_at) return "";
    const date = new Date(notice.updated_at);
    const dateStr = date.toISOString().split("T")[0];
    const timeStr = date.toISOString().split("T")[1].split(".")[0];
    return `${dateStr} ${timeStr}`;
  }, [notice.updated_at]);

  if (isLoading) {
    return (
      <div className="notice-detail-container container">
        <TitleBox mainmenu="TM" submenu="공지" />
        <div className="loading-message">로딩 중...</div>
      </div>
    );
  }

  return (
    <div className="notice-detail-container container">
      {errorMessage && (
        <div
          className="error-message"
          style={{ color: "red", marginBottom: "10px" }}
        >
          {errorMessage}
        </div>
      )}

      {successMessage && (
        <div
          className="success-message"
          style={{ color: "green", marginBottom: "10px" }}
        >
          {successMessage}
        </div>
      )}
      <div className="detail-head">
        <div className="detail-header-row">
          <div className="detail-type">
            <select
              name="type"
              value={notice.type}
              onChange={handleInputChange}
              disabled={!isEditing} // 수정 모드일 때만 활성화
            >
              <option value="NOTICE">공지</option>
              <option value="GENERAL">일반</option>
            </select>
          </div>

          <div className="action-buttons">
            {!isEditing ? (
              <>
                <button
                  className="back-to-list"
                  onClick={() => navigate(`/tm/notice`)}
                >
                  목록으로
                </button>
                {id && isAuthor && (
                  <>
                    <button className="edit" onClick={() => setIsEditing(true)}>
                      수정하기
                    </button>
                    <button className="delete" onClick={handleDeleteClick}>
                      삭제
                    </button>
                  </>
                )}
              </>
            ) : (
              <>
                <button className="save" onClick={handleSaveClick}>
                  {id ? "저장" : "작성완료"}
                </button>
                <button
                  className="cancel"
                  onClick={() => navigate(`/tm/notice`)}
                >
                  작성취소
                </button>
              </>
            )}
          </div>
        </div>

        <input
          className="detail-title"
          type="text"
          name="title"
          value={notice.title}
          onChange={handleInputChange}
          disabled={!isEditing} // 수정 모드일 때만 활성화
          required
          placeholder="제목을 입력하세요"
        />

        {!isEditing && (
          <div className="disabled">
            <div>
              <label>작성일ㆍ</label>
              <input type="date" value={formattedCreatedDate} disabled />
            </div>
            <div>
              <label>마지막 수정일ㆍ</label>
              <input type="text" value={formattedUpdatedDate} disabled />
            </div>
            <div>
              <label>작성자ㆍ</label>
              <input type="text" value={notice.user.name} disabled />
            </div>
          </div>
        )}
      </div>

      <div className={`detail-content ${isEditing ? "editing" : ""}`}>
        {isEditing && <MenuBar editor={editor} />}
        <EditorContent editor={editor} className="tiptap-editor" />
      </div>
    </div>
  );
};

export default NoticeDetail;
