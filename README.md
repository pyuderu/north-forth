# north forth

投稿して、星を眺める。north.rip のための静かなクライアントです。
ビルド不要の静的サイトで、GitHub Pages にそのまま置けます。

## できること
- **Forth Observatory**: あなたの投稿が星空になります。投稿1件につき星1つ。いいねが多いほど大きく、リポストが多いほど明るく（青→白→淡い紫）。星をクリックすると元の投稿を表示。ドラッグで移動、ホイールで拡大縮小。投稿が増えるほど宇宙が広がります。
- **投稿**: 「投稿する」から書くと、新しい星が生まれます（Ctrl/⌘ + Enter でも送信）。投稿元は「north forth」と表示されます。
- **タイムライン**: ホームタイムラインの閲覧と、いいね・リポスト。

## セットアップ
1. north「設定 › 開発者向け」でアプリを登録します。アプリ名は `north forth`、種別は Public Client。
2. リダイレクトURLに公開URL（例 `https://ユーザー名.github.io/north-forth/`）を、一字一句同じ形で登録します。ローカル確認用には `http://127.0.0.1` も使えます。
3. 権限は `posts.read` `posts.write` `users.read` `reactions.write`。
4. `config.js` の `CLIENT_ID` に、発行されたIDを入れます。`REDIRECT_URI` は空のままで、開いているURLが使われます。
5. 次の7ファイルをすべてリポジトリ直下に置き、GitHub Pages で公開します: `index.html` `app.js` `north.js` `config.js` `diag.js` `style.css` `README.md`。
6. 登録したURLそのもの（例 `https://ユーザー名.github.io/north-forth/`）で開きます。`index.html` を付けたURLや `file://` では動きません。

API仕様: https://api.north.rip/docs

## セキュリティ
- パスワードは扱いません。client secret は使いません（Public Client / OAuth 2.0 Authorization Code + PKCE S256）。
- アクセストークンはメモリのみ。更新トークンはタブ単位の `sessionStorage` に置き、タブを閉じるとログアウトされます。`localStorage` は使いません。
- ログアウト時は、サーバー側の許可も取り消します。
- CSP により、スクリプトは自サイトのみ、通信先は `api.north.rip` のみ。外部由来の文字列は `textContent` でのみ表示します。
- `<meta>` のCSPでは `frame-ancestors` を指定できません。必要な場合は、ヘッダを設定できるホスティングを使ってください。

## うまく動かないとき
- ボタンを押して何も起きないときは、画面左上の文字（赤字）を確認してください。`CLIENT_ID` 未設定、URLの不一致、ファイル未公開などの原因が表示されます。詳細はブラウザのコンソールにも出ます。
- 「API に接続できません」と出る場合、ブラウザからのAPI呼び出し（CORS）が許可されていない可能性があります。
- ログイン後に認可エラーが出る場合は、登録したリダイレクトURLと公開URLが完全一致しているか確認してください。
- 取得できる投稿数には上限があります（約30ページ分、新しい順）。
