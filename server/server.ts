import express, { Request, Response, NextFunction } from 'express';
import cors from 'cors';
import path from 'path';
import dotenv from 'dotenv';
import multer from 'multer';
import { WebSocketServer, WebSocket } from 'ws';
import { v4 as uuidv4 } from 'uuid';
import http from 'http';

import { initializeDatabase, channelDB, videoDB, uploadQueueDB } from './database';
import youtubeService from './services/youtube-service';

dotenv.config();

const app = express();
const PORT = process.env.PORT || 3000;

// Initialize database
initializeDatabase();

// Middleware
app.use(cors());
app.use(express.json());
app.use(express.static(path.join(__dirname, '../public')));

// Multer configuration for file uploads
const storage = multer.diskStorage({
    destination: (req, file, cb) => {
        cb(null, 'uploads/');
    },
    filename: (req, file, cb) => {
        const uniqueName = `${uuidv4()}-${file.originalname}`;
        cb(null, uniqueName);
    }
});

const upload = multer({
    storage,
    limits: { fileSize: 256 * 1024 * 1024 * 1024 }, // 256GB max
    fileFilter: (req, file, cb) => {
        const allowedTypes = ['video/mp4', 'video/avi', 'video/mov', 'video/wmv', 'video/flv', 'video/webm'];
        if (allowedTypes.includes(file.mimetype)) {
            cb(null, true);
        } else {
            cb(new Error('Invalid file type. Only video files are allowed.'));
        }
    }
});

// Create HTTP server
const server = http.createServer(app);

// WebSocket server for real-time updates
const wss = new WebSocketServer({ server });
const clients = new Set<WebSocket>();

wss.on('connection', (ws) => {
    clients.add(ws);
    console.log('🔌 Client connected to WebSocket');

    ws.on('close', () => {
        clients.delete(ws);
        console.log('🔌 Client disconnected from WebSocket');
    });
});

// Broadcast to all connected clients
function broadcast(data: any) {
    const message = JSON.stringify(data);
    clients.forEach(client => {
        if (client.readyState === WebSocket.OPEN) {
            client.send(message);
        }
    });
}

// Routes

// Get OAuth URL
app.get('/api/auth/url', (req: Request, res: Response) => {
    try {
        const authUrl = youtubeService.getAuthUrl();
        res.json({ authUrl });
    } catch (error: any) {
        res.status(500).json({ error: error.message });
    }
});

// OAuth callback
app.get('/auth/google/callback', async (req: Request, res: Response) => {
    try {
        const { code } = req.query;
        if (!code || typeof code !== 'string') {
            return res.status(400).send('Missing authorization code');
        }

        // Exchange code for tokens
        const tokens = await youtubeService.getTokensFromCode(code);

        // Create temporary OAuth client with tokens
        const { google } = require('googleapis');
        const tempClient = new google.auth.OAuth2(
            process.env.GOOGLE_CLIENT_ID,
            process.env.GOOGLE_CLIENT_SECRET,
            process.env.GOOGLE_REDIRECT_URI
        );
        tempClient.setCredentials(tokens);

        // Get channel info
        const channelInfo = await youtubeService.getChannelInfo(tempClient);

        if (!channelInfo || !channelInfo.id) {
            return res.status(400).send('Could not retrieve channel information');
        }

        // Save channel to database
        await channelDB.add({
            channel_id: channelInfo.id,
            channel_name: channelInfo.snippet?.title || 'Unknown',
            thumbnail_url: channelInfo.snippet?.thumbnails?.high?.url || '',
            access_token: tokens.access_token!,
            refresh_token: tokens.refresh_token!,
            token_expiry: tokens.expiry_date!
        });

        broadcast({ type: 'channel_added', channelId: channelInfo.id });

        res.send(`
      <html>
        <body style="font-family: Arial; text-align: center; padding: 50px;">
          <h2>✅ Channel "${channelInfo.snippet?.title}" berhasil ditambahkan!</h2>
          <p>Anda dapat menutup tab ini dan kembali ke dashboard.</p>
          <script>
            setTimeout(() => window.close(), 3000);
          </script>
        </body>
      </html>
    `);
    } catch (error: any) {
        console.error('OAuth callback error:', error);
        res.status(500).send(`Error: ${error.message}`);
    }
});

// Get all channels
app.get('/api/channels', async (req: Request, res: Response) => {
    try {
        const channels = await channelDB.getAll();
        res.json(channels);
    } catch (error: any) {
        res.status(500).json({ error: error.message });
    }
});

// Get channel analytics
app.get('/api/channels/:channelId/analytics', async (req: Request, res: Response) => {
    try {
        const { channelId } = req.params;
        const analytics = await youtubeService.getChannelAnalytics(channelId);
        res.json(analytics);
    } catch (error: any) {
        res.status(500).json({ error: error.message });
    }
});

// Get channel videos
app.get('/api/channels/:channelId/videos', async (req: Request, res: Response) => {
    try {
        const { channelId } = req.params;
        const videos = await youtubeService.getChannelVideos(channelId);
        res.json(videos);
    } catch (error: any) {
        res.status(500).json({ error: error.message });
    }
});

