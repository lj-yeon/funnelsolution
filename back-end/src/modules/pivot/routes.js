// modules/pivot/routes.js
const express = require('express');
const router = express.Router();
const authMiddleware = require('../../middleware/authMiddleware');
const { getPivotData } = require('./controllers/dataController');
const { getRefData } = require('./controllers/refController');
const { getPresets, createPreset, deletePreset } = require('./controllers/presetController');
const { warmupCache } = require('./controllers/warmupController');
const { syncPivotData } = require('./controllers/syncController');
const { getTargetCosts, upsertTargetCost } = require('./controllers/targetCostController');

router.post('/data', authMiddleware, getPivotData);
router.post('/ref', authMiddleware, getRefData);
router.get('/presets', authMiddleware, getPresets);
router.post('/presets', authMiddleware, createPreset);
router.delete('/presets/:id', authMiddleware, deletePreset);
router.post('/warmup-cache', authMiddleware, warmupCache);
router.post('/sync', authMiddleware, syncPivotData);
router.get('/target-costs', authMiddleware, getTargetCosts);
router.post('/target-costs', authMiddleware, upsertTargetCost);

module.exports = router;
