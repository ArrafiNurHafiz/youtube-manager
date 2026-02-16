import sqlite3 from 'sqlite3';
import path from 'path';
import dotenv from 'dotenv';

dotenv.config();

const dbPath = process.env.DB_PATH || './database.sqlite';
const db = new sqlite3.Database(dbPath);

// Promisify for easier async/await usage
const run = (sql: string, ...params: any[]) => {
    return new Promise((resolve, reject) => {
        db.run(sql, params, function (err) {
            if (err) reject(err);
            else resolve({ lastID: this.lastID, changes: this.changes });
        });
    });
};

const get = (sql: string, ...params: any[]) => {
    return new Promise((resolve, reject) => {
        db.get(sql, params, (err, row) => {
            if (err) reject(err);
            else resolve(row);
        });
    });
};

const all = (sql: string, ...params: any[]) => {
    return new Promise((resolve, reject) => {
        db.all(sql, params, (err, rows) => {
            if (err) reject(err);
            else resolve(rows);
        });
    });
};

// Initialize database schema
export async function initializeDatabase() {
    await run('PRAGMA foreign_keys = ON');

    await run(`
    CREATE TABLE IF NOT EXISTS channels (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      channel_id TEXT NOT NULL UNIQUE,
      channel_name TEXT NOT NULL,
      thumbnail_url TEXT,
      access_token TEXT NOT NULL,
      refresh_token TEXT NOT NULL,
      token_expiry INTEGER NOT NULL,
      added_at INTEGER NOT NULL,
      last_synced INTEGER
    )
  `);

    await run(`
    CREATE TABLE IF NOT EXISTS videos (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      video_id TEXT NOT NULL UNIQUE,
      channel_id TEXT NOT NULL,
      title TEXT NOT NULL,
      description TEXT,
      thumbnail_url TEXT,
      status TEXT NOT NULL,
      privacy_status TEXT,
      published_at TEXT,
      duration INTEGER,
      view_count INTEGER DEFAULT 0,
      like_count INTEGER DEFAULT 0,
      comment_count INTEGER DEFAULT 0,
      uploaded_at INTEGER NOT NULL,
      FOREIGN KEY (channel_id) REFERENCES channels(channel_id) ON DELETE CASCADE
    )
  `);

    await run(`
    CREATE TABLE IF NOT EXISTS analytics_cache (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      channel_id TEXT NOT NULL,
      metric_type TEXT NOT NULL,
      metric_value TEXT NOT NULL,
      cached_at INTEGER NOT NULL,
      FOREIGN KEY (channel_id) REFERENCES channels(channel_id) ON DELETE CASCADE
    )
  `);

    await run(`
    CREATE TABLE IF NOT EXISTS upload_queue (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      channel_id TEXT NOT NULL,
      file_path TEXT NOT NULL,
      title TEXT NOT NULL,
      description TEXT,
      tags TEXT,
      category_id TEXT,
      privacy_status TEXT DEFAULT 'private',
      scheduled_time INTEGER,
      status TEXT DEFAULT 'pending',
      progress INTEGER DEFAULT 0,
      video_id TEXT,
      error_message TEXT,
      created_at INTEGER NOT NULL,
      updated_at INTEGER NOT NULL,
      FOREIGN KEY (channel_id) REFERENCES channels(channel_id) ON DELETE CASCADE
    )
  `);

    console.log('✅ Database initialized successfully');
}

