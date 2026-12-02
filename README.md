# このセリフ、どのレジェンド？

Apex Legendsの非公式ファンクイズ。全28人・391件から、通常セリフ8問とアビリティ／アルティメット2問を出題します。

`site/` にHTML、JavaScript、画像、フォントを保存しています。Vercelの公開URLを使って、トップページと224通りの結果共有ページを自動生成します。X共有画像にはランクと選択したレジェンドを表示します。

## 公開

公開URL: https://legend-serihuquiz.vercel.app/

Vercelの内部プロジェクト名は `apex-serifu-quiz`、公開ドメインは `legend-serihuquiz.vercel.app` です。無料Hobbyプランで、`vercel.json` のビルド設定により `dist/` を公開します。`PUBLIC_SITE_URL` の既定値は上記の公開URLです。以前のホスト名や個人アカウント名が公開ファイルに残っていないか検査します。

GitHub Pagesと以前のVercelドメインは、新URLへの転送用に維持します。`main` への変更でGitHub Pagesの転送ページを更新します。Vercelは認証済みCLIで公開しているため、GitHubへのpushだけでは更新されません。公開コマンドは `pnpm dlx vercel@68.0.0 deploy --prod --yes --scope hamutarou --project apex-serifu-quiz --build-env PUBLIC_SITE_URL=https://legend-serihuquiz.vercel.app/` です。

## ローカル確認

Node.js 24を使用します。追加パッケージは不要です。

```sh
node scripts/build-pages.cjs https://legend-serihuquiz.vercel.app/
node scripts/check-pages.cjs
```

Vercel公開用ビルドは `node scripts/build-vercel.cjs`、旧GitHub Pages用の転送ページは通常ビルド後に `node scripts/build-legacy-redirects.cjs` で生成します。転送ページをVercelにアップロードしないでください。

共有画像にはAPEXロゴを配置しません。トップ用は `scripts/share-card.html`、ランク用は `scripts/generate-rank-share-images.py` から生成します。ランク用の再生成にはPillowとNoto Sans JPのTTFが必要です（`python scripts/generate-rank-share-images.py --site . --font <TTFのパス>`）。高解像度のランク素材は `scripts/assets/share-ranks/`、参照元は同フォルダーの `sources.json` に保存しています。新しい共有先は `results-v6`、過去の結果URLも同じ画像を参照します。

問題と使用場面は `site/data.js`、確認資料は `site/quote-notes.json` にあります。記事本文・提供されたゲーム内字幕の確認と、現在のゲーム音声との照合は区別しています。

Electronic Arts および Respawn Entertainment とは提携・関係していません。ゲーム名・画像・セリフなどの権利は各権利者に帰属します。日本語フォントのライセンスは `site/fonts/OFL.txt` を参照してください。
