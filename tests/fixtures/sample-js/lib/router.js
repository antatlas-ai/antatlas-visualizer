class Router {
  constructor(name) {
    this.name = name;
    this.routes = [];
  }

  get(path, ...handlers) {
    this.routes.push({ path, handlers });
  }

  use(path, child) {
    this.routes.push({ path, child });
  }
}

module.exports = { Router };
