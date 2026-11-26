const router = require('./routes/index');
const { listen } = require('./lib/server');

listen(router, 3000);
