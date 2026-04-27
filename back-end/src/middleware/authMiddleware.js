const jwt = require("jsonwebtoken");

const authMiddleware = (req, res, next) => {
  const token = req.header("Authorization");
  // console.log(token);
  if (!token) {
    return res.status(401).json({ error: "인증 토큰이 없습니다." });
  }

  try {
    const decoded = jwt.verify(
      token.replace("Bearer ", ""),
      process.env.JWT_SECRET
    );
    req.userId = decoded.user_id; // JWT에 user_id로 저장되어 있음
    req.userName = decoded.name;
    req.role = decoded.role;
    req.hospitalNameId = decoded.hospital_name_id;
    req.hospitalNameIds = decoded.hospital_name_ids; // Role 6용 복수 병원 ID

    next();
  } catch (error) {
    res.status(401).json({ error: "유효하지 않은 토큰입니다." });
  }
};

module.exports = authMiddleware;
