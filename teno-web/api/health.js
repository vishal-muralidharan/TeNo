/**
 * GET /api/health
 *
 * Answers 200 { status: 'ok' } so a monitor can check that the API functions start.
 * It touches no Firebase service.
 */
export default function handler(req, res) {
  if (req.method !== 'GET') {
    return res.status(405).json({ error: 'Method Not Allowed' });
  }

  return res.status(200).json({ status: 'ok' });
}
