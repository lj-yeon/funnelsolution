let io = null;
let prisma = null;

const { formatUTCtoKST, getCurrentKST } = require('../utils/timeUtils');

function setIO(socketIO) {
  io = socketIO;
}

function setPrisma(prismaClient) {
  prisma = prismaClient;
}

async function createDailyNotifications() {
  console.log('📬 Creating/updating daily notifications...');

  const today = getCurrentKST();  // KST 시간 사용
  today.setHours(0, 0, 0, 0);

  const tomorrow = new Date(today);
  tomorrow.setDate(tomorrow.getDate() + 1);

  try {
    const tmRecords = await prisma.tm.findMany({
      where: {
        follow_up_time: {
          gte: today,
          lt: tomorrow
        },
        user_id: {
          not: null
        }
      },
      select: {
        id: true,
        customer_id: true,
        user_id: true,
        follow_up_time: true
      }
    });

    if (tmRecords.length > 0) {
      let createdCount = 0;
      let updatedCount = 0;

      for (const record of tmRecords) {
        const result = await prisma.tm_notifications.upsert({
          where: {
            customer_id: record.customer_id
          },
          update: {
            user_id: record.user_id,
            follow_up_time: record.follow_up_time,
            status: 0,  // 재설정 (이미 푸시된 알림도 다시 푸시 대상으로)
            updated_at: getCurrentKST()
          },
          create: {
            customer_id: record.customer_id,
            user_id: record.user_id,
            follow_up_time: record.follow_up_time,
            status: 0
          }
        });

        // created_at이 방금 생성되었는지 확인
        const isNew = new Date() - new Date(result.created_at) < 1000;
        if (isNew) {
          createdCount++;
        } else {
          updatedCount++;
        }
      }

      console.log(`✅ Notifications processed for today: ${createdCount} created, ${updatedCount} updated`);
    } else {
      console.log(`✅ No follow-ups scheduled for today`);
    }
  } catch (error) {
    console.error('❌ Error creating/updating daily notifications:', error.message);
  }
}

async function pushUpcomingNotifications() {
  const now = getCurrentKST();  // KST 시간 사용
  const nineMinutesLater = new Date(now.getTime() + 9 * 60 * 1000);
  const elevenMinutesLater = new Date(now.getTime() + 11 * 60 * 1000);

  try {

    const upcomingNotifications = await prisma.tm_notifications.findMany({
      where: {
        status: 0,
        follow_up_time: {
          gte: nineMinutesLater,
          lte: elevenMinutesLater
        }
      },
      select: {
        id: true,
        customer_id: true,
        user_id: true,
        follow_up_time: true
      }
    });

    if (upcomingNotifications.length > 0) {
      console.log(`🔔 Pushing ${upcomingNotifications.length} notification(s) at ${now.toLocaleTimeString()}`);

      for (const notif of upcomingNotifications) {
        const roomName = `user_${notif.user_id}`;

        // tm 테이블에서 예약자 정보, 신청자 정보 및 병원명 가져오기
        const tmInfo = await prisma.tm.findFirst({
          where: { customer_id: notif.customer_id },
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
          notification_id: notif.id,
          customer_id: notif.customer_id,
          follow_up_time: tmInfo?.follow_up_time
            ? formatUTCtoKST(tmInfo.follow_up_time)
            : formatUTCtoKST(notif.follow_up_time),
          name: tmInfo?.customer_db?.name || null,
          phone: tmInfo?.customer_db?.phone || null,
          hospital_name: {
            public_name: tmInfo?.customer_db?.url_code_setting_customer_db_url_code_setting_idTourl_code_setting?.hospital_name_url_code_setting_hospital_name_idTohospital_name?.public_name || null,
            name: tmInfo?.customer_db?.url_code_setting_customer_db_url_code_setting_idTourl_code_setting?.hospital_name_url_code_setting_hospital_name_idTohospital_name?.name || null
          },
          reserver_name: tmInfo?.reserver_name || null,
          reserver_phone: tmInfo?.reserver_phone || null
        };

        if (io) {
          io.to(roomName).emit('follow_up_alert', pushData);
          console.log(`  → Sent to ${roomName}: customer ${notif.customer_id}`);
        }

        // 푸시 완료 후 status를 1로 변경 (한 번만 푸시하도록)
        await prisma.tm_notifications.update({
          where: { id: notif.id },
          data: {
            status: 1,
            updated_at: getCurrentKST()
          }
        });
      }
    }
  } catch (error) {
    console.error('❌ Error pushing notifications:', error.message);
  }
}

function initNotificationJob(cron) {
  // 크론 1: 매일 자정(00:00) - 알림 생성 (한국 시간 기준)
  cron.schedule('0 0 * * *', () => {
    createDailyNotifications();
  }, {
    timezone: "Asia/Seoul"
  });

  // 크론 2: 매 1분 - 10분 전 푸시
  cron.schedule('* * * * *', () => {
    pushUpcomingNotifications();
  });

  console.log('✅ Notification jobs initialized (every 1 minute)');
}

module.exports = {
  initNotificationJob,
  setIO,
  setPrisma,
  createDailyNotifications
};
