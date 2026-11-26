const { findUser } = require('../db/users');

module.exports = (request) => findUser(request.email) !== undefined;
