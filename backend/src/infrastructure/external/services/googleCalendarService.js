import { google } from 'googleapis';

const SCOPES = ['https://www.googleapis.com/auth/calendar.events'];
const DEFAULT_TIMEZONE = 'America/Guayaquil';

function createOAuthClient() {
  return new google.auth.OAuth2(
    process.env.GOOGLE_CLIENT_ID,
    process.env.GOOGLE_CLIENT_SECRET,
    process.env.GOOGLE_REDIRECT_URI
  );
}

function getAuthenticatedCalendar() {
  const oauth2Client = createOAuthClient();
  if (!process.env.GOOGLE_REFRESH_TOKEN) {
    throw new Error('GOOGLE_REFRESH_TOKEN is not configured');
  }
  oauth2Client.setCredentials({
    refresh_token: process.env.GOOGLE_REFRESH_TOKEN,
  });
  return google.calendar({ version: 'v3', auth: oauth2Client });
}

export function getGoogleAuthUrl(state) {
  const oauth2Client = createOAuthClient();
  return oauth2Client.generateAuthUrl({
    access_type: 'offline',
    prompt: 'consent',
    scope: SCOPES,
    state,
  });
}

export async function exchangeCodeForTokens(code) {
  const oauth2Client = createOAuthClient();
  const { tokens } = await oauth2Client.getToken(code);
  return tokens;
}

export async function createCalendarEvent({
  summary,
  description,
  startTime,
  endTime,
  location,
  timeZone = DEFAULT_TIMEZONE,
}) {
  const calendar = getAuthenticatedCalendar();
  const response = await calendar.events.insert({
    calendarId: 'primary',
    requestBody: {
      summary,
      description,
      location,
      start: { dateTime: startTime, timeZone },
      end: { dateTime: endTime, timeZone },
    },
  });
  return {
    googleEventId: response.data.id,
    htmlLink: response.data.htmlLink,
    status: response.data.status,
  };
}

export async function updateCalendarEvent(
  eventId,
  { summary, description, startTime, endTime, location, timeZone = DEFAULT_TIMEZONE }
) {
  const calendar = getAuthenticatedCalendar();
  const requestBody = {};
  if (summary !== undefined) requestBody.summary = summary;
  if (description !== undefined) requestBody.description = description;
  if (location !== undefined) requestBody.location = location;
  if (startTime !== undefined) requestBody.start = { dateTime: startTime, timeZone };
  if (endTime !== undefined) requestBody.end = { dateTime: endTime, timeZone };

  const response = await calendar.events.patch({
    calendarId: 'primary',
    eventId,
    requestBody,
  });
  return {
    googleEventId: response.data.id,
    htmlLink: response.data.htmlLink,
    status: response.data.status,
  };
}

export async function deleteCalendarEvent(eventId) {
  const calendar = getAuthenticatedCalendar();
  await calendar.events.delete({
    calendarId: 'primary',
    eventId,
  });
  return { deleted: true, googleEventId: eventId };
}

export {
  createCalendarEvent as createEvent,
  updateCalendarEvent as updateEvent,
  deleteCalendarEvent as deleteEvent,
};
