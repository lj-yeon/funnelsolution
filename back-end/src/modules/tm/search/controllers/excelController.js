const prisma = require("../../../../lib/prisma");
const createTmDataFromExcel = require("./createTmDataFromExcel");

const XLSX = require("xlsx");

// 타임스탬프 로그 함수
const log = (message, userId = null) => {
  const now = new Date().toISOString().replace('T', ' ').substring(0, 19);
  const userInfo = userId ? ` [user:${userId}]` : '';
  console.log(`[${now}] [tm]${userInfo} ${message}`);
};

// 실패한 이름을 엑셀로 저장하는 함수
function saveFailedNamesToExcel(failedNames, filePath = "failed_names.xlsx") {
  const worksheetData = failedNames.map((name) => ({ 이름: name }));
  const worksheet = XLSX.utils.json_to_sheet(worksheetData);
  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, worksheet, "실패한 이름");
  XLSX.writeFile(workbook, filePath);
  return filePath;
}

// 날짜와 시간을 한국 시간대로 조정하는 함수
const adjustToKST = (dateStr) => {
  if (!dateStr) return null; // dateStr이 null이거나 undefined인 경우 null 반환

  const date = new Date(dateStr);
  date.setHours(date.getHours() + 9); // UTC에서 KST로 9시간 더함
  return date;
};

