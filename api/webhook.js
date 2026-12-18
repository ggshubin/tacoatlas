import { betaInvite } from '../lib/beta.js';
import { Resend } from 'resend';
import { createClient } from '@supabase/supabase-js';

const resend = new Resend(process.env.RESEND_API_KEY);
const supabase = createClient(
  process.env.SUPABASE_URL,
  process.env.SUPABASE_ANON_KEY
);

export default async function handler(req, res) {
  // Only accept POST requests
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  try {
    const { email } = req.body;

    // Validate email
    if (!email || typeof email !== 'string' || email.length > 254 || !/^[^\s@<>]+@[^\s@<>]+\.[^\s@<>]+$/.test(email.trim())) {
      return res.status(400).json({ error: 'Valid email required' });
    }

    const normalizedEmail = email.toLowerCase().trim();

    // Check if email already on Android beta (iOS waitlist is separate)
    const { data: existing, error: checkError } = await supabase
      .from('beta_signups')
      .select('id')
      .eq('email', normalizedEmail)
      .eq('platform', 'android')
      .maybeSingle();

    if (checkError && checkError.code !== 'PGRST116') {
      console.error('Database check error:', checkError);
      return res.status(500).json({ error: 'Database error' });
    }

    if (existing) {
      return res.status(200).json({ success: true });
    }

    // Enforce beta capacity limit (Android only)
    const { count: signupCount, error: countError } = await supabase
      .from('beta_signups')
      .select('*', { count: 'exact', head: true })
      .eq('platform', 'android');

    if (countError) {
      console.error('Count error:', countError);
      return res.status(500).json({ error: 'Database error' });
    }

    const BETA_LIMIT = 20;
    if (signupCount >= BETA_LIMIT) {
      return res.status(409).json({ error: 'beta_full', message: 'The beta is full' });
    }

    // Save to Supabase
    const { error: insertError } = await supabase
      .from('beta_signups')
      .insert([
        {
          email: normalizedEmail,
          subscribed: true,
          platform: 'android'
        }
      ]);

    if (insertError) {
      console.error('Insert error:', insertError);
      return res.status(500).json({ error: 'Failed to save email' });
    }

    // Both enrollment links also appear on the page if delivery fails.
    try {
      const { error } = await resend.emails.send(betaInvite(normalizedEmail));
      if (error) console.error('Beta invite failed:', error.name);
    } catch (error) {
      console.error('Beta invite failed:', error.name);
    }

    const fromEmail = process.env.RESEND_FROM_EMAIL || 'onboarding@resend.dev';
    const notifyEmail = process.env.NOTIFY_EMAIL;
    if (notifyEmail) {
      try {
        await resend.emails.send({
          from: `TacoAtlas <${fromEmail}>`,
          to: notifyEmail,
          subject: `🌮 New beta signup: ${normalizedEmail}`,
          html: `<div style="font-family:sans-serif;max-width:480px;padding:20px;background:#1f1910;color:#f1e7d3;border-radius:12px;">
            <h2 style="color:#e0922e;margin:0 0 16px;">New Beta Signup</h2>
            <p>The signup page provides enrollment links automatically. No manual approval is needed.</p>
            <p style="margin:0 0 8px;"><strong style="color:#b6a689;">Email:</strong> ${normalizedEmail}</p>
            <p style="margin:0 0 8px;"><strong style="color:#b6a689;">Source:</strong> tacoatlas.app</p>
            <p style="margin:0 0 8px;"><strong style="color:#b6a689;">Time:</strong> ${new Date().toLocaleString('en-US', { timeZone: 'America/Los_Angeles' })}</p>
            <p style="margin:0;"><strong style="color:#b6a689;">Spots left:</strong> ${Math.max(0, BETA_LIMIT - signupCount - 1)} of ${BETA_LIMIT}</p>
          </div>`
        });
      } catch (notifyError) {
        console.error('Admin notification error:', notifyError);
      }
    }

    return res.status(200).json({
      success: true,
      message: 'Signup saved. Follow the enrollment steps.'
    });

  } catch (error) {
    console.error('Webhook error:', error);
    return res.status(500).json({ error: 'Internal server error' });
  }
}
