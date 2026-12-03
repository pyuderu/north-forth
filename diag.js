// 起動時のエラーを画面に出す診断用スクリプト（トークン等は一切扱わない）
(() => {
  const show = m => { const s = document.getElementById('status'); if (s) { s.textContent = m; s.classList.add('err'); } };
  addEventListener('error', e => {
    const t = e.target;
    if (t && t.tagName === 'SCRIPT') show('スクリプトを読み込めませんでした。全ファイル（north.js・config.js を含む）が公開されているか確認してください');
    else { console.error('[north forth]', e.error || e.message); show('起動エラーが発生しました。ブラウザのコンソールを確認してください'); }
  }, true);
  addEventListener('unhandledrejection', e => { console.error('[north forth]', e.reason); show('エラーが発生しました。ブラウザのコンソールを確認してください'); });
})();
