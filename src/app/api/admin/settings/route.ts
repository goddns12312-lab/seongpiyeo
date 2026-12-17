import { NextRequest, NextResponse } from 'next/server';
import { revalidatePath } from 'next/cache';
import { requireAdminAuth, createServiceRoleClient } from '@/lib/admin-session';
import { SITE_SETTINGS_DEFAULTS, withDefaults } from '@/lib/site-settings';

/** 현재 설정값 조회 (관리자 전용) */
export async function GET(request: NextRequest) {
  const auth = await requireAdminAuth(request);
  if (!auth.ok) return auth.response;

  try {
    const supabase = createServiceRoleClient();
    const { data, error } = await supabase.from('site_settings').select('key, value');
    if (error) {
      // 표가 아직 없어도 화면은 열리도록 기본값으로 응답
      return NextResponse.json({ settings: { ...SITE_SETTINGS_DEFAULTS }, tableReady: false });
    }
    return NextResponse.json({ settings: withDefaults(data), tableReady: true });
  } catch (err) {
    const message = err instanceof Error ? err.message : '서버 오류';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

/** 설정값 저장 (관리자 전용) */
export async function POST(request: NextRequest) {
  const auth = await requireAdminAuth(request);
  if (!auth.ok) return auth.response;

  let body: Record<string, unknown>;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: '잘못된 요청입니다' }, { status: 400 });
  }

  const allowedKeys = Object.keys(SITE_SETTINGS_DEFAULTS);
  const now = new Date().toISOString();
  const rows: { key: string; value: string; updated_at: string }[] = [];

  for (const key of allowedKeys) {
    const raw = body[key];
    if (typeof raw !== 'string') continue;
    const value = raw.trim();
    if (value && !/^https?:\/\//i.test(value)) {
      return NextResponse.json(
        { error: '링크는 http:// 또는 https:// 로 시작해야 합니다' },
        { status: 400 }
      );
    }
    rows.push({ key, value, updated_at: now });
  }

  if (rows.length === 0) {
    return NextResponse.json({ error: '저장할 값이 없습니다' }, { status: 400 });
  }

  try {
    const supabase = createServiceRoleClient();
    const { error } = await supabase.from('site_settings').upsert(rows, { onConflict: 'key' });
    if (error) {
      const hint =
        error.code === '42P01' || error.message.includes('site_settings')
          ? ' (Supabase에서 fix-all-remaining.sql을 먼저 실행해주세요)'
          : '';
      return NextResponse.json({ error: error.message + hint }, { status: 500 });
    }
    // 홈 화면 캐시를 즉시 갱신 → 저장하면 바로 반영
    revalidatePath('/');
    return NextResponse.json({ success: true });
  } catch (err) {
    const message = err instanceof Error ? err.message : '서버 오류';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
