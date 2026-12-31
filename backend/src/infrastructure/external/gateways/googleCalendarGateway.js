import { createCalendarEvent } from '../services/googleCalendarService.js';

export const googleCalendarGateway = {
  createEvent: (payload) => createCalendarEvent(payload),
};