// Channel operations
export const channelDB = {
    async add(channelData: any) {
        return await run(
            `INSERT INTO channels (channel_id, channel_name, thumbnail_url, access_token, refresh_token, token_expiry, added_at)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
            channelData.channel_id,
            channelData.channel_name,
            channelData.thumbnail_url,
            channelData.access_token,
            channelData.refresh_token,
            channelData.token_expiry,
            Date.now()
        );
    },

    async getAll() {
        return await all('SELECT * FROM channels ORDER BY added_at DESC');
    },

    async getById(channelId: string) {
        return await get('SELECT * FROM channels WHERE channel_id = ?', channelId);
    },

    async updateTokens(channelId: string, accessToken: string, refreshToken: string, tokenExpiry: number) {
        return await run(
            `UPDATE channels SET access_token = ?, refresh_token = ?, token_expiry = ? WHERE channel_id = ?`,
            accessToken, refreshToken, tokenExpiry, channelId
        );
    },

    async updateSyncTime(channelId: string) {
        return await run('UPDATE channels SET last_synced = ? WHERE channel_id = ?', Date.now(), channelId);
    },

    async delete(channelId: string) {
        return await run('DELETE FROM channels WHERE channel_id = ?', channelId);
    }
};

// Video operations
export const videoDB = {
    async add(videoData: any) {
        return await run(
            `INSERT INTO videos (video_id, channel_id, title, description, thumbnail_url, status, privacy_status, published_at, uploaded_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
            videoData.video_id,
            videoData.channel_id,
            videoData.title,
            videoData.description || '',
            videoData.thumbnail_url || '',
            videoData.status,
            videoData.privacy_status || 'private',
            videoData.published_at || '',
            Date.now()
        );
    },

    async getByChannel(channelId: string) {
        return await all('SELECT * FROM videos WHERE channel_id = ? ORDER BY uploaded_at DESC', channelId);
    },

    async getAll() {
        return await all('SELECT * FROM videos ORDER BY uploaded_at DESC');
    },

    async update(videoId: string, updates: any) {
        const fields = Object.keys(updates).map(key => `${key} = ?`).join(', ');
        const values = Object.values(updates);
        return await run(`UPDATE videos SET ${fields} WHERE video_id = ?`, ...values, videoId);
    },

    async delete(videoId: string) {
        return await run('DELETE FROM videos WHERE video_id = ?', videoId);
    }
};

// Upload queue operations
export const uploadQueueDB = {
    async add(queueData: any) {
        const now = Date.now();
        return await run(
            `INSERT INTO upload_queue (channel_id, file_path, title, description, tags, category_id, privacy_status, scheduled_time, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
            queueData.channel_id,
            queueData.file_path,
            queueData.title,
            queueData.description || '',
            queueData.tags || '',
            queueData.category_id || '22',
            queueData.privacy_status || 'private',
            queueData.scheduled_time || null,
            now,
            now
        );
    },

    async getAll() {
        return await all('SELECT * FROM upload_queue ORDER BY created_at DESC');
    },

    async getPending() {
        return await all("SELECT * FROM upload_queue WHERE status = 'pending' ORDER BY created_at ASC");
    },

    async updateStatus(id: number, status: string, progress?: number, videoId?: string, errorMessage?: string) {
        const updates: any = { status, updated_at: Date.now() };
        if (progress !== undefined) updates.progress = progress;
        if (videoId) updates.video_id = videoId;
        if (errorMessage) updates.error_message = errorMessage;

        const fields = Object.keys(updates).map(key => `${key} = ?`).join(', ');
        const values = Object.values(updates);
        return await run(`UPDATE upload_queue SET ${fields} WHERE id = ?`, ...values, id);
    },

    async delete(id: number) {
        return await run('DELETE FROM upload_queue WHERE id = ?', id);
    }
};

// Analytics cache operations
export const analyticsDB = {
    async cache(channelId: string, metricType: string, metricValue: string) {
        return await run(
            `INSERT OR REPLACE INTO analytics_cache (channel_id, metric_type, metric_value, cached_at)
       VALUES (?, ?, ?, ?)`,
            channelId, metricType, metricValue, Date.now()
        );
    },

    async get(channelId: string, metricType: string, maxAge: number = 3600000) {
        const result: any = await get(
            `SELECT metric_value FROM analytics_cache 
       WHERE channel_id = ? AND metric_type = ? AND cached_at > ?`,
            channelId, metricType, Date.now() - maxAge
        );
        return result ? JSON.parse(result.metric_value) : null;
    }
};

export default db;
