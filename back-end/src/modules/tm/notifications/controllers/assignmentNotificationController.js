const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();
const { formatUTCtoKST } = require('../../../../utils/timeUtils');

let io = null;

function setIO(socketIO) {
  io = socketIO;
}

async function getPendingAssignmentNotifications(req, res) {
  const userId = req.userId; // JWT 미들웨어에서 설정된 userId

  try {
    const notifications = await prisma.assignment_notifications.findMany({
      where: {
        user_id: parseInt(userId),
        status: 1
      },
      select: {
        id: true,
        customer_id: true,
        user_id: true,
        distribution_time: true,
        status: true
      },
      orderBy: { distribution_time: 'desc' }
    });

    // 각 알림에 대해 고객 정보 조회
    const notificationsWithData = await Promise.all(
      notifications.map(async (notif) => {
        const customerInfo = await prisma.customer_db.findUnique({
          where: { id: notif.customer_id },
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

        const result = {
          notification_id: notif.id,
          customer_id: notif.customer_id,
          distribution_time: notif.distribution_time,
          name: customerInfo?.name || null,
          phone: customerInfo?.phone || null,
          hospital_name: {
            public_name: customerInfo?.url_code_setting_customer_db_url_code_setting_idTourl_code_setting?.hospital_name_url_code_setting_hospital_name_idTohospital_name?.public_name || null
          }
        };

        return result;
      })
    );

    res.json({ success: true, notifications: notificationsWithData });
  } catch (error) {
    console.error('❌ Error retrieving pending assignment notifications:', error.message);
    res.status(500).json({ success: false, message: 'Internal server error' });
  }
}

module.exports = {
  getPendingAssignmentNotifications,
  setIO
};
