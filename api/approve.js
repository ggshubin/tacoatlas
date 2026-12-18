import { betaInvite } from '../lib/beta.js';
import { Resend } from 'resend';

const resend = new Resend(process.env.RESEND_API_KEY);

export default async function handler(req, res) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  const authToken = process.env.APPROVE_SECRET;
  if (!authToken) {
    return res.status(500).json({ error: 'APPROVE_SECRET not configured' });
  }

  const providedToken = req.headers['authorization']?.replace('Bearer ', '');
  if (providedToken !== authToken) {
    return res.status(401).json({ error: 'Unauthorized' });
  }

  try {
    const { email } = req.body;

    if (!email || typeof email !== 'string' || !email.includes('@')) {
      return res.status(400).json({ error: 'Valid email required' });
    }

    const normalizedEmail = email.toLowerCase().trim();
    const { data, error } = await resend.emails.send(betaInvite(normalizedEmail));

    if (error) {
      console.error('Approval email error:', error);
      return res.status(500).json({ error: 'Failed to send approval email' });
    }

    return res.status(200).json({
      success: true,
      message: `Approval email sent to ${normalizedEmail}`,
      emailId: data?.id
    });

  } catch (error) {
    console.error('Approve handler error:', error);
    return res.status(500).json({ error: 'Internal server error' });
  }
}
