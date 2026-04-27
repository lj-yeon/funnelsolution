const prisma = require("../../../../lib/prisma");
const { parseKSTtoUTC, getCurrentKST, formatUTCtoKST } = require("../../../../utils/timeUtils");

let io = null;

function setIO(socketIO) {
  io = socketIO;
}

// 고객 TM 데이터 생성 또는 수정
const createOrUpdateCustomerData = async (req, res) => {
  let { tm_data, notification_id } = req.body;
  const { customer_id } = req.params;
  const userRole = req.role;
  const userHospitalId = req.hospitalNameId;
  const userHospitalIds = req.hospitalNameIds;

  try {
    // Role 6: 여러 병원 접근 가능, Role 7: 단일 병원만 접근 가능
    if (userRole === 6 && userHospitalIds) {
      const customer = await prisma.customer_db.findFirst({
        where: {
          id: parseInt(customer_id),
          url_code_setting_customer_db_url_code_setting_idTourl_code_setting: {
            hospital_name_id: { in: userHospitalIds }
          }
        }
      });

      if (!customer) {
        return res.status(404).json({
          success: false,
          data: null,
          msg: "고객 정보를 찾을 수 없습니다."
        });
      }
    } else if (userRole === 7) {
      const customer = await prisma.customer_db.findFirst({
        where: {
          id: parseInt(customer_id),
          url_code_setting_customer_db_url_code_setting_idTourl_code_setting: {
            hospital_name_id: userHospitalId
          }
        }
      });

      if (!customer) {
        return res.status(404).json({
          success: false,
          data: null,
          msg: "고객 정보를 찾을 수 없습니다."
        });
      }
    }

    if (!tm_data) {
      return res.status(400).json({
        success: false,
        data: null,
        msg: "유효한 TM 데이터가 없습니다."
      });
    }

    // JSON 문자열일 경우 안전하게 파싱
    if (typeof tm_data === "string") {
      try {
        tm_data = JSON.parse(tm_data);
      } catch (error) {
        return res.status(400).json({
          success: false,
          data: null,
          msg: "잘못된 JSON 데이터 형식입니다."
        });
      }
    }

    // 객체일 경우 개별 처리 (생성 또는 수정)
    if (!Array.isArray(tm_data)) {
      const existingData = await findCustomerData(customer_id);

      if (existingData) {
        const updatedData = await updateCustomerData(existingData.id, tm_data, notification_id, existingData);
        return res.status(200).json({
          success: true,
          data: updatedData,
          msg: "데이터가 성공적으로 업데이트되었습니다."
        });
      } else {
        const newData = await createCustomerData({
          ...tm_data,
          customer_id: parseInt(customer_id),
        });
        return res.status(201).json({
          success: true,
          data: newData,
          msg: "새 데이터가 성공적으로 생성되었습니다."
        });
      }
    }

    return res.status(200).json({
      success: true,
      data: null,
      msg: "데이터가 성공적으로 처리되었습니다."
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      data: null,
      msg: "TM 데이터 처리 중 오류가 발생했습니다."
    });
  }
};

// TM 데이터 존재 여부 확인
const findCustomerData = async (customer_id) => {
  try {
    return await prisma.tm.findFirst({
      where: { customer_id: parseInt(customer_id) },
    });
  } catch (error) {
    console.error("TM 데이터 조회 중 오류:", error);
    throw new Error("데이터 조회 중 오류가 발생했습니다.");
  }
};

