# WORK AGREEMENT, MODEL ROUTING & HANDOFF PROTOCOL

## 1. Matriks Pembagian Peran Model (Cost-to-Intelligence Routing)

Gunakan model yang paling tepat berdasarkan kompleksitas tugas untuk memaksimalkan efisiensi biaya:

| Fase / Jenis Tugas                 | Agen / Jalur Utama               | Sifat Konteks & Batasan                          | Tujuan Efisiensi                                                              |
| :--------------------------------- | :------------------------------- | :----------------------------------------------- | :---------------------------------------------------------------------------- |
| **Brainstorming & Riset**          | Google Search AI Mode / Web Chat | Di luar IDE (_Zero IDE Token_).                  | Menjaga _context window_ editor tetap bersih dari sampah eksplorasi.          |
| **Arsitektur, Outlining & Review** | Codex (Paid)                     | _High-signal input_ (`.guidance` & _outline_).   | Volume token kecil namun butuh penalaran tinggi agar desain tidak salah arah. |
| **Eksekusi Kode Utama**            | Copilot + DeepSeek API           | Membaca spesifikasi matang & `catalogue.json`.   | Biaya _output_ token sangat murah dengan kecepatan penulisan kode tinggi.     |
| **Bug Fixing & Patching**          | GitHub Copilot (Free Tier)       | _Narrow scope_ (1 file + _stack trace_ error).   | Memanfaatkan kuota gratis harian untuk perbaikan terisolasi.                  |
| **Dokumentasi Atomik**             | Model Gratis / Ringan            | Membaca kode komponen jadi -> tulis `readme.md`. | Tugas transformasi teks sederhana tanpa beban _reasoning_ berat.              |

## 2. Tata Kelola Memori Native vs. Filesystem

- **Native Memory (Copilot Memories)**: Hanya digunakan untuk menyimpan preferensi statis (_coding style_, konvensi bahasa, larangan global).
- **Project Filesystem (`.guidance/project/` & `catalogue.json`)**: Satu-satunya sumber kebenaran (_Single Source of Truth_) untuk status tugas dinamis, klaim scope, dan kontrak komponen.

## 3. Aturan Estafet & Override (Anti-Deadlock)

- Setiap baris di `.guidance/project/REGISTRY.md` memiliki masa berlaku (TTL) 24 jam. Jika melewati batas tersebut atau sesi terputus, agen berikutnya sah melakukan _override_.
- Sebelum perpindahan agen, wajib menjalankan `node .tools/scripts/session.mjs end --no-prompt --gate <hasil> --proved <bukti> --unproved <sisa> --next <aksi>` (prompt hanya di TTY nyata dan timeout 45 detik; pipe butuh `node.exe`), memperbarui `.guidance/project/STATUS.md` (maksimal 3 kartu), lalu melepas baris klaim. Panduan: `.tools/scripts/session.md`.
