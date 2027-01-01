export function assertPort(port, methods) {
  for (const method of methods) {
    if (!port || typeof port[method] !== 'function') {
      throw new Error(`Invalid appointmentRepository port: missing ${method}()`);
    }
  }
  return port;
}
