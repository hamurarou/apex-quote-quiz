# このセリフ、どのレジェンド？

Apex Legendsの非公式ファンクイズ。全28人・175件から、通常セリフ8問とアビリティ／アルティメット2問を出題します。

`site/` にHTML、JavaScript、画像、フォントを保存しています。GitHub Pagesの公開URLを使って、トップページと224通りの結果共有ページを自動生成します。X共有画像にはランクと選択したレジェンドを表示します。

## 公開

GitHubのリポジトリでPagesの公開元をGitHub Actionsに設定すると、`main` ブランチへの変更で公開されます。

公開URLは `actions/configure-pages` が取得するため、アカウント名やリポジトリ名をソースへ直接書く必要はありません。

## ローカル確認

Node.js 24を使用します。追加パッケージは不要です。

```sh
node scripts/build-pages.cjs https://example.github.io/apex-quote-quiz/
node scripts/check-pages.cjs
```

上のURLは例です。公開時はGitHub Pagesから実際のURLを取得します。

問題と使用場面は `site/data.js`、確認資料は `site/quote-notes.json` にあります。記事本文・提供されたゲーム内字幕の確認と、現在のゲーム音声との照合は区別しています。

Electronic Arts および Respawn Entertainment とは提携・関係していません。ゲーム名・画像・セリフなどの権利は各権利者に帰属します。日本語フォントのライセンスは `site/fonts/OFL.txt` を参照してください。
