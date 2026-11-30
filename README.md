# Cosplay Control Studio

Wong Sarina（香港）嘅個人角色工作室。用「微睡みの天使」低飽和色票，管理角色籌備、Colour Con 美瞳到期、假髮整毛同 Instagram 內容。畫面以繁體中文（香港）為主，資料欄位可以係任何語言。日期一律按 `Asia/Hong_Kong`。

未填 Supabase 連線時，所有資料只放喺瀏覽器 `localStorage`，可以即刻預覽。填上 URL 同 anon key 並登入之後，iPhone、iPad 同電腦會經 Supabase 即時同步。程式冇內置示範角色，亦唔會把專案 URL 或 key 寫死。

## 功能

1. **總覽儀表板**：年度 IG 目標（預設 80 篇，年份同目標可改）、Colour Con 到期卡（30 日內用 `#d2c296`，已過期用淡紅）、本月整毛優先、即將出角。
2. **角色管理中心**：靈感池、籌備中、已出待出片、已完結。另有可搜尋嘅角色名單，按呢四個狀態分組，組內再按名稱同版本排列；撳名稱就打開該角色完整卡片。篩選 Female / Male、尚欠購物、尚欠手作/整毛、雙人合作 with frd。每張卡有角色名、作品、版本（私服 / 古風 / 性轉或自訂）、預計月份、場地、購物清單（服裝 / 假髮 / 鞋 / 襪 / 道具）、手作／整毛清單、出片清單（同一角色可以有多個造型，例如同行任務、y2k）、自動籌備完成度，以及連結嘅 IG 素材。出片清單只係角色卡上嘅核對，唔會計入年度 IG 目標，亦唔會自動改角色狀態。
3. **IG 內容排程**：每則內容可以連結一個角色，亦可以揀「不連結角色」（例如合作相）。狀態係未拍攝、修圖剪輯中、📲 IG Draft、✅ 已發佈。類型標籤係 Pics、Reel、Dance、妝轉、仿拍、Vlog、CP、Day/Night。每張卡有 Caption 文案靈感。未連結角色而狀態為已發佈的帖，仍然計入年度出片目標。
4. **美瞳與假髮管家**：美瞳顏色、佩戴週期、開封日，到期日自動係開封日加週期日數。整毛清單按月排列。
5. **設定**：`SUPABASE_URL`、`SUPABASE_ANON_KEY`、匯出 JSON 備份、匯入 JSON 資料。刪除都要確認。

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
3. 兩個 secret 都可以留空。留空時網站仍然可以本機預覽；用家之後喺設定頁輸入同一組值。

iPhone / iPad Safari：用分享 → 加至主畫面。Manifest 係 `standalone`，有 `apple-touch-icon`、`theme-color`（`#e0decd`）同 `viewport-fit=cover`。版面用 safe-area，避開瀏海同 Home 指示條。

## Supabase 接手

Migration：先 `supabase/migrations/20261128180000_cosplay_control_studio.sql`，再 `supabase/migrations/20261130040000_checklist_publish_items.sql`。已經行過第一份嘅專案，只需再行第二份。第二份只放寬 `checklist_items` 嘅檢查，加入 `list_type = publish`。

喺 SQL Editor 整份執行，或者用 Supabase CLI `supabase db push`。新表要有明確 `GRANT` 先至會經 Data API 見到。

Auth：

1. Authentication → Providers → 開啟 Email。
2. Authentication → URL configuration：
   - Site URL：`https://sawong-tech.github.io/Cosplay-Tracker/`
   - Redirect URLs 同時加上 `http://localhost:5173/Cosplay-Tracker/` 同上面嘅 Pages 網址。
3. 如果開咗 Confirm email，註冊後要先撳信入面嘅連結，先會有 session。本機模式唔使用 Auth。

Realtime：migration 會把七張表加進 `supabase_realtime`，並設 `replica identity full`，等刪除事件都帶到 `user_id`。

