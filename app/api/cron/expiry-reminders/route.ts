import { NextResponse } from 'next/server';
import { createAdminClient } from '@/lib/supabase';

interface ExpiringMemberRow {
  id: string;
  end_date: string;
  last_reminder_sent: string | null;
  profiles: { full_name: string; phone: string } | null;
  plans: { id: string; name: string } | null;
}

export async function GET(req: Request) {
  const authHeader = req.headers.get('authorization');
  if (process.env.CRON_SECRET && authHeader !== `Bearer ${process.env.CRON_SECRET}`) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const supabaseAdmin = createAdminClient();

  const today = new Date();
  const threeDaysLater = new Date();
  threeDaysLater.setDate(today.getDate() + 3);

  const todayStr = today.toISOString().split('T')[0];
  const targetDateStr = threeDaysLater.toISOString().split('T')[0];

  const { data, error } = await supabaseAdmin
    .from('memberships')
    .select(`
      id,
      end_date,
      last_reminder_sent,
      profiles ( full_name, phone ),
      plans ( id, name )
    `)
    .eq('status', 'active')
    .in('end_date', [targetDateStr, todayStr])
    .or(`last_reminder_sent.is.null,last_reminder_sent.neq.${todayStr}`);

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  const expiringMembers = (data ?? []) as unknown as ExpiringMemberRow[];
  let sentCount = 0;

  for (const member of expiringMembers) {
    const phone = member.profiles?.phone;
    const fullName = member.profiles?.full_name ?? 'Member';
    const planName = member.plans?.name ?? 'Gym Plan';

    if (!phone) continue;

    const daysLeft = member.end_date === todayStr ? '0 (Today)' : '3';

    // Agar WhatsApp Cloud API keys configured hain tabhi real message bhejega
    if (process.env.WHATSAPP_PHONE_ID && process.env.WHATSAPP_TOKEN) {
      const waRes = await fetch(
        `https://graph.facebook.com/v19.0/${process.env.WHATSAPP_PHONE_ID}/messages`,
        {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${process.env.WHATSAPP_TOKEN}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            messaging_product: 'whatsapp',
            to: `91${phone.replace(/\D/g, '')}`,
            type: 'template',
            template: {
              name: 'membership_expiry_reminder',
              language: { code: 'en' },
              components: [
                {
                  type: 'body',
                  parameters: [
                    { type: 'text', text: fullName },
                    { type: 'text', text: planName },
                    { type: 'text', text: daysLeft },
                    { type: 'text', text: member.end_date },
                  ],
                },
              ],
            },
          }),
        }
      );

      if (!waRes.ok) continue;
    }

    await supabaseAdmin
      .from('memberships')
      .update({ last_reminder_sent: todayStr })
      .eq('id', member.id);

    sentCount++;
  }

  await supabaseAdmin
    .from('memberships')
    .update({ status: 'expired' })
    .lt('end_date', todayStr)
    .eq('status', 'active');

  return NextResponse.json({
    ok: true,
    checkedDates: [targetDateStr, todayStr],
    remindersProcessed: sentCount,
  });
}