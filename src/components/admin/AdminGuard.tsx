'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { getSession } from '@/lib/auth-session';

/**
 * 관리자 영역 가드.
 * - 로그인 안 했으면 /login 으로
 * - 관리자가 아니면 / 로
 * 확인이 끝나기 전에는 자식(관리자 화면)을 절대 렌더하지 않는다.
 * → 일반 사용자에게 관리자 화면이 "잠깐" 보이는 현상(flash)을 막는다.
 */
export function AdminGuard({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const [status, setStatus] = useState<'checking' | 'ok'>('checking');

  useEffect(() => {
    const session = getSession();
    if (!session) {
      router.replace('/login');
      return;
    }
    if (session.role !== 'admin') {
      router.replace('/');
      return;
    }
    setStatus('ok');
  }, [router]);

  if (status !== 'ok') {
    return (
      <div className="min-h-screen flex items-center justify-center text-text-secondary">
        확인 중…
      </div>
    );
  }

  return <>{children}</>;
}
