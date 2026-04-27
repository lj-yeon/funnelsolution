// 휴가 등록 관련 컨트롤러
const fs = require("fs");
const path = require("path");

const DATA_PATH = path.join(__dirname, "../../../../data/vacations.json");
const readData = () => JSON.parse(fs.readFileSync(DATA_PATH, "utf-8"));
const writeData = (data) =>
  fs.writeFileSync(DATA_PATH, JSON.stringify(data, null, 2), "utf-8");

const log = (message, userId = null) => {
  const now = new Date().toISOString().replace("T", " ").substring(0, 19);
  const userInfo = userId ? ` [user:${userId}]` : "";
  console.log(`[${now}] [vacation]${userInfo} ${message}`);
};

const VALID_TYPES = ["연차", "반차", "병가"];

// 휴가 등록
const createVacationController = (req, res) => {
  log("API 호출: POST /vacation/new", req.userId);

  const { type, start_date, end_date, memo } = req.body;

  // type 유효성 검증
  if (!type || !VALID_TYPES.includes(type)) {
    return res.status(400).json({
      success: false,
      data: null,
      msg: `type은 ${VALID_TYPES.join(", ")} 중 하나여야 합니다.`,
    });
  }

  // start_date, end_date 필수 검증
  if (!start_date || !end_date) {
    return res.status(400).json({
      success: false,
      data: null,
      msg: "start_date와 end_date는 필수입니다.",
    });
  }

  // end_date >= start_date 검증
  if (end_date < start_date) {
    return res.status(400).json({
      success: false,
      data: null,
      msg: "end_date는 start_date보다 이전일 수 없습니다.",
    });
  }

  const all = readData();

  const newVacation = {
    id: Date.now(),
    user_id: req.userId,
    user_name: req.userName,
    user_role: req.role,
    type,
    start_date,
    end_date,
    memo: memo || "",
    created_at: new Date().toISOString(),
  };

  all.push(newVacation);
  writeData(all);

  log(`휴가 등록 완료 id:${newVacation.id} | ${newVacation.user_name} | ${newVacation.type} | ${newVacation.start_date}~${newVacation.end_date} | memo:${newVacation.memo}`, req.userId);

  return res.status(201).json({
    success: true,
    data: newVacation,
    msg: "휴가가 성공적으로 등록되었습니다.",
  });
};

module.exports = {
  createVacationController,
};
