function listen(router, port) {
  return `${router.name}:${port}`;
}

module.exports = { listen };
