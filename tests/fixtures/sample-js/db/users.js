const users = [{ id: 1, email: 'user@example.com' }];

function findUser(email) {
  return users.find((user) => user.email === email);
}

module.exports = { findUser };
