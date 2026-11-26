const userService = require('../services/userService');

class UserController {
  login(request) {
    return userService.login(request.email);
  }
}

module.exports = new UserController();
