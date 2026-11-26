const { Router } = require('../lib/router');
const userRouter = require('./userRouter');

const router = new Router('api');
router.use('/user', userRouter);

module.exports = router;
