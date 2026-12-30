# Cosplay Control Studio

Wong Sarina（香港）嘅個人角色工作室。用「微睡みの天使」低飽和色票，管理角色籌備、Colour Con 美瞳到期、假髮整毛同 Instagram 內容。畫面以繁體中文（香港）為主，資料欄位可以係任何語言。日期一律按 `Asia/Hong_Kong`。

未填 Supabase 連線時，所有資料只放喺瀏覽器 `localStorage`，可以即刻預覽。填上 URL 同 anon key 並登入之後，iPhone、iPad 同電腦會經 Supabase 即時同步。程式冇內置示範角色，亦唔會把專案 URL 或 key 寫死。

## 功能

1. **總覽儀表板**：年度 IG 目標（預設 80 篇，年份同目標可改）、Colour Con 到期卡（30 日內用 `#d2c296`，已過期用淡紅）、本月整毛優先、即將出角。即將出角只顯示角色名（有版本就一齊顯示）同倒數（還有 N 日／今日）。日期來自角色卡嘅年份、月份同日子；只有三樣都齊、而且係香港今日或之後，先會出現。過去嘅日子唔會留喺度。唔使再撳新增。
2. **角色管理中心**：靈感池、籌備中、已出待出片、已完結，狀態列最前另有「全部 All」。揀全部就一次過睇四個狀態，每個狀態仍然係自己一張清單，由最近嘅年份月份排起。上方可以按年份切換卡片同名單，亦有「全部」同「待定」。角色名單跟住目前揀嘅狀態（包括全部）、年份，以及 Female / Male、尚欠購物、尚欠手作/整毛、雙人合作 with frd；搜尋只喺呢批已經篩選嘅名稱入面找。揀全部時，名單按同樣嘅狀態次序分組。名單同下面嘅卡片一樣，由最近嘅年份同月份排起，同年同月先按名稱同版本，待定放喺有日期嘅後面。撳名稱就打開該角色完整卡片。每張卡有角色名、作品、版本（私服 / 古風 / 性轉或自訂）、年份、月份、可選日子、場地、購物清單（服裝 / 假髮 / 鞋 / 襪 / 道具）、手作／整毛清單、出片清單（同一角色可以有多個造型，例如同行任務、y2k）、參考相片、一條 Google Drive 連結、自動籌備完成度。年份同月份可以先填，日子留空。日子用文字輸入（唔用會喺 Safari 變回純文字嘅日期控制），儲存時會核對呢個月有幾多日，例如 2 月冇 31 日；錯就顯示中文，唔會露出資料庫 constraint。清除日子會返到年份加月份，或者待定，唔會清走年份同月份。有齊年月日先會自動出現喺即將出角；清走日子就會離開嗰度。參考相片同 Drive 連結只放喺角色卡。雲端相片放私人 Storage bucket `character-photos`；本機模式會壓成 JPEG data URL。Drive 欄只接受貼上嘅 `https://drive.google.com` 或 `https://docs.google.com` 連結，唔會呼叫 Drive API。卡片上嘅年份選項保留「待定」，並由 2024（如果現有卡片有更早嘅年份，就由嗰一年開始）生成到香港今年之後四年，再加任何已經儲存在卡片上、喺呢段範圍以外嘅年份。舊資料嘅預計月份如果係 `2026-07`，年份同月份都用呢個做預設，唔會合併現有卡片。卡片喺每個狀態分頁入面都由最近嘅年份月份排起。出片清單只係角色卡上嘅核對，唔會計入年度 IG 目標，亦唔會自動改角色狀態，亦唔會新增 post。
3. **出 post 清單**：清單每一行顯示標題、出 cos 日期同色水剔。日期用角色卡嘅年份月份，有日子就寫成 2026年12月15日，寫法同角色名單一樣；只有年份就係「2026年 · 未定期份」，待定就顯示待定。有日子嘅卡會用完整日期排序（仍然由新到舊）。綠色表示已經出 post，灰色表示未出。全部／未出／已出篩選之後，清單跟呢個出 cos 日期由新到舊排，同一個年月先按標題。未連結角色、又已經出 post、而且有發佈日期嘅，先顯示同跟發佈日期；其餘未有日期嘅放喺有日期嘅後面。連結住待定角色嘅 post 都當未有日期，唔會改用發佈日期。新增 post 時可以填標題，並揀一張已出待出片嘅角色卡連結；選項用角色名同版本，同年同名但版本唔同嘅卡會分開顯示。靈感池、籌備中同已完結唔會出現喺呢張清單。可以不連結，用來放合作相。撳一行先打開詳情，可以改標題、改連結角色（同樣只列出已出待出片，亦可以不連結）、類型標籤（Pics、Reel、Dance、妝轉、仿拍、Vlog、CP、Day/Night），已出 post 亦可以改發佈日期。如果呢則 post 已經連結住一張而家唔係已出待出片嘅卡，詳情仍然顯示嗰張卡做目前選擇，唔會自動拆走連結，亦唔會列出其他非已出待出片角色。清單上的剔可以直接標成已出或未出；新標成已出而又未有日期時，用香港今日。舊資料入面嘅未拍攝、修圖剪輯中、📲 IG Draft 都會顯示做灰色未出，儲存值唔會自動改寫。未連結角色而狀態為已發佈的帖，仍然計入年度出片目標。角色卡上嘅出片清單仍然只係核對，唔會計入目標，亦唔會新增 post 或改角色狀態。Caption 同 IG 素材唔再出現喺畫面，但舊備份同資料庫入面嘅文案、素材仍然保留，匯入都接受。
4. **美瞳與假髮管家**：美瞳顏色、佩戴週期、開封日，到期日自動係開封日加週期日數。每對可以貼多張訂購／產品相片，標記狀況（正常 / 護理液不足 / 已乾涸 / 已棄用），撳「已檢查」就由今日重新計 14 日。整毛清單按月排列。
5. **提醒**：打開 App 就會見到 Colour Con 30 日內或已過期、7 日內出角、本月未完成整毛，以及超過 14 日未檢查嘅美瞳。設定可以逐項開關。iPhone / iPad 要加入主畫面並允許通知，背景推送先會喺未打開 App 時送到。
6. **設定**：`SUPABASE_URL`、`SUPABASE_ANON_KEY`、提醒開關、通知權限同測試、匯出 JSON 備份、匯入 JSON 資料。刪除都要確認。

