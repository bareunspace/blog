import { createClient } from 'npm:@supabase/supabase-js@2';

// Receives the website contact form, stores it in public.contact_inquiries and
// emails the operator via Resend. Replaces FormSubmit as the primary channel.

const allowedOrigin = 'https://bareunjari.com';
const corsHeaders = {
  'Access-Control-Allow-Origin': allowedOrigin,
  'Access-Control-Allow-Headers': 'apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};

const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), {
  status,
  headers: { ...corsHeaders, 'Content-Type': 'application/json; charset=utf-8' },
});

const allowedInquiryTypes = new Set(['기타 문의', '장기 이용 문의', '제휴/협업 문의', '예약/이용 문의']);

// Single-line text: collapse whitespace (also strips newlines, so safe for email subjects).
const cleanLine = (value: unknown, max: number) => {
  const text = String(value ?? '').trim().replace(/\s+/g, ' ');
  return text ? text.slice(0, max) : null;
};

// Multi-line text: keep line breaks, trim excess blank lines.
const cleanBlock = (value: unknown, max: number) => {
  const text = String(value ?? '').replace(/\r\n?/g, '\n').replace(/\n{3,}/g, '\n\n').trim();
  return text ? text.slice(0, max) : null;
};

const isEmail = (value: string) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);

const sha256 = async (value: string) => {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(value));
  return Array.from(new Uint8Array(digest)).map((b) => b.toString(16).padStart(2, '0')).join('');
};

