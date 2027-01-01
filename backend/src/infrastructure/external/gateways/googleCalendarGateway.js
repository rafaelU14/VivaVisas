import { 
  createCalendarEvent, 
  deleteCalendarEvent, 
  updateCalendarEvent 
} from '../services/googleCalendarService.js';

export const googleCalendarGateway = {
  createEvent: (payload) => createCalendarEvent(payload),
  updateEvent: (eventId, payload) => updateCalendarEvent(eventId, payload),
  deleteEvent: (eventId) => deleteCalendarEvent(eventId),
};
