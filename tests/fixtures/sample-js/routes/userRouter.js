const { Router } = require('../lib/router');
const auth = require('../middleware/auth');
const userController = require('../controllers/userController');

const router = new Router('user');
router.get('/login', auth, userController.login);

module.exports = router;
