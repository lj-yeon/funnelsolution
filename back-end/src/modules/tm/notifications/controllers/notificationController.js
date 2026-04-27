const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();
const { formatUTCtoKST, getCurrentKST } = require('../../../../utils/timeUtils');

let io = null;

function setIO(socketIO) {
  io = socketIO;
}

async function dismissNotification(req, res) {
  const { id } = req.params;

  try {
    const notification = await prisma.tm_notifications.findUnique({
      where: { id: parseInt(id) }
    });

    if (!notification) {
      return res.status(404).json({ success: false, message: 'Notification not found' });
    }

    const updated = await prisma.tm_notifications.update({
      where: { id: parseInt(id) },
      data: {
        status: 2,
        updated_at: getCurrentKST()
      }
    });

    res.json({ success: true, notification: updated });
  } catch (error) {
    console.error('❌ Error dismissing notification:', error.message);
    res.status(500).json({ success: false, message: 'Internal server error' });
  }
}

async function getDismissedNotifications(req, res) {
  const { user_id } = req.query;

  try {
    const where = { status: 2 };
    if (user_id) {
      where.user_id = parseInt(user_id);
    }

    const dismissed = await prisma.tm_notifications.findMany({
      where,
      orderBy: { updated_at: 'desc' }
    });

    res.json({ success: true, notifications: dismissed });
  } catch (error) {
    console.error('❌ Error retrieving dismissed notifications:', error.message);
    res.status(500).json({ success: false, message: 'Internal server error' });
  }
}

async function getPendingNotifications(req, res) {
  const userId = req.userId; // JWT 미들웨어에서 설정된 userId

  try {
    // DB에는 한국 시간이 그대로 저장되어 있으므로, 한국 시간 기준으로 비교
    const nowKST = getCurrentKST();
    const tenMinutesLater = new Date(nowKST.getTime() + 10 * 60 * 1000);


    // status≠2인 모든 알림 조회 (과거 + 미래 10분 이내)
    const allNotifications = await prisma.tm_notifications.findMany({
      where: {
        user_id: parseInt(userId),
        status: { not: 2 } // status가 2가 아닌 모든 알림 (0, 1)
      },
      select: {
        id: true,
        customer_id: true,
        user_id: true,
        follow_up_time: true,
        status: true
      },
      orderBy: { follow_up_time: 'asc' }
    });

    // 과거 알림 + 미래 10분 이내 알림만 필터링
    const notifications = allNotifications.filter(notif => {
      const followUpTime = new Date(notif.follow_up_time);
      return followUpTime <= tenMinutesLater;
    });

    notifications.forEach(n => {
    });

    // 각 알림에 대해 tm 정보 조회 (신청자 정보 및 병원명 포함)
    const notificationsWithData = await Promise.all(
      notifications.map(async (notif) => {

        const tmInfo = await prisma.tm.findFirst({
          where: { customer_id: notif.customer_id },
          select: {
            id: true,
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


        const result = {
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

        return result;
      })
    );

    res.json({ success: true, notifications: notificationsWithData });
  } catch (error) {
    console.error('❌ Error retrieving pending notifications:', error.message);
    res.status(500).json({ success: false, message: 'Internal server error' });
  }
}

async function triggerNotification(req, res) {
  const { customer_id } = req.params;
  const userId = req.userId;

  try {

    // customer_id로 알림 찾기
    const notification = await prisma.tm_notifications.findFirst({
      where: {
        customer_id: parseInt(customer_id),
        user_id: parseInt(userId),
        status: { not: 2 }
      },
      orderBy: { updated_at: 'desc' }
    });

    if (!notification) {
      return res.json({ success: true, triggered: false, message: 'No notification found' });
    }

    // DB에는 한국 시간이 저장되어 있으므로 한국 시간 기준으로 비교
    const nowKST = getCurrentKST();
    const followUpTime = new Date(notification.follow_up_time);
    const timeDiff = followUpTime - nowKST;

    // 과거 알림 OR 10분 이내 미래 알림만 트리거
    const isPast = timeDiff < 0;
    const isWithin10Minutes = timeDiff >= 0 && timeDiff <= 10 * 60 * 1000;


    if (!isPast && !isWithin10Minutes) {
      return res.json({ success: true, triggered: false, message: 'Future notification (more than 10 minutes)' });
    }

    // tm 테이블에서 예약자 정보 및 신청자 정보, 병원명 가져오기
    const tmInfo = await prisma.tm.findFirst({
      where: { customer_id: parseInt(customer_id) },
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

    // 소켓으로 알림 푸시
    if (io) {
      const roomName = `user_${userId}`;
      const pushData = {
        notification_id: notification.id,
        customer_id: parseInt(customer_id),
        follow_up_time: tmInfo?.follow_up_time
          ? formatUTCtoKST(tmInfo.follow_up_time)
          : formatUTCtoKST(notification.follow_up_time),
        name: tmInfo?.customer_db?.name || null,
        phone: tmInfo?.customer_db?.phone || null,
        hospital_name: {
          public_name: tmInfo?.customer_db?.url_code_setting_customer_db_url_code_setting_idTourl_code_setting?.hospital_name_url_code_setting_hospital_name_idTohospital_name?.public_name || null,
          name: tmInfo?.customer_db?.url_code_setting_customer_db_url_code_setting_idTourl_code_setting?.hospital_name_url_code_setting_hospital_name_idTohospital_name?.name || null
        },
        reserver_name: tmInfo?.reserver_name || null,
        reserver_phone: tmInfo?.reserver_phone || null
      };
      io.to(roomName).emit('follow_up_alert', pushData);

      // 푸시 완료 후 status를 1로 변경 (푸시됨 표시)
      await prisma.tm_notifications.update({
        where: { id: notification.id },
        data: {
          status: 1,
          updated_at: getCurrentKST()
        }
      });
    }

    res.json({ success: true, triggered: true, message: 'Notification triggered' });
  } catch (error) {
    console.error('❌ Error triggering notification:', error.message);
    res.status(500).json({ success: false, message: 'Internal server error' });
  }
}

module.exports = {
  dismissNotification,
  getDismissedNotifications,
  getPendingNotifications,
  triggerNotification,
  setIO
};
