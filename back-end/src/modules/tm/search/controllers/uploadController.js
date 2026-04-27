const prisma = require("../../../../lib/prisma");
const XLSX = require("xlsx");

// 타임스탬프 로그 함수
const log = (message, userId = null) => {
  const now = new Date().toISOString().replace('T', ' ').substring(0, 19);
  const userInfo = userId ? ` [user:${userId}]` : '';
  console.log(`[${now}] [tm]${userInfo} ${message}`);
};

/**
 * 엑셀 파일에서 고객 DB 데이터를 읽어 customer_db에 삽입
 *
 * 엑셀 형식:
 * - 날짜 | 이름 | 전화번호 | 코드
 *
 * 처리 로직:
 * 1. 코드로 url_code_setting 테이블에서 url_code_setting_id 조회
 * 2. customer_db에 data_status=1로 삽입
 */
const uploadCustomerExcel = async (req, res) => {
  log('API 호출: POST /tm/search/upload-customer-excel', req.userId);
  try {
    // 파일 검증
    if (!req.file || !req.file.buffer) {
      return res.status(400).json({
        success: false,
        msg: "엑셀 파일이 필요합니다."
      });
    }

    // 엑셀 파일 파싱
    const workbook = XLSX.read(req.file.buffer, { type: "buffer" });
    const sheetName = workbook.SheetNames[0];
    const worksheet = workbook.Sheets[sheetName];
    const rawData = XLSX.utils.sheet_to_json(worksheet, { defval: "" });

    if (!rawData || rawData.length === 0) {
      return res.status(400).json({
        success: false,
        msg: "엑셀 파일에 데이터가 없습니다."
      });
    }

    // 데이터 처리
    const successList = [];
    const failedList = [];
    const errorDetails = [];

    for (let i = 0; i < rawData.length; i++) {
      const row = rawData[i];
      const rowNum = i + 2; // 엑셀 행 번호 (헤더 제외)

      try {
        // 필수 필드 검증
        const date = row["날짜"] || row["date"];
        const name = row["이름"] || row["name"];
        const phone = row["전화번호"] || row["phone"];
        const code = row["코드"] || row["code"] || row["url_code"];

        if (!date) {
          throw new Error("날짜 필드가 누락되었습니다.");
        }
        if (!name || (typeof name === 'string' && name.trim() === "")) {
          throw new Error("이름 필드가 누락되었습니다.");
        }
        if (!phone || (typeof phone === 'string' && phone.trim() === "")) {
          throw new Error("전화번호 필드가 누락되었습니다.");
        }
        if (!code || (typeof code === 'string' && code.trim() === "")) {
          throw new Error("코드 필드가 누락되었습니다.");
        }

        // 날짜 파싱 (엑셀 날짜 처리)
        let parsedDate;
        if (typeof date === 'number') {
          // 엑셀 날짜 숫자를 Date로 변환 (날짜 + 시간 포함)
          const excelEpoch = new Date(1899, 11, 30);
          parsedDate = new Date(excelEpoch.getTime() + date * 86400000);
        } else if (typeof date === 'string') {
          parsedDate = new Date(date);
        } else {
          parsedDate = new Date(date);
        }

        if (isNaN(parsedDate.getTime())) {
          throw new Error(`잘못된 날짜 형식: ${date}`);
        }

        // 엑셀에서 온 날짜/시간을 그대로 사용
        // 만약 시간 정보가 없으면 (00:00:00) 현재 시간 사용
        const hasTime = parsedDate.getHours() !== 0 ||
                        parsedDate.getMinutes() !== 0 ||
                        parsedDate.getSeconds() !== 0;

        let utcDate;
        if (hasTime) {
          // 엑셀에 시간 정보가 있으면 그대로 사용하고 32분 빼기
          utcDate = new Date(Date.UTC(
            parsedDate.getFullYear(),
            parsedDate.getMonth(),
            parsedDate.getDate(),
            parsedDate.getHours(),
            parsedDate.getMinutes() - 32,  // 32분 빼기
            parsedDate.getSeconds(),
            parsedDate.getMilliseconds()
          ));
        } else {
          // 시간 정보가 없으면 현재 시간 사용하고 32분 빼기
          const now = new Date();
          utcDate = new Date(Date.UTC(
            parsedDate.getFullYear(),
            parsedDate.getMonth(),
            parsedDate.getDate(),
            now.getHours(),
            now.getMinutes() - 32,  // 32분 빼기
            now.getSeconds(),
            now.getMilliseconds()
          ));
        }

        // 전화번호 정리 (하이픈 제거)
        const cleanPhone = String(phone).replace(/[-\s]/g, '');

        // 코드로 url_code_setting_id 조회
        const urlCodeSetting = await prisma.url_code_setting.findFirst({
          where: {
            url_code: String(code).trim()
          },
          select: {
            id: true,
            url_code: true
          }
        });

        if (!urlCodeSetting) {
          throw new Error(`코드 "${code}"에 해당하는 URL 설정을 찾을 수 없습니다.`);
        }

        // customer_db에 삽입
        const customer = await prisma.customer_db.create({
          data: {
            date: utcDate,
            name: String(name).trim(),
            phone: cleanPhone,
            url_code_setting_id: urlCodeSetting.id,
            data_status: 1,
            dividend_status: "N"
          }
        });

        successList.push({
          row: rowNum,
          name: customer.name,
          phone: customer.phone,
          code: urlCodeSetting.url_code
        });

      } catch (error) {
        console.error(`❌ 행 ${rowNum} 처리 실패:`, error.message);
        failedList.push({
          row: rowNum,
          name: row["이름"] || row["name"] || "N/A",
          error: error.message
        });
        errorDetails.push(`❌ 행 ${rowNum}: ${error.message}`);
      }
    }

    // 응답 메시지 구성
    const lines = [
      "업로드 처리 결과",
      `총: ${rawData.length}건`,
      `성공: ${successList.length}건`,
      `실패: ${failedList.length}건`,
    ];

    if (failedList.length > 0) {
      lines.push("", "실패한 데이터:");
      failedList.forEach(item => {
        lines.push(`- 행 ${item.row} (${item.name}): ${item.error}`);
      });
    }

    const message = lines.join("\n");

    return res.status(201).json({
      success: true,
      msg: "업로드 처리가 완료되었습니다.",
      data: {
        message,
        total: rawData.length,
        successCount: successList.length,
        failedCount: failedList.length,
        successList,
        failedList,
        errorDetails
      }
    });

  } catch (error) {
    console.error("엑셀 업로드 중 오류 발생:", error);
    return res.status(500).json({
      success: false,
      msg: "엑셀 업로드 중 오류가 발생했습니다.",
      error: error.message
    });
  }
};

module.exports = { uploadCustomerExcel };
