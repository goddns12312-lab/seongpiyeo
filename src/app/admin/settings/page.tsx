'use client';

import { useEffect, useState } from 'react';
import {
  PageShell,
  PageHero,
  PageContainer,
  SurfaceCard,
} from '@/components/layout/PageShell';
import { Button } from '@/components/ui/Button';
import {
  SITE_SETTING_FIELDS,
  SITE_SETTINGS_DEFAULTS,
  type SiteSettingKey,
} from '@/lib/site-settings';

export default function AdminSettingsPage() {
  const [values, setValues] = useState<Record<SiteSettingKey, string>>({
    ...SITE_SETTINGS_DEFAULTS,
  });
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<{ type: 'ok' | 'error'; text: string } | null>(null);

  useEffect(() => {
    const load = async () => {
      try {
        const res = await fetch('/api/admin/settings');
        const data = await res.json();
        if (res.ok && data.settings) {
          setValues({ ...SITE_SETTINGS_DEFAULTS, ...data.settings });
          if (data.tableReady === false) {
            setMessage({
              type: 'error',
              text: '아직 설정 표가 없습니다. Supabase에서 fix-all-remaining.sql을 먼저 실행해주세요.',
            });
          }
        }
      } catch {
        // 조회 실패 시 기본값 유지
      }
      setLoading(false);
    };
    load();
  }, []);

  const handleSave = async () => {
    setSaving(true);
    setMessage(null);
    try {
      const res = await fetch('/api/admin/settings', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(values),
      });
      const data = await res.json();
      if (res.ok) {
        setMessage({ type: 'ok', text: '저장했습니다. 홈 화면에 바로 반영됩니다.' });
      } else {
        setMessage({ type: 'error', text: data.error || '저장에 실패했습니다.' });
      }
    } catch {
      setMessage({ type: 'error', text: '저장 중 오류가 발생했습니다.' });
    }
    setSaving(false);
  };

  return (
    <PageShell>
      <PageHero
        title="사이트 설정"
        description="홈 화면의 텔레그램 버튼 링크를 여기서 바꿀 수 있습니다."
        breadcrumb={[
          { label: '홈', href: '/' },
          { label: '관리자', href: '/admin' },
          { label: '사이트 설정' },
        ]}
      />

      <PageContainer className="py-10 md:py-12 max-w-2xl">
        <SurfaceCard className="p-6 md:p-8">
          {loading ? (
            <p className="text-text-secondary">불러오는 중...</p>
          ) : (
            <div className="space-y-6">
              {SITE_SETTING_FIELDS.map((field) => (
                <div key={field.key}>
                  <label className="block text-text-primary font-semibold mb-1">
                    {field.label}
                  </label>
                  <p className="text-text-muted text-sm mb-2">{field.help}</p>
                  <input
                    type="url"
                    inputMode="url"
                    value={values[field.key] ?? ''}
                    onChange={(e) =>
                      setValues((v) => ({ ...v, [field.key]: e.target.value }))
                    }
                    placeholder="https://t.me/..."
                    className="w-full rounded-xl border border-border bg-bg-primary px-4 py-3 text-text-primary focus:outline-none focus:ring-2 focus:ring-gold/40"
                  />
                </div>
              ))}

              {message && (
                <div
                  className={
                    message.type === 'ok'
                      ? 'rounded-xl bg-green-500/10 border border-green-500/30 text-green-700 dark:text-green-400 px-4 py-3 text-sm'
                      : 'rounded-xl bg-red-500/10 border border-red-500/30 text-red-700 dark:text-red-400 px-4 py-3 text-sm'
                  }
                >
                  {message.text}
                </div>
              )}

              <div className="flex gap-3 pt-2">
                <Button variant="primary" size="md" onClick={handleSave} disabled={saving}>
                  {saving ? '저장 중...' : '저장'}
                </Button>
                <Button variant="secondary" size="md" href="/admin">
                  관리자 홈으로
                </Button>
              </div>
            </div>
          )}
        </SurfaceCard>
      </PageContainer>
    </PageShell>
  );
}
