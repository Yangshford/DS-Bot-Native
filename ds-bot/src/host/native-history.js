// DSH 0.4 renamed the message-aligned history RPC. Keep the original receiver.
export const hasHistory = controller =>
  typeof controller?.events === 'function' || typeof controller?.page === 'function'

export function historyPage(controller, request, signal) {
  return typeof controller.events === 'function'
    ? controller.events(request, signal)
    : controller.page(request, signal)
}