手機係單欄卡片加底欄；iPad 及以上係側欄加兩欄卡片。清單唔會用會截斷文字嘅闊表格。

## 安裝同本機預覽

需要 Node.js 22。

```bash
npm install
npm run dev
```

打開 [http://localhost:5173/Cosplay-Tracker/](http://localhost:5173/Cosplay-Tracker/)。唔使建立 `.env`。設定頁兩邊留空就係本機模式。

```bash
npm test
npm run build
npm run preview
```

預覽位址係 [http://127.0.0.1:4173/Cosplay-Tracker/](http://127.0.0.1:4173/Cosplay-Tracker/)。

## 環境變數

只提交 `.env.example`。唔好提交 `.env` 或真實 key。

| 變數 | 何時需要 | 說明 |
| --- | --- | --- |
| `VITE_SUPABASE_URL` | 可選 | 專案 API URL，例如 `https://<ref>.supabase.co` |
| `VITE_SUPABASE_ANON_KEY` | 可選 | publishable / anon key。唔好用 service role |
| `VITE_VAPID_PUBLIC_KEY` | 可選 | Web Push 公開金鑰。登入後 App 會優先向 `send-reminders` 讀取，呢個只係後備。唔好放 private key |

程式揀連線嘅次序：

1. 如果呢部瀏覽器儲存過設定（鍵名 `ccs-settings-v1`），用嗰組值，包括兩邊都空白（即強制本機模式）。
2. 否則用上面兩個 Vite 變數。
3. 有效 URL 同 key 都係空，就用 `localStorage`，唔會要求登入。
4. 兩個都有值，就用 Supabase Auth。登入之後先讀寫自己嘅列，並訂閱 Realtime。

設定頁儲存嘅 key 只留喺該瀏覽器，匯出 JSON 唔會包含 key。

現有專案（只供文件，程式唔會寫死）：

- Project ref：`tpiemquksgwqylfcrpgp`
- API URL：`https://tpiemquksgwqylfcrpgp.supabase.co`

Anon key 要喺 Supabase Dashboard → Project Settings → API 複製，然後放入設定頁，或者放入 GitHub Actions secret。

## GitHub Pages

網站：<https://sawong-tech.github.io/Cosplay-Tracker/>

Vite `base` 係 `/Cosplay-Tracker/`。部署檔係 `.github/workflows/pages.yml`，推上 `main` 或者手動跑 workflow 就會 build 同 deploy。

倉庫設定：

1. Settings → Pages → Build and deployment → Source 揀 **GitHub Actions**。
2. 如要喺 build 時帶入連線，到 Settings → Secrets and variables → Actions 新增：
   - `VITE_SUPABASE_URL`
   - `VITE_SUPABASE_ANON_KEY`
   - `VITE_VAPID_PUBLIC_KEY`（可選，只係公開金鑰）
3. 三個 secret 都可以留空。留空時網站仍然可以本機預覽；用家之後喺設定頁輸入同一組值。VAPID 公開金鑰亦可以喺登入後由 Edge Function 提供。

iPhone / iPad Safari：用分享 → 加至主畫面。Manifest 係 `standalone`，有 `apple-touch-icon`、`theme-color`（`#e0decd`）同 `viewport-fit=cover`。版面用 safe-area，避開瀏海同 Home 指示條。

## Supabase 接手

Migration 順序：

1. `supabase/migrations/20261128180000_cosplay_control_studio.sql`
2. `supabase/migrations/20261130040000_checklist_publish_items.sql`（只放寬 `checklist_items`，加入 `list_type = publish`）
3. `supabase/migrations/20261201120000_lens_photos_and_reminders.sql`（美瞳相片、狀況、提醒設定、推送訂閱）
4. `supabase/migrations/20261206120000_character_plan_year.sql`（角色卡年份 `plan_year`。未套用之前，雲端儲存角色會失敗；本機模式唔使。呢份 migration 唔會改寫現有列。）
5. `supabase/migrations/20261206200000_character_day_drive_photos.sql`（可選日子 `plan_day`、Google Drive 連結 `drive_url`、參考相片表 `character_photos`、私人 bucket `character-photos`。未套用之前，雲端儲存角色或相片會失敗；本機模式唔使。唔會為現有卡補日子。）
6. `supabase/migrations/20261224100000_push_runtime.sql`（伺服器專用 `push_runtime`：資料庫產生每日排程權杖。VAPID 金鑰由 `send-reminders` 喺缺少 Edge Function secrets 時建立一次。瀏覽器、`anon`、`authenticated` 都讀唔到呢張表。）

已經行過前面嘅專案，只需再行未行過嘅檔。唔好改寫舊檔。

喺 SQL Editor 整份執行，或者用 Supabase CLI `supabase db push`。新表要有明確 `GRANT` 先至會經 Data API 見到。

Auth：

1. Authentication → Providers → 開啟 Email。
2. Authentication → URL configuration：
   - Site URL：`https://sawong-tech.github.io/Cosplay-Tracker/`
   - Redirect URLs 同時加上 `http://localhost:5173/Cosplay-Tracker/` 同上面嘅 Pages 網址。
3. 如果開咗 Confirm email，註冊後要先撳信入面嘅連結，先會有 session。本機模式唔使用 Auth。

Realtime：migration 會把業務表加進 `supabase_realtime`，並設 `replica identity full`，等刪除事件都帶到 `user_id`。美瞳相片同提醒設定都有。推送訂閱同 notification log 唔經 Realtime。

Storage：私人 bucket `ig-assets`、`lens-photos` 同 `character-photos`，上限都係 5 MB，MIME 係 jpeg / png / webp / gif。上傳路徑係 `{auth.uid()}/{id}.jpg`。畫面用一小時有效嘅 signed URL 顯示。本機模式唔經 Storage，圖片會壓成 JPEG data URL，太大就會要求改用連結或雲端。`lens-photos` 同 `character-photos` 只可以讀寫自己資料夾入面嘅檔。角色參考相片用 `character-photos`，唔會放到出 post 清單。

RLS：每張表 `enable row level security`。`authenticated` 只可以 `select` / `insert` / `update` / `delete` `user_id = (select auth.uid())` 嘅列。`UPDATE` 有 `USING` 同 `WITH CHECK`，避免改走 `user_id`。`anon` 冇權限。`service_role` 有表權限，但仍然 bypass RLS，只可以用喺伺服器，唔好放進網頁。

冇開 `FORCE ROW LEVEL SECURITY`，係為咗專案擁有人仍然可以用 Table Editor 查看資料。Data API 嘅 `anon` / `authenticated` 唔可以繞過 RLS。

## 資料表

所有業務表都有 `id uuid`、`user_id uuid`（預設 `auth.uid()`，刪除帳號時 cascade）、`created_at`、`updated_at`。`updated_at` 由 `public.touch_updated_at()` 喺更新時寫入。

### `characters`

| 欄位 | 型別 | 說明 |
| --- | --- | --- |
| `name` | text | 角色名，1–200 字 |
| `series` | text | 作品 |
| `version` | text | 私服 / 古風 / 性轉或自訂 |
| `gender` | text | `female` 或 `male` |
| `status` | text | `wishlist` 靈感池、`preparing` 籌備中、`cosplayed` 已出待出片、`archived` 已完結 |
| `expected_month` | text | `YYYY-MM`，可空。月份仍然獨立，唔會因為揀年份而清走 |
| `plan_year` | text | 可空。`YYYY`（2000–2100）係卡片上揀嘅年份。`null` 代表未儲存：程式用 `expected_month` 嘅年份做預設，月份都空就顯示待定。空字串代表用家明確揀咗待定，即使月份已經有年份都唔會再推斷。要套用 `20261206120000_character_plan_year.sql` 之後，雲端先可以寫呢欄 |
| `plan_day` | smallint | 可空。1–31，而且必須係該年該月真正存在嘅日子。`null` 代表未定日子。唔會為舊卡補日子。要套用 `20261206200000_character_day_drive_photos.sql` 之後，雲端先可以寫呢欄 |
| `drive_url` | text | 空字串，或者一條 `https://drive.google.com/...`／`https://docs.google.com/...`。唔係 Drive API |
| `venue` | text | 場地 |
| `is_collab` | boolean | 雙人合作 with frd |

索引：`(user_id, status)`。

### `character_photos`

角色卡嘅參考／訂單相片。刪角色時 cascade。

| 欄位 | 型別 | 說明 |
| --- | --- | --- |
| `character_id` | uuid | 所屬角色 |
| `label` | text | 備註，可以空 |
| `url` | text | 外鏈或本機 data URL |
| `storage_path` | text | `character-photos` 路徑。`url` 同 `storage_path` 至少一個有值 |

索引：`(character_id)`，以及 `(user_id, character_id)`。

### `checklist_items`

購物、手作／整毛，同出片清單共用一張表。

| 欄位 | 型別 | 說明 |
| --- | --- | --- |
| `character_id` | uuid | 購物同出片必須有角色。整毛可以空，代表未連結角色。刪角色時 cascade |
| `list_type` | text | `shopping`、`handmade` 或 `publish` |
| `category` | text | 購物：`costume` `wig` `shoes` `socks` `props`。手作：`craft` 或 `wig`。出片固定係 `look`，畫面只顯示名稱 |
| `label` | text | 項目名稱。出片可以寫造型，例如同行任務、y2k |
| `done` | boolean | 已完成。剔出片清單唔會計入年度 IG 目標 |
| `schedule_month` | text | 只有整毛先可以有，格式 `YYYY-MM`。購物同出片必須係 null |
| `priority` | integer | 1 高、2 中、3 低。出片固定係 2，畫面唔顯示 |
| `sort_order` | integer | 卡片入面嘅次序 |

籌備完成度 = 該角色購物加手作已完成數量 ÷ 總數，四捨五入。出片清單唔計入完成度。兩張籌備清單都空就顯示「尚未加入清單」，唔當 0%。「尚欠購物／尚欠手作」係指仲有未剔嘅項目。

本月整毛優先，同美瞳頁嘅月份板，都係 `list_type = handmade` 而且 `category = wig`。出片清單唔會出現喺整毛月曆。

索引：`(user_id, character_id)`，以及有月份嘅 `(user_id, schedule_month)`。

### `ig_posts`

| 欄位 | 型別 | 說明 |
| --- | --- | --- |
| `character_id` | uuid | 可空。刪角色時 set null，內容保留 |
| `title` | text | 標題 |
| `status` | text | 資料庫仍然係 `unshot` `editing` `draft` `published`。畫面只顯示未發佈／✅ 已發佈：`published` 先係已發佈，其餘三個都當未發佈。新 post 未發佈時寫 `unshot`。由已發佈改回未發佈亦寫 `unshot`。已有嘅 `editing` 同 `draft` 會原樣留低，直到用家自己改狀態 |
| `content_types` | text[] | `pics` `reel` `dance` `makeup` `recreate` `vlog` `cp` `daynight` |
| `caption` | text | 舊文案。畫面不再顯示，亦不再要求填寫。編輯 post 唔會清走呢欄 |
| `published_on` | date | 計入年度目標嘅日期。狀態變成已發佈而又未填日時，程式用香港今日 |

年度目標計 `status = published`，而且 `published_on`（冇就用 `created_at` 嘅香港日期）屬於所選年份。未發佈（包括舊嘅 `unshot`、`editing`、`draft`）唔計。未儲存目標時畫面顯示 80，唔會自動插入一列。出 post 清單同角色卡嘅出片清單冇連動。

呢次簡化唔使改 `ig_posts` schema。

### `ig_assets`

畫面已經唔再顯示 IG 素材，亦唔可以喺角色卡或出 post 清單新增。表同舊列保留。匯入舊備份仍然接受。刪除一則 post 時，連結住嗰則嘅素材紀錄仍然會一併刪除。

| 欄位 | 型別 | 說明 |
| --- | --- | --- |
| `character_id` | uuid | 刪角色時 set null |
| `ig_post_id` | uuid | 刪 post 時 cascade |
| `label` | text | 備註 |
| `url` | text | 外鏈或本機 data URL |
| `storage_path` | text | Storage 路徑。`url` 同 `storage_path` 至少一個有值 |

### `lenses`

| 欄位 | 型別 | 說明 |
| --- | --- | --- |
| `colour` | text | 顏色，可以連品牌一齊寫 |
| `cycle_days` | integer | 1–3650。預設按鈕：日拋 1、雙週 14、月拋 30、季拋 90、半年 180、年拋 365 |
| `opened_on` | date | 可空，代表未開封 |
| `expiry_on` | date | generated：`opened_on + cycle_days`。程式本地亦用同一條式，所以本機同雲端一致 |
| `notes` | text | 備註 |
| `condition` | text | `ok` 正常、`low_solution` 護理液不足、`dried` 已乾涸、`retired` 已棄用。預設 `ok` |
| `last_checked_on` | date | 可空。撳「已檢查」就寫入香港今日。空就由 `created_at` 嘅香港日期起計 14 日 |

今日（香港）晚過到期日先算已過期。到期日當日，以及未來 30 日內（含第 30 日），用金色提醒。已乾涸或已棄用唔會再推送到期同檢查提醒，卡片仍然留低。

索引：`(user_id, expiry_on)`。

### `lens_photos`

| 欄位 | 型別 | 說明 |
| --- | --- | --- |
| `lens_id` | uuid | 刪美瞳時 cascade |
| `label` | text | 備註，例如訂單 |
| `url` | text | 外鏈或本機 data URL |
| `storage_path` | text | `lens-photos` 路徑。`url` 同 `storage_path` 至少一個有值 |

索引：`(lens_id)`，以及 `(user_id, lens_id)`。

### `reminder_settings`

每個使用者一列。冇呢列就當四項提醒都開。

| 欄位 | 型別 | 說明 |
| --- | --- | --- |
| `user_id` | uuid | 主鍵 |
| `lens_expiry` | boolean | Colour Con 30 日同過期 |
| `appearance` | boolean | 出角前 7 日、前 1 日 |
| `wig` | boolean | 本月未完成整毛 |
| `lens_check` | boolean | 每 14 日檢查護理液同乾濕 |

### `push_subscriptions`

一部已安裝嘅 PWA、一個 push endpoint 一列。`endpoint` 必須係 `https://`。RLS 只准讀寫自己嘅列。

### `notification_log`

背景推送嘅去重鍵。只授予 `service_role`，瀏覽器讀唔到。同一個 `user_id` + `dedupe_key` 只會送一次。例如 `lens-soon:{id}:{expiry}`、`lens-expired:{id}:{expiry}`、`appearance-week:{id}:{date}`、`appearance-day:{id}:{date}`、`wig-start:{YYYY-MM}`、`wig-mid:{YYYY-MM}`、`lens-check:{id}:{anchor}`。

### `push_runtime`

單列伺服器資料。`cron_token` 由 migration 喺資料庫入面產生。`vapid_public_key` 同 `vapid_private_key` 可以留空，等 `send-reminders` 第一次需要時先建立。只授予 `service_role`，冇 `anon` / `authenticated` policy。唔好 `SELECT` 呢張表再把結果貼出嚟。

### `appearances`

| 欄位 | 型別 | 說明 |
| --- | --- | --- |
| `character_id` | uuid | 可空。刪角色時 set null |
| `title` | text | 出角名稱 |
| `event_date` | date | 日期 |
| `venue` | text | 場地 |
| `notes` | text | 備註 |

索引：`(user_id, event_date)`。即將出角已經唔再讀呢張表，改由角色卡嘅完整日期計算。舊列會保留，唔會自動刪。如果一列嘅角色同日期，同角色卡嘅完整日期一樣，畫面唔再顯示，避免同一個出角出現兩次。其餘手動列（未連結、日期唔同，或者角色卡未有完整日子）會收喺儀表板「舊出角紀錄」，可以刪除，但唔可以再靠呢度新增上即將出角。出角提醒亦唔再讀呢張表。

### `goals`

| 欄位 | 型別 | 說明 |
| --- | --- | --- |
| `year` | integer | 2000–2100 |
| `ig_target` | integer | 1–999，預設 80 |

唯一鍵：`(user_id, year)`。

## JSON 備份

匯出格式：

```json
{
  "app": "cosplay-control-studio",
  "version": 2,
  "exportedAt": "2026-11-28T00:00:00.000Z",
  "data": {
    "characters": [],
    "checklistItems": [],
    "igPosts": [],
    "igAssets": [],
    "lenses": [],
    "lensPhotos": [],
    "characterPhotos": [],
    "appearances": [],
    "goals": []
  }
}
```

欄位用 camelCase，同程式入面嘅型別一致。第 2 版可以有 `reminderPrefs`、`lensPhotos`、`characterPhotos`。舊第 1 版冇呢啲欄都讀得，美瞳狀況會當 `ok`、未檢查。角色可以有 `planYear`、`planDay` 同 `driveUrl`。舊備份冇 `planYear` 時，用 `expectedMonth` 嘅年份（例如 `2026-07` → `2026`）；月份都空就當待定。`planYear` 係空字串代表明確待定，唔會再由月份推斷。冇 `planDay` 就當未定日子，唔會估一天。`planDay` 如果同月份唔夾（例如 2 月 31 日），匯入會拒絕並顯示中文。`driveUrl` 空或者係 Drive／Docs 嘅 https 連結。`igPosts.caption` 同 `igAssets` 仍然讀寫，畫面只係唔再顯示。合併匯入以 `id` 為準，`updatedAt` 較新嘅覆蓋舊嘅。取代全部會先清走雲端上呢個使用者嘅列，再寫入檔案。沒有對應美瞳或角色嘅相片會丟棄。

亦可以直接匯入角色陣列，方便一次過帶入現有清單。冇 UUID 嘅 id 會改寫成新 id，清單會跟住角色。

```json
[
  {
    "角色": "胡桃",
    "作品": "原神",
    "版本": "古風",
    "性別": "女",
    "狀態": "籌備中",
    "預計月份": "2026-08",
    "場地": "Comiket",
    "雙人": "是",
    "shopping": ["服裝: 外套", "假髮", { "category": "鞋", "label": "木屐", "done": true }],
    "handmade": [{ "label": "染色", "category": "整毛", "month": "2026-07", "priority": 1 }]
  }
]
```

英文鍵 `name`、`series`、`version`、`gender`、`status`、`expectedMonth`、`planYear`、`planDay`、`driveUrl`、`venue`、`isCollab`、`shopping`、`handmade`、`photos` 同樣接受。中文鍵 `年份`、`日子`、`相片` 亦可以。未寫狀態時當作靈感池。未寫年份時，用預計月份嘅年份做預設。未寫日子就留空。

本機鍵名：

- `ccs-data-v1`：工作室資料
- `ccs-settings-v1`：URL 同 anon key
- Supabase JS 自己嘅 session 鍵（`sb-…-auth-token`）

由本機改去雲端之後，舊嘅本機資料唔會自動刪。登入後如果本機有資料，設定頁可以「上傳本機資料到雲端」（合併）。

## 程式結構

| 路徑 | 作用 |
| --- | --- |
| `src/views` | 四個主頁同設定 |
| `src/context/StudioContext.tsx` | 本機／雲端讀寫、Auth、Realtime、匯入匯出 |
| `src/lib/backup.ts` | JSON 解析同合併 |
| `src/lib/domain.ts` | 完成度、篩選、目標、刪除時嘅連動 |
| `src/lib/dates.ts` | 香港日期同美瞳到期 |
| `src/lib/reminders.ts` | 打開 App 同背景推送共用嘅提醒規則 |
| `src/lib/mappers.ts` | camelCase 同資料庫欄位對照 |
| `src/lib/remote.ts` | Supabase 讀寫同訂閱 |
| `public/sw-push.js` | Service worker 嘅 push 同撳通知 |
| `public/` | 圖示、manifest 用嘅 PNG、GitHub Pages `404.html` |
| `supabase/migrations` | 資料表、索引、RLS、Storage policy |
| `supabase/functions/send-reminders` | 每日背景推送 |
| `supabase/schedule-reminders.sql` | 開啟 `pg_cron` / `pg_net` 並排程每日推送 |

PWA 用 `vite-plugin-pwa`。Service worker 嘅 navigation fallback 係 `/Cosplay-Tracker/index.html`，並用 `importScripts` 載入 `sw-push.js`。撳通知會打開 `/Cosplay-Tracker/?open=gear`（美瞳）、`open=dashboard&focus=appearance`（出角）或 `open=gear&focus=wig`（整毛）。

## 提醒同背景推送

打開 App 時嘅提醒唔使伺服器，本機同雲端都有。規則（日期一律 `Asia/Hong_Kong`）：

- Colour Con：進入現有 30 日金色窗口通知一次，過期再通知一次。已乾涸、已棄用唔送。
- 出角：跟角色卡嘅完整日期（年份、月份、日子都有，而且係今日或之後）。前 7 日一次（如果排程遲咗，2 至 6 日仍然補送呢一次），前 1 日再送一次。App 裡面 0 至 7 日都會見到。只有年份、月份，或者待定，唔會提醒。舊嘅手動出角紀錄唔再用來提醒。
- 整毛：今個月仲有未完成嘅整毛，App 打開就顯示。背景推送只喺每月 1–3 日同 15–17 日各送一次。
- 狀況檢查：由 `last_checked_on` 起計，未檢查就由加入嗰日嘅香港日期起計，滿 14 日提醒。撳「已檢查」寫入今日並重新計時。超過 3 對會合併做一則推送。

iPhone / iPad（iOS 16.4+）要先「分享 → 加入主畫面」，再由主畫面開啟，先可以允許通知。Safari 分頁收唔到背景推送。

背景推送仲要：

1. 設定頁已儲存 Supabase URL 同 anon / publishable key，並且已登入。唔好用 secret / service role。
2. 套用上面第三份同第六份 migration。第六份會建立 `push_runtime`，並喺資料庫入面產生 `cron_token`。唔好將呢個權杖、VAPID private key、secret key 或 service role key 寫入 repo、SQL 結果、聊天或瀏覽器。
3. 部署函式。`supabase/config.toml` 已將 `verify_jwt` 關掉，因為每日工作用資料庫產生嘅排程權杖，而唔係 user JWT。函式自己會拒絕 anon key。平台會注入 `SUPABASE_URL`、`SUPABASE_ANON_KEY`、`SUPABASE_SERVICE_ROLE_KEY` 同 `SUPABASE_SECRET_KEYS`，唔使自己再貼一份。函式用 service role / secret key 先可以讀所有使用者嘅訂閱同 `push_runtime`；瀏覽器只會用 anon key。

如果 Dashboard 已經有 `VAPID_PUBLIC_KEY`、`VAPID_PRIVATE_KEY`、`VAPID_SUBJECT`，函式會繼續用嗰組。如果冇，函式會建立一次 VAPID 金鑰，寫入 `push_runtime`。之後登入就可以讀公開金鑰。唔使再喺 Edge Function Secrets 手動貼 VAPID。

```bash
supabase login
supabase link --project-ref tpiemquksgwqylfcrpgp
supabase functions deploy send-reminders --project-ref tpiemquksgwqylfcrpgp
```

冇 CLI 登入時，用可以部署 Edge Function 嘅工具上傳 `send-reminders`，並保持 `verify_jwt = false`。函式而家會由 `src/lib` 讀提醒規則，部署時要一併帶上佢 import 到嘅檔。如果部署工具唔識無副檔名嘅相對 import，就要把 `./constants` 寫成 `./constants.ts` 呢類路徑。

4. 用 SQL 開啟 `pg_cron`、`pg_net`，並排程每日工作。完整語句喺 `supabase/schedule-reminders.sql`。排程讀 `push_runtime.cron_token`，唔使貼專案 secret key。每日 00:00 UTC（香港時間 08:00）。

```sql
create extension if not exists pg_cron with schema pg_catalog;
create extension if not exists pg_net with schema extensions;

select cron.schedule(
  'cosplay-control-studio-reminders',
  '0 0 * * *',
  $$
  select net.http_post(
    url := 'https://tpiemquksgwqylfcrpgp.supabase.co/functions/v1/send-reminders',
    headers := jsonb_build_object(
      'Content-Type', 'application/json',
      'x-ccs-cron-token', (select cron_token from public.push_runtime where id = 'default')
    ),
    body := '{"action":"run"}'::jsonb,
    timeout_milliseconds := 120000
  ) as request_id;
  $$
);
```

`pg_net` 送出前會把權杖留喺 `net.http_request_queue`。任何可以登入資料庫嘅角色都睇到，所以呢個排程只可以喺你自己嘅專案用。

5. 喺 iPhone 主畫面打開 App → 設定 → 允許通知並登記 → 傳送測試通知。測試會先喺呢部裝置顯示一則，如果已經登記，再請伺服器送一次背景推送。

登入後設定頁會向函式讀 VAPID 公開金鑰。函式未部署之前，可以將**公開**金鑰貼喺設定頁，先完成訂閱。Private key 永遠唔好貼落瀏覽器。

## English

Cosplay Control Studio is a personal installable PWA for characters, coloured-contact expiry, wig styling, reminders, and a simple Instagram post list. Opening the app shows Colour Con expiry, upcoming appearances, unfinished wig work, and a 14-day solution check. Background Web Push needs the PWA on the iOS Home Screen, notification permission, a logged-in Supabase session, the `send-reminders` Edge Function, and the daily `pg_cron` schedule documented above. If VAPID Edge Function secrets are missing, `send-reminders` creates the key pair once and stores it in `push_runtime`, which the browser cannot read. The daily job authenticates with a cron token generated in that table. Do not commit the VAPID private key, the cron token, or the service role key. The post list is only a title and a green or grey tick. Green means published. Tapping a row opens the character, content types, and publish date. Older `unshot`, `editing`, and `draft` rows appear as 未發佈 and still do not count toward the yearly goal. Posts can stay unlinked from a character and still count once published. Captions and IG asset controls are hidden; stored captions and `ig_assets` rows are kept and old backups still import. The character page includes a year switcher (including 全部 and 待定). The searchable name directory follows the active status tab, and a year filter narrows that same list; search only matches names in that subset. The card year menu keeps 待定 and generates options from 2024, or from the earliest year already stored on a card when that is earlier, through four years after the current Hong Kong year, plus any other year already stored on a card. A character with `expectedMonth` `2026-07` and no stored year defaults to year 2026 and month 7. Within each status tab, character cards and the name directory list the newest year and month first; characters with no year (待定) stay visible after the dated ones. Same year and month fall back to name and version. Each character card has a 出片 checklist; checking those items does not create a post, change the yearly Instagram goal, or change the character status. A card can also store an optional day, reference photos, and one pasted Google Drive or Docs https link. The day stays empty until the date is confirmed, and it is validated against the month. Upcoming appearances on the dashboard are name and countdown cards derived from cards that have a year, month, and day on or after today in Asia/Hong_Kong. Past dates, year-only, month-only, and 待定 cards stay off that board. Filling or clearing the day updates the board without a separate add form. Appearance reminders follow those card dates. Older manual appearance rows are kept; rows that do not match a complete card date remain under 舊出角紀錄 and can be deleted, and they no longer drive reminders. The post list still sorts newest first, and a confirmed day is part of that date. Unlinked published posts still fall back to their publish date; a 待定 character stays undated. Apply `20261206120000_character_plan_year.sql` and `20261206200000_character_day_drive_photos.sql` before cloud saves of characters or character photos. The new migration adds `plan_day`, `drive_url`, the `character_photos` table, and the private `character-photos` bucket. It does not backfill days. After applying it, hard-refresh the app. Redeploy `send-reminders` so background push uses the card dates. Do not put a service role key in the app. Leave the Supabase fields empty to use `localStorage`. Fill `SUPABASE_URL` and `SUPABASE_ANON_KEY` in Settings, or provide `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` at build time, to sync through Supabase Auth, RLS, and Realtime. GitHub Pages must use **GitHub Actions** as the Pages source. The documented project URL is `https://tpiemquksgwqylfcrpgp.supabase.co`; the running app reads the URL and anon key only from Settings or Vite env vars.