// Delete channel
app.delete('/api/channels/:channelId', async (req: Request, res: Response) => {
    try {
        const { channelId } = req.params;
        await channelDB.delete(channelId);
        broadcast({ type: 'channel_deleted', channelId });
        res.json({ success: true });
    } catch (error: any) {
        res.status(500).json({ error: error.message });
    }
});

// Upload video
app.post('/api/upload', upload.single('video'), async (req: Request, res: Response) => {
    try {
        if (!req.file) {
            return res.status(400).json({ error: 'No video file uploaded' });
        }

        const { channelId, title, description, tags, categoryId, privacyStatus, scheduledTime } = req.body;

        // Add to upload queue
        const result: any = await uploadQueueDB.add({
            channel_id: channelId,
            file_path: req.file.path,
            title,
            description,
            tags,
            category_id: categoryId,
            privacy_status: privacyStatus,
            scheduled_time: scheduledTime ? parseInt(scheduledTime) : undefined
        });

        const queueId = result.lastID;

        // Start upload process
        processUpload(queueId as number, channelId, req.file.path, {
            title,
            description,
            tags: tags ? tags.split(',') : [],
            categoryId,
            privacyStatus
        });

        res.json({ queueId, message: 'Upload started' });
    } catch (error: any) {
        res.status(500).json({ error: error.message });
    }
});

// Get upload queue
app.get('/api/uploads', async (req: Request, res: Response) => {
    try {
        const uploads = await uploadQueueDB.getAll();
        res.json(uploads);
    } catch (error: any) {
        res.status(500).json({ error: error.message });
    }
});

// Get video stats
app.get('/api/videos/:videoId/stats', async (req: Request, res: Response) => {
    try {
        const { videoId } = req.params;
        const { channelId } = req.query;

        if (!channelId || typeof channelId !== 'string') {
            return res.status(400).json({ error: 'Channel ID required' });
        }

        const stats = await youtubeService.getVideoStats(channelId, videoId);
        res.json(stats);
    } catch (error: any) {
        res.status(500).json({ error: error.message });
    }
});

// Update video
app.put('/api/videos/:videoId', async (req: Request, res: Response) => {
    try {
        const { videoId } = req.params;
        const { channelId, ...updates } = req.body;

        await youtubeService.updateVideo(channelId, videoId, updates);
        res.json({ success: true });
    } catch (error: any) {
        res.status(500).json({ error: error.message });
    }
});

// Delete video
app.delete('/api/videos/:videoId', async (req: Request, res: Response) => {
    try {
        const { videoId } = req.params;
        const { channelId } = req.query;

        if (!channelId || typeof channelId !== 'string') {
            return res.status(400).json({ error: 'Channel ID required' });
        }

        await youtubeService.deleteVideo(channelId, videoId);
        await videoDB.delete(videoId);
        broadcast({ type: 'video_deleted', videoId });
        res.json({ success: true });
    } catch (error: any) {
        res.status(500).json({ error: error.message });
    }
});

// Upload thumbnail
app.post('/api/videos/:videoId/thumbnail', upload.single('thumbnail'), async (req: Request, res: Response) => {
    try {
        const { videoId } = req.params;
        const { channelId } = req.body;

        if (!req.file) {
            return res.status(400).json({ error: 'No thumbnail uploaded' });
        }

        await youtubeService.setThumbnail(channelId, videoId, req.file.path);
        res.json({ success: true });
    } catch (error: any) {
        res.status(500).json({ error: error.message });
    }
});

// Process video upload
async function processUpload(
    queueId: number,
    channelId: string,
    filePath: string,
    metadata: any
) {
    try {
        await uploadQueueDB.updateStatus(queueId, 'uploading', 0);
        broadcast({ type: 'upload_progress', queueId, progress: 0, status: 'uploading' });

        const videoId = await youtubeService.uploadVideo(
            channelId,
            filePath,
            metadata,
            async (progress) => {
                await uploadQueueDB.updateStatus(queueId, 'uploading', progress);
                broadcast({ type: 'upload_progress', queueId, progress, status: 'uploading' });
            }
        );

        // Add video to database
        await videoDB.add({
            video_id: videoId,
            channel_id: channelId,
            title: metadata.title,
            description: metadata.description,
            status: 'uploaded',
            privacy_status: metadata.privacyStatus
        });

        await uploadQueueDB.updateStatus(queueId, 'completed', 100, videoId);
        broadcast({ type: 'upload_completed', queueId, videoId });

        console.log(`✅ Video uploaded successfully: ${videoId}`);
    } catch (error: any) {
        console.error('Upload error:', error);
        await uploadQueueDB.updateStatus(queueId, 'failed', 0, undefined, error.message);
        broadcast({ type: 'upload_failed', queueId, error: error.message });
    }
}

// Serve index.html for all other routes (SPA)
app.get('*', (req: Request, res: Response) => {
    res.sendFile(path.join(__dirname, '../public/index.html'));
});

// Start server
server.listen(PORT, () => {
    console.log(`🚀 YouTube Multi-Channel Manager running on http://localhost:${PORT}`);
    console.log(`📊 Database initialized`);
    console.log(`🔌 WebSocket server ready`);
});
