// Evento de janela simples: avisa o layout para recontar as notificações não lidas.
export const ADMIN_NOTIFICATIONS_CHANGED = "pethory-admin-notifications-changed";

export function adminNotifyNotificationsChanged(): void {
  window.dispatchEvent(new Event(ADMIN_NOTIFICATIONS_CHANGED));
}
