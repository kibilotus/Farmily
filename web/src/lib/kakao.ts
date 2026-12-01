import { useEffect, useState } from 'react';

type LoadState = 'idle' | 'loading' | 'ready' | 'error';

/** 카카오 지도 SDK 를 필요할 때만 한 번 불러온다 */
export function useKakaoSdk(jsKey: string | null | undefined): LoadState {
  const [state, setState] = useState<LoadState>(jsKey ? 'loading' : 'idle');

  useEffect(() => {
    if (!jsKey) { setState('idle'); return; }
    if (window.kakao?.maps?.Map) { setState('ready'); return; }

    const existing = document.getElementById('kakao-sdk') as HTMLScriptElement | null;
    const onLoad = () => {
      window.kakao.maps.load(() => setState('ready'));
    };

    if (existing) {
      existing.addEventListener('load', onLoad);
      existing.addEventListener('error', () => setState('error'));
      return () => existing.removeEventListener('load', onLoad);
    }

    const script = document.createElement('script');
    script.id = 'kakao-sdk';
    script.async = true;
    script.src = `https://dapi.kakao.com/v2/maps/sdk.js?appkey=${jsKey}&autoload=false`;
    script.addEventListener('load', onLoad);
    script.addEventListener('error', () => setState('error'));
    document.head.appendChild(script);
    setState('loading');
  }, [jsKey]);

  return state;
}

/** 배달 앱 / 검색으로 이동하는 링크 (주문 기능을 직접 제공하지는 않습니다) */
export function deliveryLinks(name: string, address?: string | null) {
  const query = encodeURIComponent(`${name} ${address ? address.split(' ').slice(0, 2).join(' ') : ''} 배달`.trim());
  return [
    { id: 'baemin', label: '배달의민족', url: 'https://www.baemin.com/', icon: 'chicken', note: '앱에서 가게 검색' },
    { id: 'coupangeats', label: '쿠팡이츠', url: 'https://www.coupangeats.com/', icon: 'noodle', note: '앱에서 가게 검색' },
    { id: 'yogiyo', label: '요기요', url: 'https://www.yogiyo.co.kr/', icon: 'plate', note: '앱에서 가게 검색' },
    { id: 'naver', label: '네이버 검색', url: `https://search.naver.com/search.naver?query=${query}`, icon: 'bubble', note: '가게 이름으로 검색' },
  ];
}
