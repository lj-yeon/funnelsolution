const express = require('express');
const router = express.Router();
const authMiddleware = require('../../../middleware/authMiddleware');
const {
  dismissNotification,
  getDismissedNotifications,
  getPendingNotifications,
  triggerNotification
} = require('./controllers/notificationController');
const {
  getPendingAssignmentNotifications
} = require('./controllers/assignmentNotificationController');

// 모든 notification routes에 JWT 인증 적용
router.use(authMiddleware);

router.post('/:id/dismiss', dismissNotification);
router.get('/dismissed', getDismissedNotifications);
router.get('/pending', getPendingNotifications);
router.post('/trigger/:customer_id', triggerNotification);

// 신규 분배 알림
router.get('/assignment-notifications/pending', getPendingAssignmentNotifications);

module.exports = router;
