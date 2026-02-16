# YouTube Multi-Channel Manager

Dashboard localhost yang powerful untuk mengelola multiple YouTube channels dengan fitur upload video dan monitoring yang mirip dengan YouTube Studio.

![YouTube Manager](https://img.shields.io/badge/YouTube-API-red?style=for-the-badge&logo=youtube)
![Node.js](https://img.shields.io/badge/Node.js-Express-green?style=for-the-badge&logo=node.js)
![TypeScript](https://img.shields.io/badge/TypeScript-Ready-blue?style=for-the-badge&logo=typescript)

## ✨ Fitur Utama

- 🎯 **Multi-Channel Management** - Kelola banyak channel YouTube dari satu dashboard
- 📤 **Video Upload** - Upload video dengan drag-and-drop dan progress tracking real-time
- 📊 **Analytics Dashboard** - Pantau statistik channel (subscribers, views, videos)
- 📹 **Video Library** - Lihat dan kelola semua video dari semua channel
- 🔄 **Real-time Updates** - WebSocket untuk update status upload secara langsung
- 🎨 **Modern UI** - Desain glassmorphism yang stunning dengan dark theme
- 🔒 **OAuth 2.0** - Autentikasi aman menggunakan Google OAuth

## 🚀 Quick Start

### Prerequisites

- Node.js (v16 atau lebih baru)
- npm atau yarn
- Google Cloud Project dengan YouTube Data API v3 enabled
- OAuth 2.0 Credentials dari Google Cloud Console

### Installation

1. **Clone atau download project ini**

2. **Install dependencies**
```bash
cd youtube-manager
npm install
```

3. **Setup environment variables**
```bash
cp .env.example .env
```

Edit file `.env` dan isi dengan credentials Anda:
```env
PORT=3000
GOOGLE_CLIENT_ID=your-client-id.apps.googleusercontent.com
GOOGLE_CLIENT_SECRET=your-client-secret
GOOGLE_REDIRECT_URI=http://localhost:3000/auth/google/callback
```

4. **Build TypeScript**
```bash
npm run build
```

5. **Start server**
```bash
# Development mode (with auto-reload)
npm run dev

# Production mode
npm start
```

6. **Buka browser**
```
http://localhost:3000
```

## 🔧 Setup Google Cloud

### 1. Buat Project di Google Cloud Console

1. Buka [Google Cloud Console](https://console.cloud.google.com/)
2. Buat project baru atau pilih project yang sudah ada
3. Enable **YouTube Data API v3**:
   - Navigation menu → APIs & Services → Library
   - Cari "YouTube Data API v3"
   - Klik Enable

### 2. Buat OAuth 2.0 Credentials

1. Navigation menu → APIs & Services → Credentials
2. Klik "Create Credentials" → "OAuth client ID"
3. Pilih "Web application"
4. Tambahkan **Authorized redirect URIs**:
   ```
   http://localhost:3000/auth/google/callback
   ```
5. Copy **Client ID** dan **Client Secret**
6. Paste ke file `.env`

## 📖 Cara Penggunaan

### 1. Tambah Channel

1. Klik tombol **"Tambah"** di sidebar
2. Login dengan akun YouTube Anda
3. Authorize aplikasi untuk mengakses channel Anda
4. Channel akan otomatis muncul di sidebar

### 2. Upload Video

1. Klik tombol **"Upload Video"** di header
2. Pilih channel tujuan
3. Drag & drop file video atau klik untuk browse
4. Isi metadata:
   - Judul video
   - Deskripsi
   - Tags
   - Kategori
   - Privacy setting (Private/Unlisted/Public)
5. Klik **"Mulai Upload"**
6. Monitor progress secara real-time

### 3. Lihat Analytics

1. Klik tab **"Analytics"**
2. Lihat perbandingan statistik semua channel:
   - Subscribers
   - Total Views
   - Total Videos
3. Chart comparison untuk mudah membandingkan performa

### 4. Kelola Video

1. Klik tab **"Semua Video"**
2. Filter berdasarkan channel (opsional)
3. Klik video untuk membuka di YouTube
4. (Future: edit metadata, delete, bulk operations)

## 📂 Struktur Project

```
youtube-manager/
├── server/                 # Backend TypeScript
│   ├── server.ts          # Express server & API routes
│   ├── database.ts        # SQLite database operations
│   ├── services/
│   │   └── youtube-service.ts  # YouTube API integration
│   └── middleware/        # (Future: auth, validation, etc.)
├── public/                # Frontend
│   ├── index.html        # Main HTML
│   ├── css/
│   │   └── styles.css    # Design system
│   └── js/
│       ├── app.js        # Main app logic
│       ├── upload.js     # Upload functionality
│       ├── videos.js     # Video management
│       └── analytics.js  # Analytics & charts
├── uploads/              # Temporary video storage
├── package.json
├── tsconfig.json
└── .env                  # Configuration (create from .env.example)
```

## 🎨 Tech Stack

**Backend:**
- Node.js + Express.js
- TypeScript
- Google APIs (googleapis npm package)
- SQLite (better-sqlite3)
- WebSocket (ws)

**Frontend:**
- Modern HTML5 + CSS3
- Vanilla JavaScript (ES6+)
- Chart.js untuk visualisasi
- Glassmorphism design

## 📊 API Quota Information

YouTube Data API memiliki quota limit **10,000 units per hari** (default).

**Quota cost untuk operasi umum:**
- Upload video: ~1,600 units
- List videos: 1 unit
- Get channel info: 1 unit
- Get video stats: 1 unit

**Tips menghemat quota:**
- Gunakan analytics cache
- Batch requests saat memungkinkan
- Monitor penggunaan di Google Cloud Console

## 🔐 Keamanan

- OAuth tokens disimpan terenkripsi di database lokal
- Refresh token otomatis jika expired
- CORS protection
- File upload validation
- .env untuk sensitive data

## 🚧 Future Enhancements

- [ ] Video scheduling (publish pada waktu tertentu)
- [ ] Bulk operations (delete, update privacy untuk multiple videos)
- [ ] Video editor (update metadata langsung di dashboard)
- [ ] Custom thumbnails upload
- [ ] Advanced analytics (engagement rate, growth trends)
- [ ] Comments moderation
- [ ] Playlist management
- [ ] User roles & permissions
- [ ] Dark/Light theme switch
- [ ] Mobile responsive improvements

## 🐛 Troubleshooting

### Upload gagal
- Cek API quota di Google Cloud Console
- Pastikan file format supported (MP4, WebM, AVI, MOV)
- Cek size limit (max 256GB)

### Channel tidak muncul setelah OAuth
- Cek console browser untuk errors
- Refresh page
- Cek database.sqlite (pastikan channel tersimpan)

### WebSocket disconnected
- Server akan otomatis reconnect setelah 3 detik
- Jika masalah berlanjut, restart server

## 📝 License

MIT License - feel free to use for personal or commercial projects.

## 🙏 Credits

Built with ❤️ using Google's YouTube Data API v3

---

**Developed by [Your Name]**

Jika ada pertanyaan atau issue, silakan buat issue di repository ini.