// 기존 TM 데이터 업데이트
const updateCustomerData = async (id, tm_data, notification_id, existingData) => {
  try {

    // 날짜 형식 변환
    const formatDateTime = (dateString) => {
      if (!dateString) return null;
      // 이미 ISO 형식이면 그대로 반환, 아니면 .000Z 추가
      if (dateString.includes("T")) {
        // "YYYY-MM-DDTHH:mm:ss" 형식이면 ".000Z" 추가
        if (dateString.includes(".")) {
          // 이미 밀리초가 있는 경우 Z가 있는지 확인
          return dateString.endsWith("Z") ? dateString : `${dateString}Z`;
        }
        return `${dateString}.000Z`;
      }
      return `${dateString}T00:00:00.000Z`;
    };

    // === 콜카운트 증가 시 신규 분배 알림 완료 처리 ===
    const isCallCountIncreased =
      tm_data.call_count > (existingData.call_count || 0);

    if (isCallCountIncreased) {
      try {
        // assignment_notifications 완료 처리
        await prisma.assignment_notifications.updateMany({
          where: {
            customer_id: parseInt(tm_data.customer_id || existingData.customer_id),
            status: 1
          },
          data: {
            status: 2,
            updated_at: getCurrentKST()
          }
        });

        // 소켓으로 알림 제거 이벤트 발송
        if (io) {
          const roomName = `user_${tm_data.user_id || existingData.user_id}`;
          io.to(roomName).emit('assignment_notification_removed', {
            customer_id: parseInt(tm_data.customer_id || existingData.customer_id)
          });
        }
      } catch (error) {
        console.error('신규 분배 알림 완료 처리 중 오류:', error);
      }
    }

    // 알림 처리 로직

    // follow_up_time 변경 여부 체크
    const oldFollowUpTime = existingData.follow_up_time ? new Date(existingData.follow_up_time).getTime() : null;
    const parsedNewFollowUpTime = tm_data.follow_up_time ? parseKSTtoUTC(tm_data.follow_up_time.toString()) : null;
    const newFollowUpTime = parsedNewFollowUpTime ? parsedNewFollowUpTime.getTime() : null;
    const isFollowUpTimeChanged = oldFollowUpTime !== newFollowUpTime;


    // 콜차수 증가 OR follow_up_time 변경됨 (삭제 포함)
    const shouldProcessNotification =
      tm_data.call_count > existingData.call_count ||
      isFollowUpTimeChanged;


    if (shouldProcessNotification) {
      if (tm_data.call_count > existingData.call_count) {
      }
      if (isFollowUpTimeChanged) {
      }

      // notification_id가 없으면 customer_id로 찾기
      let targetNotificationId = notification_id;

      if (!targetNotificationId) {
        const existingNotification = await prisma.tm_notifications.findFirst({
          where: {
            customer_id: parseInt(tm_data.customer_id || existingData.customer_id),
            status: { in: [0, 1] }  // 대기 중이거나 푸시된 알림만
          },
          orderBy: { updated_at: 'desc' }  // 최신 알림
        });

        if (existingNotification) {
          targetNotificationId = existingNotification.id;
        } else {
        }
      }

      // 알림이 있으면 처리
      if (targetNotificationId) {
        // 이미 위에서 계산한 값 사용

        // 재통화 시간이 과거인지 확인 (UTC 기준)
        const now = new Date();
        const followUpTime = newFollowUpTime ? new Date(newFollowUpTime) : null;
        const isPast = followUpTime && followUpTime < now;


        if (isPast || !isFollowUpTimeChanged || !parsedNewFollowUpTime) {
          // 재통화 시간이 과거이거나 시간 변경 안 됨 또는 null/파싱 실패 → 완료 처리 (status=2)
          await prisma.tm_notifications.update({
            where: { id: parseInt(targetNotificationId) },
            data: {
              status: 2,
              updated_at: getCurrentKST()
            }
          });

          // 소켓으로 알림 제거 이벤트 발송
          if (io) {
            const roomName = `user_${tm_data.user_id || existingData.user_id}`;
            io.to(roomName).emit('notification_removed', {
              notification_id: parseInt(targetNotificationId),
              customer_id: parseInt(tm_data.customer_id || existingData.customer_id)
            });
          }
        } else {
          // 재통화 시간이 미래이고 시간 변경됨 → 기존 알림 업데이트 (새 시간 + status=0)
          // parsedNewFollowUpTime이 유효한지 확인
          if (parsedNewFollowUpTime) {
            await prisma.tm_notifications.update({
              where: { id: parseInt(targetNotificationId) },
              data: {
                follow_up_time: parsedNewFollowUpTime,
                status: 0,  // 다시 알림 받을 수 있도록
                user_id: existingData.user_id,
                updated_at: getCurrentKST()
              }
            });

            if (io) {
              const roomName = `user_${tm_data.user_id || existingData.user_id}`;
              io.to(roomName).emit('notification_removed', {
                notification_id: parseInt(targetNotificationId),
                customer_id: parseInt(tm_data.customer_id || existingData.customer_id)
              });
            }
          } else {
            // parseKSTtoUTC가 null 반환 시 완료 처리
            await prisma.tm_notifications.update({
              where: { id: parseInt(targetNotificationId) },
              data: {
                status: 2,
                updated_at: getCurrentKST()
              }
            });

            if (io) {
              const roomName = `user_${tm_data.user_id || existingData.user_id}`;
              io.to(roomName).emit('notification_removed', {
                notification_id: parseInt(targetNotificationId),
                customer_id: parseInt(tm_data.customer_id || existingData.customer_id)
              });
            }
          }
        }
      } else if (tm_data.follow_up_time) {
        // 알림도 없고 notification_id도 없지만 follow_up_time은 있음 → upsert 사용
        const followUpTimeStr = tm_data.follow_up_time.toString();
        const customerId = parseInt(tm_data.customer_id || existingData.customer_id);
        const userId = parseInt(tm_data.user_id || existingData.user_id);
        const parsedFollowUpTime = parseKSTtoUTC(followUpTimeStr);

        // user_id가 유효하고 날짜 파싱 성공한 경우에만 알림 생성
        if (userId && !isNaN(userId) && parsedFollowUpTime) {
          await prisma.tm_notifications.upsert({
            where: { customer_id: customerId },
            update: {
              user_id: userId,
              follow_up_time: parsedFollowUpTime,
              status: 0,
              updated_at: getCurrentKST()
            },
            create: {
              customer_id: customerId,
              user_id: userId,
              follow_up_time: parsedFollowUpTime,
              status: 0
            }
          });
        }
      }
    } else {
    }


    const updatedItem = await prisma.tm.update({
      where: { id: tm_data.id },
      data: {
        call_history: tm_data.call_history,
        call_count: tm_data.call_count,
        reservation_date: tm_data.reservation_date ? formatDateTime(tm_data.reservation_date) : null,
        reserver_name: tm_data.reserver_name,
        reserver_phone: tm_data.reserver_phone,
        payment_date: tm_data.payment_date ? formatDateTime(tm_data.payment_date) : null,
        visit_status: tm_data.visit_status,
        event_memo: tm_data.event_memo,
        call_memo: tm_data.call_memo,
        call_memo_updated_at: tm_data.call_memo_updated_at ? formatDateTime(tm_data.call_memo_updated_at) : undefined,
        follow_up_time: parsedNewFollowUpTime || null,
        total_payment: tm_data.total_payment,
        consultation_fee: tm_data.consultation_fee,
      },
    });


    return updatedItem;
  } catch (error) {
    console.error("TM 데이터 업데이트 오류:", error);
    throw new Error("데이터 업데이트 실패");
  }
};

// 새로운 TM 데이터 생성
const createCustomerData = async (data) => {
  try {
    const newData = await prisma.tm.create({
      data: data,
    });
    return newData;
  } catch (error) {
    console.error("TM 데이터 생성 중 오류:", error);
    throw new Error("데이터 생성 중 오류가 발생했습니다.");
  }
};

module.exports = {
  createOrUpdateCustomerData,
  setIO
};