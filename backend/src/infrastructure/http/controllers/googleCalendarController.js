import crypto from 'node:crypto';
import {
  getGoogleAuthUrl,
  exchangeCodeForTokens,
  createCalendarEvent,
  updateCalendarEvent,
  deleteCalendarEvent,
} from '../../external/services/googleCalendarService.js';
import { signToken, verifyToken } from '../middlewares/authMiddleware.js';

const OAUTH_STATE_PURPOSE = 'google-oauth';
const OAUTH_STATE_TTL_SECONDS = 600;

export function initiateGoogleAuth(req, res) {
  if (!process.env.GOOGLE_CLIENT_ID || !process.env.GOOGLE_CLIENT_SECRET || !process.env.GOOGLE_REDIRECT_URI) {
    return res.status(500).json({ error: 'Credenciales OAuth de Google no configuradas.' });
  }
  const state = signToken(
    {
      purpose: OAUTH_STATE_PURPOSE,
      nonce: crypto.randomBytes(16).toString('hex'),
      userId: req.user?.id ?? null,
    },
    OAUTH_STATE_TTL_SECONDS
  );
  const url = getGoogleAuthUrl(state);
  return res.status(200).json({ authUrl: url });
}

export async function handleGoogleCallback(req, res) {
  try {
    const { code, state } = req.query;
    if (!code) {
      return res.status(400).json({ error: 'Código de autorización requerido.' });
    }
    const decodedState = verifyToken(typeof state === 'string' ? state : '');
    if (decodedState?.purpose !== OAUTH_STATE_PURPOSE) {
      return res.status(400).json({ error: 'Estado de autorización inválido o expirado.' });
    }
    const tokens = await exchangeCodeForTokens(String(code));
    return res.status(200).json({
      message: 'Autorización con Google Calendar completada.',
      hasRefreshToken: Boolean(tokens.refresh_token),
    });
  } catch (error) {
    console.error('Error in handleGoogleCallback:', error.message);
    return res.status(400).json({ error: 'No se pudo completar la autorización con Google.' });
  }
}

export async function createEventPoC(req, res) {
  try {
    const { summary, description, startTime, endTime, location } = req.body;
    if (!summary || !startTime || !endTime) {
      return res.status(400).json({ error: 'summary, startTime y endTime son obligatorios.' });
    }
    const result = await createCalendarEvent({ summary, description, startTime, endTime, location });
    return res.status(201).json(result);
  } catch (error) {
    console.error('Error in createEventPoC:', error.message);
    return res.status(500).json({ error: 'Error al crear el evento en Google Calendar.' });
  }
}

export async function updateEventPoC(req, res) {
  try {
    const { eventId } = req.params;
    if (!eventId) {
      return res.status(400).json({ error: 'eventId es obligatorio.' });
    }
    const result = await updateCalendarEvent(eventId, req.body);
    return res.status(200).json(result);
  } catch (error) {
    console.error('Error in updateEventPoC:', error.message);
    return res.status(500).json({ error: 'Error al actualizar el evento en Google Calendar.' });
  }
}

export async function deleteEventPoC(req, res) {
  try {
    const { eventId } = req.params;
    if (!eventId) {
      return res.status(400).json({ error: 'eventId es obligatorio.' });
    }
    const result = await deleteCalendarEvent(eventId);
    return res.status(200).json(result);
  } catch (error) {
    console.error('Error in deleteEventPoC:', error.message);
    return res.status(500).json({ error: 'Error al eliminar el evento en Google Calendar.' });
  }
};