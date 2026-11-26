class Registry {
  register(name: string): string {
    return name;
  }
}

export const registry = new Registry();
