# Timing Path Explainer

Đọc báo cáo timing của Vivado, Quartus, Cadence Genus/Tempus và OpenSTA ngay trên trình duyệt: mỗi path được tách ra xem trễ nằm ở đâu, kèm gợi ý cách sửa. Báo cáo không bị gửi đi đâu.

*Reads timing reports from Vivado, Quartus, Cadence Genus/Tempus and OpenSTA in the browser, shows where each path's delay goes and suggests a fix. Nothing is uploaded. [English below](#english).*

![Timing Path Explainer phân tích một báo cáo Vivado có 4 path lỗi](docs/screenshot-light.png)

**Dùng thử:** https://nguyendinhnhatnguyen.github.io/timing-path-explainer/

---

## Truy cập

### Cách 1: Dùng online

Mở https://nguyendinhnhatnguyen.github.io/timing-path-explainer/ trên trình duyệt. Không cần cài gì, không cần đăng nhập.

### Cách 2: Chạy trên máy

Cần Git và một trong hai: Node.js 18 trở lên, hoặc Python 3.

```bash
git clone https://github.com/NguyenDinhNhatNguyen/timing-path-explainer.git
cd timing-path-explainer

# Dùng Node.js
npm start

# hoặc dùng Python
python3 -m http.server 8000 --directory site
```

Sau đó mở http://localhost:8000.

> Mở thẳng file `site/index.html` (đường dẫn `file://`) thì trang vẫn chạy với báo cáo bạn dán vào, nhưng các nút **Mẫu** không tải được do trình duyệt chặn đọc file cục bộ. Hãy chạy qua một server như trên.

### Cách 3: Đưa lên GitHub Pages của riêng bạn (khi fork repo)

1. Fork repo này.
2. Vào **Settings → Pages**, ở mục **Build and deployment → Source** chọn **GitHub Actions**.
3. Push một commit lên nhánh `main`. Workflow `.github/workflows/pages.yml` sẽ chạy test rồi đăng thư mục `site/`.
4. Link có dạng `https://<tên-tài-khoản>.github.io/timing-path-explainer/`, xem ở tab **Actions** hoặc **Settings → Pages**.

## Cách dùng

1. Chọn tab công cụ: **Vivado**, **Quartus**, **Cadence Genus / Tempus** hoặc **OpenSTA / PrimeTime**.
2. Xuất báo cáo bằng lệnh hiện trong tab (có nút **Chép**). Ví dụ với Vivado, trên checkpoint đã route:
   ```tcl
   report_timing -delay_type max -max_paths 50 -nworst 1 -sort_by slack -file timing_paths.rpt
   ```
3. Dán nội dung vào ô, kéo thả file vào, hoặc bấm **Nhập file**, rồi bấm **Phân tích**.
4. Đọc kết quả:
   - **Kết luận** ở trên cùng: số path lỗi, slack tệ nhất và các nguyên nhân chính.
   - **Các số tổng**: WNS, TNS, WHS, Fmax (Quartus), vi phạm design rule (Tempus).
   - **Điểm nóng**: các register xuất hiện nhiều nhất ở đầu và cuối các path lỗi.
   - **Từng path**: thanh chia trễ logic, trễ dây và phần clock so với thời gian yêu cầu, gợi ý cách sửa, và mục **Xem từng bước** để xem trễ theo từng cell, net và module.

Chưa có báo cáo trong tay thì bấm các nút **Mẫu** (● lỗi timing, ● đạt timing). Mẫu là dữ liệu giả lập, không lấy từ thiết kế thật.

Nếu bạn dán báo cáo của công cụ khác tab đang chọn, trang sẽ cảnh báo và hỏi có muốn chuyển tab không. Đổi tab thì kết quả cũ được xoá.

## Công cụ hỗ trợ

