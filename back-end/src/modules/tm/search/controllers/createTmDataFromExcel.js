const XLSX = require("xlsx");

function formatExcelDate(excelDate) {
  const date = new Date((excelDate - 25569) * 86400 * 1000);
  return isNaN(date) ? null : date.toISOString().slice(0, 19);
}

const createTmDataFromExcel = (buffer) => {
  const workbook = XLSX.read(buffer, { type: "buffer" });
  const sheet = workbook.Sheets[workbook.SheetNames[0]];
  const jsonData = XLSX.utils.sheet_to_json(sheet);

  const parsed = jsonData.map((row) => ({
    date: formatExcelDate(row["일자"]),
    hospital_name: row["병원명"],
    name: row["신청자이름"],
    phone: row["신청자번호"],
    reserver_name: row["예약자이름"],
    reserver_phone: row["예약자번호"],
    call_history: row["콜내역"],
    call_count: row["콜차수"],
    reservation_date: formatExcelDate(row["예약날짜"]),
    payment_date: formatExcelDate(row["결제날짜"]),
    visit_status: row["방문상태"],
    event_memo: row["이벤트 메모"],
    call_memo: row["통화메모"],
    follow_up_time: formatExcelDate(row["재통화날짜"]),
    total_payment: row["총결제금액"],
    consultation_fee: row["미동의금액"],
    user_name: row["담당자"],
    distribution_time: formatExcelDate(row["담당자배정시간"]),
    distribution_count: row["분배횟수"],

  }));

  return parsed;
};

module.exports = createTmDataFromExcel;
