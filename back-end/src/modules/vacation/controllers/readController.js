// 휴가 조회 관련 컨트롤러
const fs = require("fs");
const path = require("path");

const DATA_PATH = path.join(__dirname, "../../../../data/vacations.json");
const readData = () => JSON.parse(fs.readFileSync(DATA_PATH, "utf-8"));

const log = (message, userId = null) => {
  const now = new Date().toISOString().replace("T", " ").substring(0, 19);
  const userInfo = userId ? ` [user:${userId}]` : "";
  console.log(`[${now}] [vacation]${userInfo} ${message}`);
};

// 월별 휴가 조회
const getVacationsController = (req, res) => {
  log("API 호출: GET /vacation/list");

  const { year, month } = req.query;

  const all = readData();

  let result = all;

  if (year && month) {
    const y = parseInt(year, 10);
    const m = parseInt(month, 10);

    // 해당 월의 시작일과 마지막일 계산
    const rangeStart = `${y}-${String(m).padStart(2, "0")}-01`;
    const lastDay = new Date(y, m, 0).getDate();
    const rangeEnd = `${y}-${String(m).padStart(2, "0")}-${String(lastDay).padStart(2, "0")}`;

    // start_date 또는 end_date가 해당 월 범위에 걸치는 항목 필터
    result = all.filter((v) => {
      return v.start_date <= rangeEnd && v.end_date >= rangeStart;
    });
  }

  // 최신순 정렬
  result = result.sort((a, b) => b.id - a.id);

  return res.status(200).json({
    success: true,
    data: result,
    msg: "휴가 목록을 성공적으로 조회했습니다.",
  });
};

module.exports = {
  getVacationsController,
};
