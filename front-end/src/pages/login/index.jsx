import React, { useState, useCallback } from "react";
import axios from "axios";
import { jwtDecode } from "jwt-decode";
import { Link } from "react-router-dom";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { faEye, faEyeSlash } from "@fortawesome/free-solid-svg-icons";
import "./index.css";

function Login() {

  const [formData, setFormData] = useState({
    username: "",
    password: ""
  });

  const [showPassword, setShowPassword] = useState(false);

  const handleLogin = useCallback(async () => {
    try {
      const response = await axios.post("/api/login", {
        username: formData.username,
        password: formData.password,
      });

      const token = response.data.data.token;

      localStorage.setItem("token", token); // 토큰을 항상 localStorage에 저장
      try {
        const decoded = jwtDecode(token); // 토큰 해독
        // 리디렉션 로직: role에 따라 다른 경로로 이동
        if (decoded.role === 5) {
          window.location.href = "/mainReport"; // role이 5일 경우 /mainReport로 리디렉트
        } else if (decoded.role === 6) {
          window.location.href = "/tm/calendar"; // role이 6일 경우 /tm/calendar로 리디렉트
        } else if (decoded.role === 3) {
          window.location.href = "/tm/search"; // role이 3일 경우 /tm/search로 리디렉트
        } else if (decoded.role === 4) {
          window.location.href = "/tm/workstatus"; // role이 4일 경우 /tm/workstatus로 리디렉트
        } else {
          window.location.href = "/branchList"; // 그 외의 경우 /branchList로 리디렉트
        }
      } catch (error) {
        console.error("토큰 해독 오류:", error);
      }
    } catch (error) {
      console.error("로그인 실패:", error.response?.data?.msg || "서버 오류");
      alert("로그인 실패: " + (error.response?.data?.msg || "서버 오류"));
    }
  }, [formData.username, formData.password]);

  return (
    <div className="login-container">
      <h2>
        <img src="/images/logo.png" alt="퍼널스" />
      </h2>
      <input
        type="text"
        id="username"
        value={formData.username}
        onChange={(e) => setFormData(prev => ({ ...prev, username: e.target.value }))}
        required
        placeholder="아이디"
      />
      <div className="password-input-wrapper">
        <input
          type={showPassword ? "text" : "password"}
          id="password"
          value={formData.password}
          onChange={(e) => setFormData(prev => ({ ...prev, password: e.target.value }))}
          required
          placeholder="비밀번호"
        />
        <button
          type="button"
          className="password-toggle"
          onMouseDown={() => setShowPassword(true)}
          onMouseUp={() => setShowPassword(false)}
          onMouseLeave={() => setShowPassword(false)}
          onTouchStart={() => setShowPassword(true)}
          onTouchEnd={() => setShowPassword(false)}
        >
          <FontAwesomeIcon icon={showPassword ? faEye : faEyeSlash} />
        </button>
      </div>


      <button onClick={handleLogin}>로그인</button>

      <div className="login-policy-links">
        <Link to="/privacy-policy">개인정보처리방침</Link>
        <span>|</span>
        <Link to="/terms-of-service">서비스약관</Link>
      </div>
      <p className="copyright">
        Copyright © Funnel Solution All Rights Reserved.
      </p>
    </div>
  );
}

export default Login;
