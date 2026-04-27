const prisma = require("../../../../lib/prisma");
const { getCurrentKST, formatUTCtoKST } = require('../../../../utils/timeUtils');

let io = null;

function setIO(socketIO) {
  io = socketIO;
}

// 타임스탬프 로그 함수
const log = (message, userId = null) => {
  const now = new Date().toISOString().replace('T', ' ').substring(0, 19);
  const userInfo = userId ? ` [user:${userId}]` : '';
  console.log(`[${now}] [tm]${userInfo} ${message}`);
};

// === TM Management Functions ===
// 담당자 배정 시간 기록
var getKoreanTime = function getKoreanTime() {
  var currentTime = new Date(); // 현재 UTC 시간
  currentTime.setHours(currentTime.getHours() + 9); // UTC + 9시간 (한국 시간)
  return currentTime.toISOString(); // ISO 형식으로 반환
};

const updateOrCreateTM = async (customerId, userId) => {
  try {
    const numericId = Number(customerId);

    // 트랜잭션으로 전체 로직 감싸기 (race condition 방지)
    return await prisma.$transaction(async (tx) => {
      const customer = await tx.customer_db.findUnique({
        where: { id: numericId },
      });

      if (!customer) {
        throw new Error(`Customer ${numericId} not found`);
      }

      // 담당자 해제 처리 (userId가 null인 경우)
      if (userId === null) {
        // TM 레코드 확인
        const existingTM = await tx.tm.findFirst({
          where: { customer_id: numericId },
        });

        if (!existingTM) {
          throw new Error(`TM record not found for customer ${numericId}`);
        }

        // distribution_count 감소 처리 (음수 방지)
        const newDistributionCount =
          existingTM.distribution_count > 0
            ? existingTM.distribution_count - 1
            : 0;

        // dividend_status를 "N"으로 업데이트
        await tx.customer_db.update({
          where: { id: numericId },
          data: { dividend_status: "N" },
        });

        // 신규 분배 알림 제거 (담당자 해제 시)
        try {
          await tx.assignment_notifications.updateMany({
            where: {
              customer_id: numericId,
              status: 1
            },
            data: {
              status: 2,
              updated_at: getCurrentKST()
            }
          });

          // 소켓으로 알림 제거 이벤트 발송
          if (io && existingTM.user_id) {
            const roomName = `user_${existingTM.user_id}`;
            io.to(roomName).emit('assignment_notification_removed', {
              customer_id: numericId
            });
          }
        } catch (error) {
          console.error('신규 분배 알림 제거 중 오류:', error);
        }

        // 재통화 알림 제거 (담당자 해제 시)
        try {
          // 제거 전에 실제 알림 보유자 조회
          const activeNotifs = await tx.tm_notifications.findMany({
            where: { customer_id: numericId, status: { not: 2 } },
            select: { user_id: true }
          });
          const uniqueUserIds = [...new Set(activeNotifs.map(n => n.user_id).filter(Boolean))];

          await tx.tm_notifications.updateMany({
            where: {
              customer_id: numericId,
              status: { not: 2 }
            },
            data: {
              status: 2,
              updated_at: getCurrentKST()
            }
          });

          if (io) {
            for (const uid of uniqueUserIds) {
              io.to(`user_${uid}`).emit('follow_up_notification_removed', { customer_id: numericId });
            }
          }
        } catch (error) {
          console.error('재통화 알림 제거 중 오류:', error);
        }

        // TM 레코드 업데이트 (담당자 해제)
        return await tx.tm.update({
          where: { id: existingTM.id },
          data: {
            user: {
              disconnect: true, // 담당자 해제
            },
            updated_at: getKoreanTime(),
            distribution_time: getKoreanTime(), // 담당자 해제 시간도 기록
            distribution_count: newDistributionCount,
          },
        });
      }

      // 기존 담당자 배정 로직
      const numericUserId = Number(userId);

      // 먼저 dividend_status 업데이트
      const updatedCustomer = await tx.customer_db.update({
        where: { id: numericId },
        data: { dividend_status: "Y" },
      });

      if (updatedCustomer.dividend_status !== "Y") {
        throw new Error(`Failed to update dividend_status for ${numericId}`);
      }

      // 그다음 TM 처리
      const existingTM = await tx.tm.findFirst({
        where: { customer_id: numericId },
      });

      const now = getKoreanTime();

      if (existingTM) {
        // 이전 배정 날짜와 현재 날짜 비교
        const currentDate = new Date(now).toISOString().split("T")[0];
        const previousDate = existingTM.distribution_time
          ? new Date(existingTM.distribution_time).toISOString().split("T")[0]
          : null;

        // 같은 날 재배정인지 확인
        const isSameDay = previousDate === currentDate;
        const hadPreviousUser = existingTM.user_id !== null;

        // distribution_count 처리
        let newDistributionCount;
        if (existingTM.distribution_count === null) {
          newDistributionCount = 1;
        } else if (isSameDay && hadPreviousUser) {
          // 같은 날 재배정이고 이전에 담당자가 있었던 경우에만 count 유지
          newDistributionCount = existingTM.distribution_count;
        } else {
          // 다른 날이거나, 이전에 담당자가 없었던 경우 count 증가
          newDistributionCount = existingTM.distribution_count + 1;
        }

        // 담당자 변경 시 이전 담당자의 알림 제거
        if (existingTM.user_id !== null && existingTM.user_id !== numericUserId) {
          try {
            await tx.assignment_notifications.updateMany({
              where: {
                customer_id: numericId,
                user_id: existingTM.user_id,
                status: 1
              },
              data: {
                status: 2,
                updated_at: getCurrentKST()
              }
            });

            // 소켓으로 알림 제거 이벤트 발송
            if (io) {
              const roomName = `user_${existingTM.user_id}`;
              io.to(roomName).emit('assignment_notification_removed', {
                customer_id: numericId
              });
            }

          } catch (error) {
            console.error('이전 담당자 알림 제거 중 오류:', error);
          }
        }

        // tm_notifications에서 실제로 알림을 가진 user들에게 제거 이벤트 발송
        if (io) {
          const activeNotifs = await tx.tm_notifications.findMany({
            where: { customer_id: numericId, status: { not: 2 } },
            select: { user_id: true }
          });
          const uniqueUserIds = [...new Set(activeNotifs.map(n => n.user_id).filter(Boolean))];
          for (const uid of uniqueUserIds) {
            io.to(`user_${uid}`).emit('follow_up_notification_removed', { customer_id: numericId });
          }
        }

        // 기존 담당자의 tm_notifications user_id를 새 담당자로 변경
        try {
          const updateResult = await tx.tm_notifications.updateMany({
            where: {
              customer_id: numericId,
              status: { not: 2 }
            },
            data: {
              user_id: numericUserId,
              updated_at: getCurrentKST()
            }
          });

          // 업데이트된 레코드가 없고 follow_up_time이 오늘 이하면 생성
          if (updateResult.count === 0 && existingTM.follow_up_time) {
            const nowKST = getCurrentKST();
            if (new Date(existingTM.follow_up_time) <= nowKST) {
              await tx.tm_notifications.upsert({
                where: { customer_id: numericId },
                update: {
                  user_id: numericUserId,
                  updated_at: getCurrentKST()
                },
                create: {
                  customer_id: numericId,
                  user_id: numericUserId,
                  follow_up_time: existingTM.follow_up_time,
                  status: 0
                }
              });
            }
          }
        } catch (error) {
          console.error('재통화 알림 담당자 업데이트 중 오류:', error);
        }

        // 새 담당자에게 재통화 알림 소켓 푸시 (follow_up_time이 10분 이내인 경우)
        if (io) {
          try {
            const nowKST = getCurrentKST();
            const tenMinutesLater = new Date(nowKST.getTime() + 10 * 60 * 1000);

            const transferredNotif = await tx.tm_notifications.findFirst({
              where: {
                customer_id: numericId,
                user_id: numericUserId,
                status: { not: 2 },
                follow_up_time: { lte: tenMinutesLater }
              }
            });

            if (transferredNotif) {
              const tmInfo = await tx.tm.findFirst({
                where: { customer_id: numericId },
                select: {
                  reserver_name: true,
                  reserver_phone: true,
                  follow_up_time: true,
                  customer_db: {
                    select: {
                      name: true,
                      phone: true,
                      url_code_setting_customer_db_url_code_setting_idTourl_code_setting: {
                        select: {
                          hospital_name_url_code_setting_hospital_name_idTohospital_name: {
                            select: {
                              public_name: true,
                              name: true
                            }
                          }
                        }
                      }
                    }
                  }
                },
                orderBy: { id: 'desc' }
              });

              const pushData = {
                notification_id: transferredNotif.id,
                customer_id: numericId,
                follow_up_time: tmInfo?.follow_up_time
                  ? formatUTCtoKST(tmInfo.follow_up_time)
                  : formatUTCtoKST(transferredNotif.follow_up_time),
                name: tmInfo?.customer_db?.name || null,
                phone: tmInfo?.customer_db?.phone || null,
                hospital_name: {
                  public_name: tmInfo?.customer_db?.url_code_setting_customer_db_url_code_setting_idTourl_code_setting?.hospital_name_url_code_setting_hospital_name_idTohospital_name?.public_name || null,
                  name: tmInfo?.customer_db?.url_code_setting_customer_db_url_code_setting_idTourl_code_setting?.hospital_name_url_code_setting_hospital_name_idTohospital_name?.name || null
                },
                reserver_name: tmInfo?.reserver_name || null,
                reserver_phone: tmInfo?.reserver_phone || null
              };

              const roomName = `user_${numericUserId}`;
              io.to(roomName).emit('follow_up_alert', pushData);
            }
          } catch (error) {
            console.error('새 담당자 재통화 알림 소켓 푸시 중 오류:', error);
          }
        }

        const result = await tx.tm.update({
          where: { id: existingTM.id },
          data: {
            user: {
              connect: { user_id: numericUserId },
            },
            updated_at: now,
            distribution_time: now,
            distribution_count: newDistributionCount,
          },
        });

        // 신규 분배 알림 생성/재활성화 (distribution_count가 1인 경우)
        if (newDistributionCount === 1) {
          try {
            // 기존 알림 확인 (해당 고객+담당자)
            const existingNotification = await tx.assignment_notifications.findFirst({
              where: {
                customer_id: numericId,
                user_id: numericUserId
              },
              orderBy: { created_at: 'desc' }
            });

            if (existingNotification) {
              // 기존 알림 재활성화
              await tx.assignment_notifications.update({
                where: { id: existingNotification.id },
                data: {
                  status: 1,
                  distribution_time: now,
                  updated_at: getCurrentKST()
                }
              });
            } else {
              // 새 알림 생성
              await tx.assignment_notifications.create({
                data: {
                  customer_id: numericId,
                  user_id: numericUserId,
                  distribution_time: now,
                  status: 1
                }
              });
            }

            // 즉시 소켓 푸시
            if (io) {
              const roomName = `user_${numericUserId}`;

              // 고객 정보 조회
              const customerInfo = await tx.customer_db.findUnique({
                where: { id: numericId },
                select: {
                  name: true,
                  phone: true,
                  url_code_setting_customer_db_url_code_setting_idTourl_code_setting: {
                    select: {
                      hospital_name_url_code_setting_hospital_name_idTohospital_name: {
                        select: {
                          public_name: true
                        }
                      }
                    }
                  }
                }
              });

              io.to(roomName).emit('assignment_alert', {
                customer_id: numericId,
                name: customerInfo?.name || null,
                phone: customerInfo?.phone || null,
                hospital_name: {
                  public_name: customerInfo?.url_code_setting_customer_db_url_code_setting_idTourl_code_setting?.hospital_name_url_code_setting_hospital_name_idTohospital_name?.public_name || null
                },
                distribution_time: now
              });
            }
          } catch (error) {
            console.error('신규 분배 알림 생성 중 오류:', error);
          }
        }

        return result;
      } else {
        const result = await tx.tm.create({
          data: {
            customer_id: numericId,
            user_id: numericUserId,
            created_at: now,
            distribution_time: now,
            distribution_count: 1,
          },
        });

        // 신규 생성 시에도 알림 생성/재활성화
        try {
          // 기존 알림 확인 (해당 고객+담당자)
          const existingNotification = await tx.assignment_notifications.findFirst({
            where: {
              customer_id: numericId,
              user_id: numericUserId
            },
            orderBy: { created_at: 'desc' }
          });

          if (existingNotification) {
            // 기존 알림 재활성화
            await tx.assignment_notifications.update({
              where: { id: existingNotification.id },
              data: {
                status: 1,
                distribution_time: now,
                updated_at: getCurrentKST()
              }
            });
          } else {
            // 새 알림 생성
            await tx.assignment_notifications.create({
              data: {
                customer_id: numericId,
                user_id: numericUserId,
                distribution_time: now,
                status: 1
              }
            });
          }

          // 즉시 소켓 푸시
          if (io) {
            const roomName = `user_${numericUserId}`;

            // 고객 정보 조회
            const customerInfo = await tx.customer_db.findUnique({
              where: { id: numericId },
              select: {
                name: true,
                phone: true,
                url_code_setting_customer_db_url_code_setting_idTourl_code_setting: {
                  select: {
                    hospital_name_url_code_setting_hospital_name_idTohospital_name: {
                      select: {
                        public_name: true
                      }
                    }
                  }
                }
              }
            });

            io.to(roomName).emit('assignment_alert', {
              customer_id: numericId,
              name: customerInfo?.name || null,
              phone: customerInfo?.phone || null,
              hospital_name: {
                public_name: customerInfo?.url_code_setting_customer_db_url_code_setting_idTourl_code_setting?.hospital_name_url_code_setting_hospital_name_idTohospital_name?.public_name || null
              },
              distribution_time: now
            });
          }
        } catch (error) {
          console.error('신규 분배 알림 생성 중 오류:', error);
        }

        return result;
      }
    }); // 트랜잭션 종료
  } catch (err) {
    console.error(`[updateOrCreateTM] ${customerId} 실패:`, err.message);
    throw err;
  }
};

// === TM Controller Functions ===
const updateUserIdController = async (req, res) => {
  log('API 호출: PUT /tm/search/user', req.userId);
  const { ids, user_id } = req.body;

  // user_id가 0이면 null로 변환 (담당자 해제)
  const processedUserId = Number(user_id) === 0 ? null : user_id;

  try {
    const results = await Promise.all(
      ids.map((id) => updateOrCreateTM(id, processedUserId))
    );
    res.json(results);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
};

module.exports = {
  updateOrCreateTM,
  updateUserIdController,
  setIO
};