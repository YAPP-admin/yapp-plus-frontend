/** Metro가 앱 번들에 포함한 로컬 자산의 숫자형 ID를 선언합니다. */
declare module '*.png' {
  const asset: number;
  export default asset;
}

declare module '*.ttf' {
  const asset: number;
  export default asset;
}