Storage：私人 bucket `ig-assets`，上限 5 MB，MIME 係 jpeg / png / webp / gif。上傳路徑係 `{auth.uid()}/{assetId}.jpg`。畫面用一小時有效嘅 signed URL 顯示。本機模式唔經 Storage，圖片會壓成 JPEG data URL，太大就會要求改用連結或雲端。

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
| `expected_month` | text | `YYYY-MM`，可空 |
| `venue` | text | 場地 |
| `is_collab` | boolean | 雙人合作 with frd |

索引：`(user_id, status)`。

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
| `status` | text | `unshot` `editing` `draft` `published` |
| `content_types` | text[] | `pics` `reel` `dance` `makeup` `recreate` `vlog` `cp` `daynight` |
| `caption` | text | 文案靈感 |
| `published_on` | date | 計入年度目標嘅日期。狀態變成已發佈而又未填日時，程式用香港今日 |

年度目標計 `status = published`，而且 `published_on`（冇就用 `created_at` 嘅香港日期）屬於所選年份。未儲存目標時畫面顯示 80，唔會自動插入一列。

### `ig_assets`

| 欄位 | 型別 | 說明 |
| --- | --- | --- |
| `character_id` | uuid | 刪角色時 set null |
| `ig_post_id` | uuid | 刪內容時 cascade |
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

今日（香港）晚過到期日先算已過期。到期日當日，以及未來 30 日內（含第 30 日），用金色提醒。

索引：`(user_id, expiry_on)`。

### `appearances`

| 欄位 | 型別 | 說明 |
| --- | --- | --- |
| `character_id` | uuid | 可空。刪角色時 set null |
| `title` | text | 出角名稱 |
| `event_date` | date | 日期 |
| `venue` | text | 場地 |
| `notes` | text | 備註 |

索引：`(user_id, event_date)`。`event_date >= 今日` 係即將出角。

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
  "version": 1,
  "exportedAt": "2026-11-28T00:00:00.000Z",
  "data": {
    "characters": [],
    "checklistItems": [],
    "igPosts": [],
    "igAssets": [],
    "lenses": [],
    "appearances": [],
    "goals": []
  }
}
```

欄位用 camelCase，同程式入面嘅型別一致。合併匯入以 `id` 為準，`updatedAt` 較新嘅覆蓋舊嘅。取代全部會先清走雲端上呢個使用者嘅列，再寫入檔案。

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

英文鍵 `name`、`series`、`version`、`gender`、`status`、`expectedMonth`、`venue`、`isCollab`、`shopping`、`handmade` 同樣接受。未寫狀態時當作靈感池。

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
| `src/lib/mappers.ts` | camelCase 同資料庫欄位對照 |
| `src/lib/remote.ts` | Supabase 讀寫同訂閱 |
| `public/` | 圖示、manifest 用嘅 PNG、GitHub Pages `404.html` |
| `supabase/migrations` | 資料表、索引、RLS、Storage policy |

PWA 用 `vite-plugin-pwa`。Service worker 嘅 navigation fallback 係 `/Cosplay-Tracker/index.html`。

## English

Cosplay Control Studio is a personal installable PWA for characters, coloured-contact expiry, wig styling, and Instagram planning. Instagram posts can stay unlinked from a character and still count toward the yearly goal once published. The character page includes a searchable name directory, grouped by status, that opens the full card. Each character card has a 出片 checklist; checking those items does not change the yearly Instagram goal. Leave the Supabase fields empty to use `localStorage`. Fill `SUPABASE_URL` and `SUPABASE_ANON_KEY` in Settings, or provide `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` at build time, to sync through Supabase Auth, RLS, and Realtime. GitHub Pages must use **GitHub Actions** as the Pages source. The documented project URL is `https://tpiemquksgwqylfcrpgp.supabase.co`; the running app reads the URL and anon key only from Settings or Vite env vars.