| Công cụ | File | Mức hỗ trợ |
|---|---|---|
| AMD Vivado | `report_timing`, `report_timing_summary` | Đầy đủ: từng cell và net, vị trí trên chip, fanout, BRAM/DSP, carry chain, CDC, reset |
| Intel Quartus | `<revision>.sta.rpt`, bản tóm tắt dạng text | Đầy đủ ở mức bảng path: Fmax so với mục tiêu, thiếu `.sdc`, độ rộng xung, theo corner |
| Cadence Genus | `report_timing` | Đầy đủ: trễ theo module, bộ cộng ripple, cell fanout lớn, transition chậm |
| Cadence Tempus | `report_timing`, `report_constraint -all_violators` | Đầy đủ: trễ theo module, buffer do Innovus chèn, vi phạm design rule |
| OpenSTA / OpenROAD, Synopsys PrimeTime | `report_checks`, `report_timing` | Beta: slack, điểm đầu, điểm cuối, clock |
| Lattice, Gowin, Microchip Libero, Efinix, Design Compiler | | Chưa hỗ trợ. Gửi file mẫu để được ưu tiên |

Gợi ý sửa dựa trên quy tắc, là điểm bắt đầu để điều tra, không thay cho sign-off.

## Quyền riêng tư

Toàn bộ việc đọc và phân tích chạy bằng JavaScript trong trình duyệt của bạn. Trang không có server phía sau, không gửi báo cáo đi đâu và không lưu nội dung báo cáo. Trang chỉ nhớ ngôn ngữ, giao diện sáng/tối và tab bạn chọn lần trước.

## Cấu trúc

```
site/
  index.html            giao diện và CSS
  js/common.js          kiểu dữ liệu path dùng chung, nhóm theo module, điểm nóng
  js/parsers/*.js       mỗi công cụ một parser: vivado, quartus, cadence (Genus + Tempus), sta
  js/rules.js           quy tắc gợi ý; mỗi quy tắc trả về một khoá, chữ nằm ở i18n.js
  js/i18n.js            toàn bộ chữ tiếng Việt và tiếng Anh
  js/app.js             tab công cụ, nhập liệu, hiển thị
  samples/              báo cáo mẫu giả lập, một bản lỗi và một bản đạt cho mỗi công cụ
tests/
  run.js                đọc mọi mẫu, áp dụng quy tắc và kiểm tra kết quả
```

Không có bước build và không có thư viện ngoài.

## Chạy test

```bash
npm test
```

Muốn thử với báo cáo của chính bạn: đặt file vào `tests/fixtures/` (thư mục này đã nằm trong `.gitignore`), thêm một dòng kiểm tra vào `tests/run.js`, rồi chạy lại.

## Góp ý và yêu cầu hỗ trợ

- Mở một [issue](https://github.com/NguyenDinhNhatNguyen/timing-path-explainer/issues), hoặc gửi email tới ndnnforwork@gmail.com (nút **Yêu cầu / Hỗ trợ** trên trang).
- Báo lỗi đọc file thì kèm phiên bản công cụ và một báo cáo mẫu. Đừng gửi báo cáo có thông tin mật của công ty.

## Giấy phép

[MIT](LICENSE)

---

## English

**Try it:** https://nguyendinhnhatnguyen.github.io/timing-path-explainer/

### Access

- **Online:** open the link above. Nothing to install, no sign-in.
- **Locally:** clone the repo, then run `npm start` (Node.js 18+) or `python3 -m http.server 8000 --directory site`, and open http://localhost:8000. Opening `site/index.html` directly works for pasted reports, but the sample buttons need a local server.
- **Your own GitHub Pages (fork):** in **Settings → Pages**, set **Source** to **GitHub Actions**, then push to `main`. The workflow tests and publishes `site/`.

### Use

1. Pick a tool tab and export the report with the command shown there.
2. Paste it, drop the file, or click **Import file**, then **Analyze**.
3. Read the verdict, the summary figures, the hotspots, and each path's delay bar, suggested fix and step-by-step breakdown.

Pasting another tool's report shows a warning instead of switching tabs on its own. Switching tabs clears the previous result.

### Privacy

Everything runs in your browser. There is no server, reports are never uploaded, and their content is not stored. Only your language, theme and last tab are remembered.

### Development

No build step and no dependencies. `npm test` parses every sample and checks the results. Parsers live in `site/js/parsers/`, rules in `site/js/rules.js`, all text in `site/js/i18n.js`.

### License

[MIT](LICENSE)
