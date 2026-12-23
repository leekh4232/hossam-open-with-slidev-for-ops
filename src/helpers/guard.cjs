// Hossam Open with Slidev for Ops: 옵시디언이 갑자기 꺼져도 Slidev가 남지 않게 함. `node -r guard.cjs …`로 먼저 불림.
// 플러그인은 IPC 연결을 열어 둔 채 띄움. 옵시디언이 죽으면 운영체제가 연결을 끊고, 이 프로세스는 스스로 끝남.
// process.exit()를 쓰는 이유: Playwright가 띄운 브라우저까지 함께 정리됨.
if (process.channel) {
  process.on('disconnect', () => process.exit(0))
  process.channel.unref()   // 연결 때문에 할 일을 다 한 프로세스가 끝나지 못하는 것을 막음
}
