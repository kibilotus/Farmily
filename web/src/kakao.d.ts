/** 카카오 지도 SDK 는 외부 스크립트로 불러오므로 느슨하게 선언합니다. */
declare global {
  interface Window {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    kakao: any;
  }
}
export {};
