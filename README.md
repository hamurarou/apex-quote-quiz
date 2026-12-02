# このセリフ、どのレジェンド？

Apex Legendsの非公式ファンクイズ。全28人・391件から、通常セリフ8問とアビリティ／アルティメット2問を出題します。

`site/` にHTML、JavaScript、画像、フォントを保存しています。Vercelの公開URLを使って、トップページと224通りの結果共有ページを自動生成します。X共有画像にはランクと選択したレジェンドを表示します。

## 公開

公開URL: https://apex-serifu-quiz.vercel.app/

Vercelのプロジェクト名は `apex-serifu-quiz`、無料Hobbyプランです。`vercel.json` のビルド設定で `dist/` を公開します。`PUBLIC_SITE_URL` を指定しない場合はVercelが提供する本番URLを使用し、以前のホスト名や個人アカウント名が公開ファイルに残っていないか検査します。

GitHub Pagesは旧リンクを新URLへ転送する用途で維持します。`main` への変更で転送ページを更新します。VercelにはソースZIPをアップロードしているため、GitHubへのpushだけではVercel側は更新されません。

## ローカル確認

Node.js 24を使用します。追加パッケージは不要です。

```sh
node scripts/build-pages.cjs https://apex-serifu-quiz.vercel.app/
node scripts/check-pages.cjs
```

Vercel公開用ビルドは `node scripts/build-vercel.cjs`、旧GitHub Pages用の転送ページは通常ビルド後に `node scripts/build-legacy-redirects.cjs` で生成します。転送ページをVercelにアップロードしないでください。

問題と使用場面は `site/data.js`、確認資料は `site/quote-notes.json` にあります。記事本文・提供されたゲーム内字幕の確認と、現在のゲーム音声との照合は区別しています。

Electronic Arts および Respawn Entertainment とは提携・関係していません。ゲーム名・画像・セリフなどの権利は各権利者に帰属します。日本語フォントのライセンスは `site/fonts/OFL.txt` を参照してください。
