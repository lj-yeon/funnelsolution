// 휴가 수정/삭제 관련 컨트롤러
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

// 휴가 수정
const updateVacationController = (req, res) => {
  log(`API 호출: PUT /vacation/:id`, req.userId);

  const { id } = req.params;
  const { type, start_date, end_date, memo } = req.body;

  const all = readData();
  const index = all.findIndex((v) => String(v.id) === String(id));

  if (index === -1) {
    return res.status(404).json({
      success: false,
      data: null,
      msg: "해당 휴가 항목을 찾을 수 없습니다.",
    });
  }

  const vacation = all[index];

  if (vacation.user_id !== req.userId) {
    return res.status(403).json({
      success: false,
      data: null,
      msg: "본인의 휴가만 수정할 수 있습니다.",
    });
  }

  // type 유효성 검증
  if (type && !VALID_TYPES.includes(type)) {
    return res.status(400).json({
      success: false,
      data: null,
      msg: `type은 ${VALID_TYPES.join(", ")} 중 하나여야 합니다.`,
    });
  }

  // end_date >= start_date 검증
  const newStart = start_date || vacation.start_date;
  const newEnd = end_date || vacation.end_date;
  if (newEnd < newStart) {
    return res.status(400).json({
      success: false,
      data: null,
      msg: "end_date는 start_date보다 이전일 수 없습니다.",
    });
  }

  all[index] = {
    ...vacation,
    type: type || vacation.type,
    start_date: start_date || vacation.start_date,
    end_date: end_date || vacation.end_date,
    memo: memo !== undefined ? memo : vacation.memo,
  };

  writeData(all);

  log(`휴가 수정 완료 id:${id} | ${all[index].user_name} | ${all[index].type} | ${all[index].start_date}~${all[index].end_date} | memo:${all[index].memo}`, req.userId);

  return res.status(200).json({
    success: true,
    data: all[index],
    msg: "휴가가 성공적으로 수정되었습니다.",
  });
};

// 휴가 삭제
const deleteVacationController = (req, res) => {
  log(`API 호출: DELETE /vacation/:id`, req.userId);

  const { id } = req.params;

  const all = readData();
  const index = all.findIndex((v) => String(v.id) === String(id));

  if (index === -1) {
    return res.status(404).json({
      success: false,
      data: null,
      msg: "해당 휴가 항목을 찾을 수 없습니다.",
    });
  }

  const vacation = all[index];

  if (vacation.user_id !== req.userId) {
    return res.status(403).json({
      success: false,
      data: null,
      msg: "본인의 휴가만 삭제할 수 있습니다.",
    });
  }

  const deleted = all.splice(index, 1)[0];
  writeData(all);

  log(`휴가 삭제 완료 id:${id} | ${deleted.user_name} | ${deleted.type} | ${deleted.start_date}~${deleted.end_date} | memo:${deleted.memo}`, req.userId);

  return res.status(200).json({
    success: true,
    data: { deletedItem: deleted },
    msg: "휴가가 성공적으로 삭제되었습니다.",
  });
};

module.exports = {
  updateVacationController,
  deleteVacationController,
};
