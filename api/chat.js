import { handleChat } from './_lib/chat-core.js';

export default function handler(req, res) {
  return handleChat(req, res, '/api/chat-fallback');
}
