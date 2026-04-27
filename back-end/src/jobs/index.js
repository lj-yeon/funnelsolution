const cron = require('node-cron');
const { initNotificationJob, setIO, setPrisma } = require('./notificationJob');
const { setIO: setTmDataIO } = require('../modules/tm/customerDetail/controllers/tmDataController');
const { setIO: setNotificationControllerIO } = require('../modules/tm/notifications/controllers/notificationController');
const { setIO: setTmControllerIO } = require('../modules/tm/search/controllers/tmController');

function initJobs(io, prisma) {
  console.log('🚀 Initializing cron jobs...');
  setIO(io);
  setPrisma(prisma);
  setTmDataIO(io);
  setNotificationControllerIO(io);
  setTmControllerIO(io);
  initNotificationJob(cron);
  console.log('✅ Cron jobs initialized');
}

module.exports = { initJobs };
