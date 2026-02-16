# 🔧 Setup Google OAuth - Panduan Lengkap

## Error yang Anda alami: "OAuth client was not found"
Ini berarti Google Cloud Console belum di-setup atau credentials di .env salah.

## ✅ Langkah-langkah Setup (10 menit):

### 1. Buka Google Cloud Console
🔗 https://console.cloud.google.com/

### 2. Buat Project Baru (atau pilih existing)
- Klik dropdown project di bagian atas
- Klik "New Project"
- Nama: "YouTube Manager" (atau nama lain)
- Klik "Create"

### 3. Enable YouTube Data API v3
- Di menu kiri, klik "APIs & Services" → "Library"
- Search: "YouTube Data API v3"
- Klik pada hasil pertama
- Klik tombol "ENABLE"

### 4. Create OAuth 2.0 Credentials
- Di menu kiri, klik "APIs & Services" → "Credentials"
- Klik "CREATE CREDENTIALS" → "OAuth client ID"
- Jika diminta configure consent screen:
  - Pilih "External"
  - App name: "YouTube Manager"
  - User support email: pilih email Anda
  - Developer contact: masukkan email Anda
  - Klik "Save and Continue" sampai selesai
  
- Kembali ke "Create OAuth client ID":
  - Application type: "Web application"
  - Name: "YouTube Manager Local"
  
- **Authorized redirect URIs** (PENTING!):
  Klik "ADD URI" dan masukkan:
  ```
  http://localhost:3000/auth/google/callback
  ```
  
- Klik "CREATE"

### 5. Copy Credentials
Setelah dibuat, Anda akan melihat popup dengan:
- **Client ID** (panjang, diakhiri dengan .apps.googleusercontent.com)
- **Client Secret** (string random)

📋 COPY kedua nilai ini!

### 6. Update File .env
Edit file `.env` di folder youtube-manager:

```bash
# Ganti dengan Client ID Anda (yang baru saja di-copy)
GOOGLE_CLIENT_ID=your-actual-client-id.apps.googleusercontent.com

# Ganti dengan Client Secret Anda
GOOGLE_CLIENT_SECRET=your-actual-client-secret

# URI ini harus SAMA dengan yang di Google Console
GOOGLE_REDIRECT_URI=http://localhost:3000/auth/google/callback
```

### 7. Test OAuth Scope (Optional tapi Recommended)
Tambahkan test user agar tidak kena error saat development:
- Di Google Cloud Console → "APIs & Services" → "OAuth consent screen"
- Scroll ke bawah ke "Test users"
- Klik "ADD USERS"
- Masukkan email Anda: arrafi.nur24@students.utdi.ac.id
- Klik "Save"

## 🚀 Cara Menjalankan Setelah Setup:

```bash
# Masuk ke direktori project
cd /home/arrafi/coba/ai/v1/youtube-manager

# Jalankan development server
./start.sh

# ATAU langsung dengan npm
npm run dev
```

Server akan jalan di: http://localhost:3000

## 🔍 Troubleshooting

### Jika masih error "invalid_client":
1. Pastikan Client ID dan Secret sudah benar di .env
2. Pastikan tidak ada spasi atau karakter aneh
3. Pastikan Redirect URI PERSIS sama: `http://localhost:3000/auth/google/callback`
4. Restart server setelah edit .env

### Jika error "access_denied":
1. Pastikan email Anda sudah ditambahkan sebagai Test User
2. Atau publish app Anda (di OAuth consent screen)

### Jika error quota exceeded:
- YouTube API free tier: 10,000 units/hari
- 1 upload video = ~1,600 units
- Cukup untuk ~6 video uploads per hari

## 📞 Butuh Bantuan?
Jika masih ada error, screenshot error message dan saya akan bantu debug!
