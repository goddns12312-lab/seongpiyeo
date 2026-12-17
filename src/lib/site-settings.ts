import { createPublicClient } from '@/lib/supabase/public';

/**
 * 관리자 화면에서 바꿀 수 있는 사이트 설정값.
 * - DB(site_settings 표)에 저장되고, 홈 화면 등에서 읽어서 사용.
 * - 표가 아직 없거나 값이 비어 있으면 아래 기본값을 그대로 사용(사이트가 안 깨지도록).
 */
export const SITE_SETTINGS_DEFAULTS = {
  telegram_inquiry_url: 'https://t.me/korea24s',
  telegram_crackdown_url: 'https://t.me/LOUNGE_PC24',
} as const;

export type SiteSettingKey = keyof typeof SITE_SETTINGS_DEFAULTS;
export type SiteSettings = Record<SiteSettingKey, string>;

/** 관리자 설정 화면에 보여줄 항목(순서·라벨·설명). */
export const SITE_SETTING_FIELDS: { key: SiteSettingKey; label: string; help: string }[] = [
  {
    key: 'telegram_inquiry_url',
    label: '텔레그램 문의 버튼 링크',
    help: '홈 화면의 "텔레그램 문의" 버튼이 연결되는 주소입니다.',
  },
  {
    key: 'telegram_crackdown_url',
    label: '단속·진상 단톡방 입장 버튼 링크',
    help: '홈 화면의 "단속 및 진상 단톡방 입장" 버튼이 연결되는 주소입니다.',
  },
];

/** DB에서 읽은 행들을 기본값과 합쳐 완전한 설정 객체로 만든다. */
export function withDefaults(
  rows: { key: string; value: string | null }[] | null | undefined
): SiteSettings {
  const result: SiteSettings = { ...SITE_SETTINGS_DEFAULTS };
  for (const row of rows ?? []) {
    if (row.key in result && typeof row.value === 'string' && row.value.trim()) {
      result[row.key as SiteSettingKey] = row.value;
    }
  }
  return result;
}

/**
 * 공개 화면(홈 등)에서 사용하는 설정 조회.
 * 어떤 이유로든 실패하면(표 없음/네트워크 등) 기본값을 돌려줘 화면이 멈추지 않게 한다.
 */
export async function getSiteSettings(): Promise<SiteSettings> {
  try {
    const supabase = createPublicClient();
    const { data, error } = await supabase.from('site_settings').select('key, value');
    if (error) return { ...SITE_SETTINGS_DEFAULTS };
    return withDefaults(data);
  } catch {
    return { ...SITE_SETTINGS_DEFAULTS };
  }
}
