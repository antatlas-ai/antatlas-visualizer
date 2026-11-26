const { findUser } = require('../db/users');

class UserService {
  login(email) {
    const user = findUser(email);
    return user ? createToken(user) : null;
  }
}

function createToken(user) {
  return `token-${user.id}`;
}

module.exports = new UserService();