const postTmData = async (req, res) => {
  log('API 호출: POST /tm/search/tm-excel', req.userId);
  try {
    if (!req.file || !req.file.buffer) {
      return res.status(400).json({ error: "엑셀 파일이 필요합니다." });
    }

    const data = createTmDataFromExcel(req.file.buffer); // 엑셀 → JSON
    // console.log(data);

    // 필수 필드 검증
    const missingFieldsErrors = [];
    data.forEach((item, index) => {
      const missingFields = [];
      if (!item.name || (typeof item.name === 'string' && item.name.trim() === "")) missingFields.push("이름");
      if (!item.phone || (typeof item.phone === 'string' && item.phone.trim() === "")) missingFields.push("전화번호");
      if (item.distribution_count === undefined || item.distribution_count === null || item.distribution_count === "") missingFields.push("분배횟수");
      if (!item.distribution_time) missingFields.push("담당자배정시간");

      if (missingFields.length > 0) {
        missingFieldsErrors.push(`엑셀 ${index + 2}행: ${missingFields.join(", ")} 필드가 누락되었습니다.`);
      }
    });

    if (missingFieldsErrors.length > 0) {
      return res.status(400).json({
        error: "필수 필드가 누락된 데이터가 있습니다.",
        details: missingFieldsErrors
      });
    }

    // 데이터 처리
    const successCount = { count: 0 };
    const failedNames = [];
    const errorDetails = [];

    const results = await Promise.all(
      data.map(async (item, index) => {
        try {
          // hospital_name_id 조회
          let hospital_name_id = null;
          if (item.hospital_name) {
            const hospital = await prisma.hospital_name.findFirst({
              where: { name: item.hospital_name },
              select: { id: true },
            });
            if (!hospital) {
              throw new Error(`병원 이름 찾을 수 없음 "${item.hospital_name}"`);
            }
            hospital_name_id = hospital.id;
          }
          const getUtcDateRangeFromKstStr = (kstDateStr) => {
            const dateOnly = kstDateStr.split("T")[0]; // "2025-04-29"
            const utcStart = `${dateOnly}T00:00:00.000Z`; // KST 기준 시작 → UTC 그대로 해석됨
            const utcEnd = `${dateOnly}T23:59:59.999Z`; // 끝 → UTC 기준 그대로
            return { utcStart, utcEnd };
          };

          const { utcStart, utcEnd } = getUtcDateRangeFromKstStr(item.date);

          // customer_db 테이블에서 name과 phone이 일치하는 모든 레코드 조회
          const customers = await prisma.customer_db.findMany({
            where: {
              name: item.name,
              phone: item.phone,
              date: {
                gte: utcStart,
                lt: utcEnd,
              },
              url_code_setting_customer_db_url_code_setting_idTourl_code_setting:
                {
                  hospital_name_url_code_setting_hospital_name_idTohospital_name:
                    {
                      name: item.hospital_name,
                    },
                },
            },
            select: {
              id: true,
              url_code_setting_id: true,
            },
            orderBy: {
              date: "asc", // 가장 먼저 들어온 데이터 기준으로 정렬
            },
          });

          // hospital_name_id가 일치하는 customer만 필터링
          let customer = null;
          for (const c of customers) {
            const urlSetting = await prisma.url_code_setting.findUnique({
              where: { id: c.url_code_setting_id },
              select: { hospital_name_id: true },
            });
            if (
              urlSetting &&
              urlSetting.hospital_name_id === hospital_name_id
            ) {
              customer = c;
              break;
            }
          }

          if (!customer) {
            failedNames.push(item.name);
            errorDetails.push(
              `❌ [${index}] ${item.name}: 고객DB에 이름, 전화번호, 병원이 일치하는 데이터가 없습니다.`
            );
            return null;
          }

          // user 테이블에서 user_name 이름이 일치하는 레코드 조회
          const user = await prisma.user.findFirst({
            where: {
              name: item.user_name,
            },
            select: {
              user_id: true,
            },
          });

          if (!user) {
            throw new Error(
              `"${item.user_name}" 이름을 가진 사용자를 찾을 수 없습니다.`
            );
          }

          // tm 테이블에서 customer_id를 사용한 데이터가 있는지 확인
          const existingTm = await prisma.tm.findFirst({
            where: {
              customer_id: customer.id,
            },
          });

          let updatedTm;

          let distribution_time = null;

          if (existingTm) {
            // ✅ 기존 tm 데이터 업데이트 시
            if (
              item.user_name &&
              user &&
              existingTm.user_id !== user.user_id &&
              !item.distribution_time
            ) {
              distribution_time = adjustToKST(new Date()); // user가 변경됨 → 오늘 날짜
            }

            // tm 테이블 업데이트
            const updateData = {
              reserver_name: item.reserver_name,
              reserver_phone: item.reserver_phone,
              call_history: item.call_history,
              call_count: item.call_count,
              reservation_date: adjustToKST(item.reservation_date),
              payment_date: adjustToKST(item.payment_date),
              visit_status: item.visit_status,
              event_memo: item.event_memo,
              call_memo: item.call_memo,
              follow_up_time: adjustToKST(item.follow_up_time),
              total_payment: item.total_payment,
              consultation_fee: item.consultation_fee,
              distribution_time: adjustToKST(item.distribution_time),
              distribution_count: item.distribution_count,
              updated_at: adjustToKST(new Date()),
            };

            // user가 존재하는 경우에만 user_id 추가
            if (user) {
              updateData.user_id = user.user_id;
            }

            updatedTm = await prisma.tm.updateMany({
              where: {
                customer_id: customer.id,
              },
              data: updateData,
            });
          } else {
            if (item.user_name && !item.distribution_time) {
              distribution_time = adjustToKST(item.date);
              distribution_time.setDate(1); // 1일로 변경
            } else {
              distribution_time = adjustToKST(item.distribution_time);
            }

            // tm 테이블에 새 레코드 생성
            updatedTm = await prisma.tm.create({
              data: {
                customer_id: customer.id,
                reserver_name: item.reserver_name,
                reserver_phone: item.reserver_phone,
                call_history: item.call_history,
                call_count: item.call_count,
                reservation_date: adjustToKST(item.reservation_date),
                payment_date: adjustToKST(item.payment_date),
                visit_status: item.visit_status,
                event_memo: item.event_memo,
                call_memo: item.call_memo,
                follow_up_time: adjustToKST(item.follow_up_time),
                total_payment: item.total_payment,
                consultation_fee: item.consultation_fee,
                user_id: user.user_id,
                distribution_time: adjustToKST(item.distribution_time),
                distribution_count: item.distribution_count,
                updated_at: adjustToKST(new Date()),
                created_at: adjustToKST(new Date()),
              },
            });
          }

          // ✅ user_id가 존재할 경우 customer_db의 dividend_status 업데이트
          if (user?.user_id) {
            await prisma.customer_db.update({
              where: {
                id: customer.id,
              },
              data: {
                dividend_status: "Y",
              },
            });
          }

          successCount.count++;
          return updatedTm;
        } catch (error) {
          console.error(`❌ [${index}] ${item.name}: ${error.message}`);
          failedNames.push(item.name);
          errorDetails.push(`❌ [${index}] ${item.name}: ${error.message}`);
          return null;
        }
      })
    );

    saveFailedNamesToExcel(failedNames);

    // ✅ 모달에 그대로 표시할 메시지 구성
    const lines = [
      "업로드 처리 결과",
      `총: ${data.length}건`,
      `성공: ${successCount.count}건`,
      `실패: ${failedNames.length}건`,
    ];
    if (failedNames.length > 0) {
      lines.push("", "실패한 이름:", ...failedNames.map((n) => `- ${n}`));
    }
    const message = lines.join("\n");
    // ✅ 프론트 기대 형태로 응답
    return res.status(201).json({
      message, // 모달에 표시
      total: data.length, // 참고용
      success: successCount.count, // 참고용
      failed: failedNames.length, // 참고용
      failedNames, // 필요 시 사용
      errorDetails, // 필요 시 사용
    });
  } catch (error) {
    console.error("데이터 업로드 중 오류 발생:", error);
    res.status(500).json({ error: "데이터 업로드 중 오류가 발생했습니다." });
  }
};

module.exports = { postTmData };