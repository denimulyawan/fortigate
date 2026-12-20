# FortiGate Config Viewer (Offline, Read-Only)

Aplikasi web React + Vite yang menampilkan file backup konfigurasi FortiGate
(`.conf`) dengan UI/UX meniru GUI FortiOS — seolah login ke device, tetapi
**sepenuhnya offline**: tidak ada koneksi ke perangkat, tidak ada database.
Cocok di-deploy statis ke **Vercel**.

## Fitur
- Upload / drag-drop file `.conf` → langsung dirender sebagai GUI FortiGate
- Layout khas FortiOS: top bar (hostname, versi FortiOS, serial, dropdown
  VDOM, search global), sidebar accordion (Dashboard, Network, Policy &
  Objects, Security Profiles, VPN, User & Authentication, WiFi & Switch,
  System)
- Tabel gaya FortiGate (header biru, tombol "+ Create New" read-only/nonaktif)
- Klik baris → panel detail modal dengan field berlabel seperti GUI asli
  (read-only; nilai `ENC` ditampilkan tersembunyi)
- Search global: object / IP / policy / interface
- Multi-VDOM support (dropdown di top bar bila config punya `config system vdom`)
- Versi FortiOS & hostname dibaca dari header file backup
- Parser terpisah dari UI (`src/lib/parser.js`), menangani nested
  `config...end` / `edit...next`; >12.000 baris diparsing <50 ms, tabel
  divirtualisasi agar responsif untuk config besar

## Pemetaan Config → Halaman
| Section config | Menu GUI |
|---|---|
| `config system interface` | Network → Interfaces |
| `config firewall policy` | Policy & Objects → Firewall Policy |
| `config firewall address` | Policy & Objects → Addresses |
| `config firewall service custom` | Policy & Objects → Services |
| `config router static` | Network → Static Routes |
| `config vpn ipsec phase1-interface` | VPN → IPsec Wizard/Tunnels |
| `config vpn ssl settings` | VPN → SSL-VPN Settings |
| `config user local` / `user group` | User & Authentication |
| `config system dhcp server` | Network → DHCP Server |
| `config system global/dns/accprofile/log setting` | System → Settings |

## Menjalankan Lokal
```bash
cd fortigate-viewer
npm install
npm run dev        # http://localhost:5173
npm run build      # output di dist/
```
Tombol **"Load Sample Config"** akan memuat `public/sample.conf`
(backup demo: FG-CORE-01, FortiOS 7.4.4, multi-VDOM).

## Deploy ke Vercel
1. Push repo ini ke GitHub.
2. Di vercel.com → Import Project.
3. Root Directory: `fortigate-viewer` (atau pindahkan isi folder ini ke root repo).
   Framework Preset terdeteksi otomatis (Vite) — lihat `vercel.json`:
   `buildCommand: npm run build`, `outputDirectory: dist`.
4. Deploy. Tidak perlu environment variable / database.

Opsional: endpoint serverless `api/config-tree.js` mengembalikan hasil parse
(JSON) dari file di `public/` — contoh: `/api/config-tree?file=demo-backup.conf`
(berguna untuk debug parser; UI utama tidak membutuhkannya).

## Struktur
```
fortigate-viewer/
├── api/config-tree.js      # (opsional) serverless helper untuk Vercel
├── public/
│   ├── sample.conf         # config demo yang dimuat tombol Load Sample
│   └── demo-backup.conf    # salinan untuk uji endpoint API
├── sample/                 # source config demo
├── src/
│   ├── lib/parser.js       # parser FortiGate .conf (terpisah dari UI)
│   ├── lib/pages.js        # pemetaan section config → halaman/menu GUI
│   ├── components/         # DataTable, DetailModal, Nav, Pages
│   ├── pages/Dashboard.jsx
│   └── App.jsx             # layout FortiOS, search, VDOM switcher
└── vercel.json
```

> Disclaimer: proyek ini tidak berafiliasi dengan Fortinet; hanya mensimulasikan
> tata letak & nuansa FortiOS untuk tujuan melihat (read-only) isi backup config.
