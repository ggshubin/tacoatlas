export const groupUrl = 'https://groups.google.com/g/tacoatlas-android-testers';
export const playUrl = 'https://play.google.com/apps/testing/com.tacooatlas.app';

export function betaInvite(email) {
  const from = process.env.RESEND_FROM_EMAIL || 'onboarding@resend.dev';
  const steps = [
    'Use the same Google account in your browser and the Play Store. Available in the US, Canada, and Mexico.',
    'Join TacoAtlas Android Testers. Choose Join group and confirm. If you already joined, skip this step.',
    'Return here and join the Google Play test. Follow the download link to install TacoAtlas. Stay enrolled for at least 14 days.',
    'If Play says the app is unavailable, check your account and try the second link again later. Google may still be processing access. Already in the closed test? Stay enrolled. If you joined the internal test instead, leave that test before joining the closed test.',
    'Save a favorite taco spot and add what you order. Next time you’re hungry, try finding it again. Reply with any problems.'
  ];
  return {
    from: `TacoAtlas <${from}>`,
    to: email,
    replyTo: process.env.NOTIFY_EMAIL || from,
    subject: 'Join the TacoAtlas Android beta in two steps',
    text: [steps[0], steps[1], groupUrl, steps[2], playUrl, ...steps.slice(3)].join('\n\n'),
    html: `<div style="background:#18140f;color:#f5edd8;padding:24px;font:16px/1.55 Arial,sans-serif;max-width:520px;margin:auto">
      <strong style="color:#e8821a">TACOATLAS</strong>
      <h1 style="font-size:26px">Join the Android beta</h1>
      <p>${steps[0]}</p>
      <a style="display:inline-block;color:#18140f;background:#e8821a;padding:12px 18px;border-radius:10px;font-weight:bold" href="${groupUrl}">1. Join the Google Group</a>
      <p>${steps[1]}</p>
      <a style="display:inline-block;color:#18140f;background:#e8821a;padding:12px 18px;border-radius:10px;font-weight:bold" href="${playUrl}">2. Join on Google Play</a>
      <p>${steps[2]}</p><p>${steps[3]}</p>
      <h2 style="font-size:20px">Try it today</h2><p>${steps[4]}</p>
      <a style="color:#f5edd8" href="https://tacoatlas.app/privacy#beta">Beta privacy and founder access</a>
    </div>`
  };
}
