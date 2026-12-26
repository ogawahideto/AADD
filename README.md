# AADD — Automated Anniversary-Driven Development

歴史の「今日」に起きた出来事を1つ選び、触って遊べるWebアプリにして、毎日1本公開します。題材選び、制作、検査、公開まで、人の手は入りません。

https://ogawahideto.github.io/AADD/

## 毎日の流れ

1. **題材** — Wikipediaの日本語版と英語版から、その日の出来事を集めます（`src/candidates.py`）。
2. **制作** — `claude -p` が1つ選び、史実を調べ、日英対応のアプリを作り、ブラウザで自分で遊んで直します。指示は [data/brief.md](data/brief.md) です。
3. **検査** — 作者の報告には頼りません（`src/checks.py`）。スマホのタッチとPCのキーボード・マウスで結果まで遊べるかを実行して確かめ、別のClaudeが史実と画面を確認します（[data/review.md](data/review.md)）。問題があれば作者に戻し、直らなければ公開しません。
4. **公開** — `docs/YYYY/MM-DD/` に置き、一覧を作り直して push します（`src/publish.py`）。

公開すると、文章入りのXの投稿画面を開くリンクが自分のGmailに届きます（`src/mail.py`）。投稿するかどうかは自分で決めます。

失敗すると、メールとWindowsの通知が届きます。詳しくは `logs/aadd.log` を見てください。

## 準備

Windows、Python 3.11以上、Node.js 22以上、Git、Chrome、Claude Code と、Claudeの有料プランが必要です。

```powershell
python -m venv venv
venv\Scripts\pip install -r requirements.txt
copy .env.example .env
claude setup-token
```

表示されたトークンを `.env` の `CLAUDE_CODE_OAUTH_TOKEN` に書きます。1年で切れるので、切れたら作り直してください。メールを受け取る場合は、同じファイルに `GMAIL_ADDRESS` と `GMAIL_APP_PASSWORD` も書きます。契約の利用枠で動き、APIの料金はかかりません。

## 使い方

```powershell
# 今日の1本を作って公開する。途中で止まっていれば続きから
venv\Scripts\python src\main.py

# 公開せずに、検査に合格するところまで。先の日付も用意できる
venv\Scripts\python src\main.py --no-publish --date 2027-01-01

# 毎日5時に実行する（11時と17時は、失敗していたときの再挑戦）
.\scripts\setup_task_scheduler.ps1

# 開始日を決めて登録する
.\scripts\setup_task_scheduler.ps1 -StartDate 2027-01-01

# 止める
Disable-ScheduledTask -TaskName AADD-DailyRun
```

制作中のものは `work/YYYY-MM-DD/` にあります。公開済みのものも含めて14日で消えます。

2025年12月〜2026年1月のアプリは、以前のAPI方式で作ったものです。`docs/ja` と `docs/en` にそのまま残しています。
