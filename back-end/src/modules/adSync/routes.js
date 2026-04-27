const express = require('express');
const router = express.Router();
const { getUnmapped } = require('./controllers/unmappedController');
const { postAdcostSync } = require('./controllers/syncController');

router.get('/unmapped', getUnmapped);
router.post('/run', postAdcostSync);

module.exports = router;