const splitEmails = (raw: string) => raw.split(',').map((e) => e.trim()).filter(Boolean);

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });
  if (req.method !== 'POST') return json({ ok: false, error: 'method_not_allowed' }, 405);

  const origin = req.headers.get('origin') || '';
  if (origin && origin !== allowedOrigin) return json({ ok: false, error: 'origin_not_allowed' }, 403);

  let publishableKeys: Record<string, string> = {};
  try { publishableKeys = JSON.parse(Deno.env.get('SUPABASE_PUBLISHABLE_KEYS') || '{}'); } catch (_) {}
  const providedKey = req.headers.get('apikey') || '';
  const validKeys = Object.values(publishableKeys).filter(Boolean);
  if (!providedKey || !validKeys.includes(providedKey)) return json({ ok: false, error: 'invalid_api_key' }, 401);

  let body: Record<string, unknown>;
  try { body = await req.json(); } catch (_) { return json({ ok: false, error: 'invalid_json' }, 400); }

  // Honeypot: pretend success for bots.
  if (String(body._honey || body.website || '').trim()) return json({ ok: true });

  const name = cleanLine(body.name, 80);
  const email = cleanLine(body.email, 200);
  const phone = cleanLine(body.phone, 40);
  const inquiryTypeRaw = cleanLine(body.inquiry_type, 40) || '기타 문의';
  const inquiryType = allowedInquiryTypes.has(inquiryTypeRaw) ? inquiryTypeRaw : '기타 문의';
  const message = cleanBlock(body.message, 5000);
  const branchSlug = cleanLine(body.branch_slug, 60);
  const sourcePath = cleanLine(body.source_path, 200);
  const consent = body.privacy_consent === true;

  if (!name) return json({ ok: false, error: 'name_required' }, 400);
  if (!email || !isEmail(email)) return json({ ok: false, error: 'invalid_email' }, 400);
  if (!message) return json({ ok: false, error: 'message_required' }, 400);
  if (!consent) return json({ ok: false, error: 'consent_required' }, 400);

  let secretKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') || '';
  try {
    const secretKeys = JSON.parse(Deno.env.get('SUPABASE_SECRET_KEYS') || '{}');
    secretKey = secretKeys.default || secretKey;
  } catch (_) {}
  const url = Deno.env.get('SUPABASE_URL') || '';
  if (!url || !secretKey) return json({ ok: false, error: 'server_config' }, 500);

  const admin = createClient(url, secretKey, { auth: { persistSession: false } });

  const clientIp = (req.headers.get('x-forwarded-for') || '').split(',')[0].trim()
    || req.headers.get('cf-connecting-ip') || '';
  const salt = Deno.env.get('CONTACT_HASH_SALT') || url;
  const clientHash = clientIp ? await sha256(`${salt}:${clientIp}`) : null;

  if (clientHash) {
    const tenMinutesAgo = new Date(Date.now() - 10 * 60 * 1000).toISOString();
    const { count } = await admin
      .from('contact_inquiries')
      .select('id', { count: 'exact', head: true })
      .eq('client_hash', clientHash)
      .gte('created_at', tenMinutesAgo);
    if ((count || 0) >= 3) return json({ ok: false, error: 'rate_limited' }, 429);
  }

  const { data: inserted, error: insertError } = await admin
    .from('contact_inquiries')
    .insert({
      name,
      email,
      phone,
      inquiry_type: inquiryType,
      message,
      branch_slug: branchSlug,
      source_path: sourcePath,
      privacy_consent: true,
      client_hash: clientHash,
    })
    .select('id, created_at')
    .single();

  if (insertError || !inserted) {
    console.error('contact inquiry insert failed', insertError?.message);
    return json({ ok: false, error: 'insert_failed' }, 500);
  }

  // The inquiry is saved from here on; email problems must not fail the request.
  const resendApiKey = Deno.env.get('RESEND_API_KEY');
  if (!resendApiKey) {
    await admin.from('contact_inquiries').update({ notify_status: 'skipped', notify_error: 'RESEND_API_KEY missing' }).eq('id', inserted.id);
    return json({ ok: true });
  }

  const notifyTo = splitEmails(Deno.env.get('CONTACT_NOTIFY_TO') || Deno.env.get('COMMUNITY_NOTIFY_TO') || 'bareunjari@gmail.com');
  const fromEmail = Deno.env.get('CONTACT_NOTIFY_FROM_EMAIL') || Deno.env.get('COMMUNITY_NOTIFY_FROM_EMAIL') || Deno.env.get('COMMUNITY_NOTIFY_FROM') || 'onboarding@resend.dev';
  const fromName = Deno.env.get('CONTACT_NOTIFY_FROM_NAME') || '바른자리';
  const from = `${fromName} <${fromEmail}>`;

  const sendEmail = async (to: string[], subject: string, text: string, replyTo?: string) => {
    const payload: Record<string, unknown> = { from, to, subject, text };
    if (replyTo) payload.reply_to = replyTo;
    const response = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: { Authorization: `Bearer ${resendApiKey}`, 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    if (!response.ok) throw new Error(`${response.status} ${(await response.text()).slice(0, 300)}`);
  };

  const receivedAt = new Date(inserted.created_at).toLocaleString('ko-KR', { timeZone: 'Asia/Seoul' });
  const adminText = [
    '[바른자리] 웹사이트 문의가 접수되었습니다.',
    '',
    `접수 시각: ${receivedAt}`,
    `문의 유형: ${inquiryType}`,
    `이름: ${name}`,
    `이메일: ${email}`,
    `연락처: ${phone || '-'}`,
    `지점: ${branchSlug || '-'}`,
    `접수 페이지: ${sourcePath || '-'}`,
    '',
    '문의 내용:',
    message,
    '',
    `문의 ID: ${inserted.id}`,
    '이 메일에 회신하면 문의자에게 바로 답장됩니다.',
  ].join('\n');

  const applicantText = [
    `${name}님, 바른자리에 문의해 주셔서 감사합니다.`,
    '',
    '문의가 정상 접수되었습니다. 내용을 확인한 뒤 이 이메일로 답변드리겠습니다.',
    '',
    `문의 유형: ${inquiryType}`,
    '문의 내용:',
    message,
    '',
    '예약 가능 시간은 네이버 예약에서, 시설·이용방법·일정 변경은 네이버톡톡에서 더 빠르게 확인할 수 있습니다.',
  ].join('\n');

  let notifyStatus = 'sent';
  const errors: string[] = [];
  try {
    await sendEmail(notifyTo, `[바른자리 문의] ${inquiryType} | ${name}`, adminText, email);
  } catch (error) {
    notifyStatus = 'failed';
    errors.push(`admin: ${error instanceof Error ? error.message : String(error)}`);
  }
  try {
    await sendEmail([email], '[바른자리] 문의 접수 확인', applicantText, notifyTo[0]);
  } catch (error) {
    errors.push(`applicant: ${error instanceof Error ? error.message : String(error)}`);
  }

  await admin
    .from('contact_inquiries')
    .update({ notify_status: notifyStatus, notify_error: errors.length ? errors.join(' | ').slice(0, 1000) : null })
    .eq('id', inserted.id);

  if (errors.length) console.error('contact inquiry notify issues', inserted.id, errors.join(' | '));
  return json({ ok: true });
});
