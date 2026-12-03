// client_id は公開クライアントの識別子で秘密ではありません。client secret は存在せず、使いません。
export const CONFIG = {
  CLIENT_ID: 'cmx76gpxc01blgku1nc5p50tj', // north「設定 › 開発者向け」で登録したアプリ(名前: north forth)のID
  // 空のままなら、いま開いている公開URL(origin + path)を使います。
  // 登録したリダイレクトURLと完全一致している必要があります。違う場合のみ、登録した文字列をそのまま入れてください。
  REDIRECT_URI: 'https://pyuderu.github.io/north-forth/',
  SCOPE: 'posts.read posts.write users.read reactions.write'
};
